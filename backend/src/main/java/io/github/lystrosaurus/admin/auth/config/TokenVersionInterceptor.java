package io.github.lystrosaurus.admin.auth.config;

import cn.dev33.satoken.stp.StpUtil;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserRepository;
import io.github.lystrosaurus.admin.system.user.domain.model.User;
import io.github.lystrosaurus.admin.system.user.domain.model.UserId;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Token Version 校验拦截器
 *
 * <p>在 {@link cn.dev33.satoken.interceptor.SaInterceptor} 之后执行，校验当前会话的 tokenVersion 是否与数据库一致。不一致说明
 * Token 已被吊销（如改密/禁用），拒绝访问。
 */
@Slf4j
@Component
@ConditionalOnBean(RedisTemplate.class)
@ConditionalOnProperty(
    name = "auth.token-version.enabled",
    havingValue = "true",
    matchIfMissing = true)
@RequiredArgsConstructor
public class TokenVersionInterceptor implements HandlerInterceptor {

  private static final String TOKEN_VERSION_KEY_PREFIX = "satoken:login:token-version:";

  private final RedisTemplate<String, Object> redisTemplate;
  private final UserRepository userRepository;

  @Override
  public boolean preHandle(
      HttpServletRequest request, HttpServletResponse response, Object handler) {
    Long userId = StpUtil.getLoginIdAsLong();

    // 1. 从 Redis 获取会话中存储的 tokenVersion
    String redisKey = TOKEN_VERSION_KEY_PREFIX + userId;
    Object storedVersion = redisTemplate.opsForValue().get(redisKey);
    if (storedVersion == null) {
      // fail-closed：会话缺少 tokenVersion 说明会话已过期或被吊销，拒绝访问而非放行
      log.warn("Token version missing for userId={}, session rejected", userId);
      StpUtil.logout();
      throw new BusinessException(ErrorCode.AUTH_401);
    }

    // 2. 从数据库获取当前 tokenVersion
    User user =
        userRepository
            .findById(UserId.of(userId))
            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

    // 3. 比较，不一致则 Token 已失效
    Integer stored =
        storedVersion instanceof Integer
            ? (Integer) storedVersion
            : Integer.parseInt(storedVersion.toString());
    if (!stored.equals(user.tokenVersion())) {
      log.warn(
          "Token version mismatch for userId={}, stored={}, actual={}",
          userId,
          stored,
          user.tokenVersion());
      StpUtil.logout();
      throw new BusinessException(ErrorCode.AUTH_401);
    }

    return true;
  }
}
