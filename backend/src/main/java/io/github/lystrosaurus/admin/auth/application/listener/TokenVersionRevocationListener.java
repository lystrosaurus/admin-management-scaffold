package io.github.lystrosaurus.admin.auth.application.listener;

import io.github.lystrosaurus.admin.system.role.domain.acl.RoleAssociationPort;
import io.github.lystrosaurus.admin.system.role.domain.event.RoleMenuChanged;
import io.github.lystrosaurus.admin.system.role.domain.event.RolePermissionChanged;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserRepository;
import io.github.lystrosaurus.admin.system.user.domain.model.UserId;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 角色授权变更后的会话吊销监听者。
 *
 * <p>权限/菜单变更会改变该角色下所有用户的可见能力，因此递增其 tokenVersion 并清理 Redis 中的会话版本：拦截器对缺失键采用
 * fail-closed，旧 Token 随即失效，用户需重新登录以获取新的权限上下文。
 */
@Slf4j
@Component
public class TokenVersionRevocationListener {

  private static final String TOKEN_VERSION_KEY_PREFIX = "satoken:login:token-version:";

  private final RoleAssociationPort roleAssociationPort;
  private final UserRepository userRepository;
  private final RedisTemplate<String, Object> redisTemplate;

  public TokenVersionRevocationListener(
      RoleAssociationPort roleAssociationPort,
      UserRepository userRepository,
      @Nullable RedisTemplate<String, Object> redisTemplate) {
    this.roleAssociationPort = roleAssociationPort;
    this.userRepository = userRepository;
    this.redisTemplate = redisTemplate;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
  public void onRolePermissionChanged(RolePermissionChanged event) {
    revokeSessionsOfRole(event.roleId());
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
  public void onRoleMenuChanged(RoleMenuChanged event) {
    revokeSessionsOfRole(event.roleId());
  }

  private void revokeSessionsOfRole(Long roleId) {
    for (Long userId : roleAssociationPort.findUserIdsByRoleId(roleId)) {
      userRepository
          .findById(UserId.of(userId))
          .ifPresent(
              user -> {
                user.revokeSessions();
                userRepository.save(user);
              });
      if (redisTemplate != null) {
        redisTemplate.delete(TOKEN_VERSION_KEY_PREFIX + userId);
      }
    }
    log.info("角色 {} 授权变更，已吊销其下用户会话", roleId);
  }
}
