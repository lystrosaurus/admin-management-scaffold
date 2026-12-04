package io.github.lystrosaurus.admin.auth.application;

import io.github.lystrosaurus.admin.auth.application.vo.LoginResponse;
import io.github.lystrosaurus.admin.auth.application.command.LoginCommand;
import io.github.lystrosaurus.admin.auth.domain.acl.ClientRequestInfoPort;
import io.github.lystrosaurus.admin.auth.domain.acl.TokenSessionPort;
import io.github.lystrosaurus.admin.auth.domain.event.LoginFailed;
import io.github.lystrosaurus.admin.auth.domain.event.LoginSucceeded;
import io.github.lystrosaurus.admin.shared.domain.acl.DomainEventPublisher;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import io.github.lystrosaurus.admin.system.user.application.vo.UserResponse;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserRepository;
import io.github.lystrosaurus.admin.system.user.domain.model.User;
import io.github.lystrosaurus.admin.system.user.domain.model.UserId;
import io.github.lystrosaurus.admin.system.user.domain.model.UserStatus;
import java.time.LocalDateTime;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.lang.Nullable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * 认证应用服务
 *
 * <p>编排登录、登出、刷新 Token 用例；令牌与请求上下文细节经 ACL 端口隔离。
 */
@Slf4j
@Service
public class AuthApplicationService {

  private static final String TOKEN_VERSION_KEY_PREFIX = "satoken:login:token-version:";

  private final UserRepository userRepository;
  private final PasswordEncoder passwordEncoder;
  private final DomainEventPublisher domainEventPublisher;
  private final RedisTemplate<String, Object> redisTemplate;
  private final TokenSessionPort tokenSessionPort;
  private final ClientRequestInfoPort clientRequestInfoPort;

  public AuthApplicationService(
      UserRepository userRepository,
      PasswordEncoder passwordEncoder,
      DomainEventPublisher domainEventPublisher,
      @Nullable RedisTemplate<String, Object> redisTemplate,
      TokenSessionPort tokenSessionPort,
      ClientRequestInfoPort clientRequestInfoPort) {
    this.userRepository = userRepository;
    this.passwordEncoder = passwordEncoder;
    this.domainEventPublisher = domainEventPublisher;
    this.redisTemplate = redisTemplate;
    this.tokenSessionPort = tokenSessionPort;
    this.clientRequestInfoPort = clientRequestInfoPort;
  }

  /** 用户登录 */
  public LoginResponse login(LoginCommand command) {
    // 1. 查找用户
    User user = userRepository.findByUsername(command.username()).orElse(null);
    if (user == null) {
      publishLoginFailed(null, ErrorCode.USER_NOT_FOUND.getCode());
      throw new BusinessException(ErrorCode.USER_NOT_FOUND);
    }

    try {
      // 2. 检查用户状态
      assertLoginable(user);

      // 3. 验证密码
      if (!passwordEncoder.matches(command.password(), user.passwordHash())) {
        throw new BusinessException(ErrorCode.USER_INVALID_PASSWORD);
      }
    } catch (BusinessException e) {
      // 登录失败同样落审计；错误码粒度保持不变
      publishLoginFailed(user.id().value(), e.getCode());
      throw e;
    }

    // 4. 建立会话并返回登录响应
    String token = establishSession(user, "PASSWORD", null);
    return new LoginResponse(token, toUserResponse(user));
  }

  /** 发布登录失败事件（供审计监听落库，不记录密码等敏感信息） */
  private void publishLoginFailed(Long userId, int errorCode) {
    domainEventPublisher.publish(
        new LoginFailed(
            userId,
            "PASSWORD",
            null,
            clientRequestInfoPort.clientIp(),
            clientRequestInfoPort.userAgent(),
            String.valueOf(errorCode),
            LocalDateTime.now()));
  }

  /**
   * 三方登录（已绑定账号）建立会话。
   *
   * <p>不校验密码，但用户状态、tokenVersion 写入、审计事件与最后登录时间更新与密码登录一致。
   *
   * @param userId 用户ID
   * @param providerCode 认证源编码
   * @return JWT Token
   */
  public String loginByOAuth(Long userId, String providerCode) {
    User user =
        userRepository
            .findById(UserId.of(userId))
            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
    assertLoginable(user);
    return establishSession(user, "OAUTH", providerCode);
  }

  /** 校验账号可登录（未禁用/锁定） */
  private void assertLoginable(User user) {
    if (user.status() == UserStatus.DISABLED || user.status() == UserStatus.LOCKED) {
      throw new BusinessException(ErrorCode.USER_ACCOUNT_DISABLED);
    }
  }

  /**
   * 建立登录会话：登录、写入 tokenVersion、发布审计事件、更新最后登录信息。
   *
   * @param user 已通过认证的用户
   * @param authType 认证方式（PASSWORD / OAUTH）
   * @param providerCode 认证源编码（OAuth 时非空）
   * @return JWT Token
   */
  private String establishSession(User user, String authType, String providerCode) {
    // 1. 登录
    tokenSessionPort.login(user.id().value());

    // 2. 将 tokenVersion 写入 Redis，支持后续校验和强制下线
    writeTokenVersion(user.id().value(), user.tokenVersion());

    // 3. 发布登录成功事件（审计上下文监听落库）
    domainEventPublisher.publish(
        new LoginSucceeded(
            user.id().value(),
            authType,
            providerCode,
            clientRequestInfoPort.clientIp(),
            clientRequestInfoPort.userAgent(),
            LocalDateTime.now()));

    // 4. 获取 JWT Token
    String token = tokenSessionPort.currentToken();

    // 5. 更新最后登录时间和IP
    user.recordLogin(LocalDateTime.now(), clientRequestInfoPort.clientIp());
    userRepository.save(user);

    return token;
  }

  /** 写入 tokenVersion 缓存（有效期与 token 一致） */
  private void writeTokenVersion(Long userId, Integer tokenVersion) {
    if (redisTemplate != null) {
      redisTemplate
          .opsForValue()
          .set(TOKEN_VERSION_KEY_PREFIX + userId, tokenVersion, 2, TimeUnit.HOURS);
    }
  }

  /** 用户登出 */
  public void logout() {
    Long userId = tokenSessionPort.currentUserId();
    tokenSessionPort.logout();
    if (redisTemplate != null && userId != null) {
      redisTemplate.delete(TOKEN_VERSION_KEY_PREFIX + userId);
    }
  }

  /** 刷新 Token */
  public LoginResponse refreshToken() {
    // 1. 检查是否已登录
    if (!tokenSessionPort.isLogin()) {
      throw new BusinessException(ErrorCode.AUTH_401);
    }

    // 2. 获取当前用户ID
    Long userId = tokenSessionPort.currentUserId();

    // 3. 获取用户信息
    User user =
        userRepository
            .findById(UserId.of(userId))
            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

    // 4. 延长 Token 有效期
    tokenSessionPort.renewTimeout(7200);

    // 5. 获取新的 Token
    String token = tokenSessionPort.currentToken();

    // 6. 返回新的登录响应
    UserResponse userResponse = toUserResponse(user);

    return new LoginResponse(token, userResponse);
  }

  /** 判断用户是否设置了密码 */
  public boolean hasPassword(Long userId) {
    return userRepository
        .findById(UserId.of(userId))
        .map(user -> user.passwordHash() != null && !user.passwordHash().isBlank())
        .orElse(false);
  }

  /** 聚合 → 用户响应（保持登录相关接口的 wire 契约不变） */
  private UserResponse toUserResponse(User user) {
    return new UserResponse(
        user.id().value(),
        user.username(),
        user.nickname(),
        user.phone() == null ? null : user.phone().value(),
        user.email() == null ? null : user.email().value(),
        user.status() == null ? null : user.status().name(),
        user.lastLoginAt(),
        user.createdAt());
  }
}
