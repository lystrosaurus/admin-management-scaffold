package io.github.lystrosaurus.admin.auth.domain.event;

import io.github.lystrosaurus.admin.shared.domain.primitive.DomainEvent;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * 登录失败事件（用于登录审计）。
 *
 * @param userId 命中的用户ID（用户名不存在时为 null）
 * @param loginType 登录类型（PASSWORD/OAUTH）
 * @param providerCode OAuth 提供方编码（密码登录为 null）
 * @param ipAddress 客户端 IP
 * @param userAgent User-Agent
 * @param reason 失败原因（业务错误码，避免在日志中记录密码等敏感信息）
 * @param occurredAt 事件发生时间
 */
public record LoginFailed(
    Long userId,
    String loginType,
    String providerCode,
    String ipAddress,
    String userAgent,
    String reason,
    LocalDateTime occurredAt)
    implements DomainEvent {

  @Override
  public String eventId() {
    return UUID.randomUUID().toString();
  }

  @Override
  public String aggregateId() {
    return userId == null ? "anonymous" : String.valueOf(userId);
  }
}
