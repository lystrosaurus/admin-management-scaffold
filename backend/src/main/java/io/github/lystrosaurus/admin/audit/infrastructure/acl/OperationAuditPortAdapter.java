package io.github.lystrosaurus.admin.audit.infrastructure.acl;

import cn.dev33.satoken.stp.StpUtil;
import io.github.lystrosaurus.admin.audit.application.OperationLogApplicationService;
import io.github.lystrosaurus.admin.auth.domain.acl.ClientRequestInfoPort;
import io.github.lystrosaurus.admin.shared.domain.acl.OperationAuditPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/** 操作审计端口的 audit 上下文实现：补充当前操作人、IP 后落库。 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OperationAuditPortAdapter implements OperationAuditPort {

  private final OperationLogApplicationService operationLogApplicationService;
  private final ClientRequestInfoPort clientRequestInfoPort;

  @Override
  public void record(String operationType, String targetType, Long targetId, String detailJson) {
    Long actorId = currentUserId();
    if (actorId == null) {
      // 无登录主体（系统任务/内部调用）不写操作日志，避免污染审计归属
      return;
    }
    operationLogApplicationService.recordOperation(
        actorId, operationType, targetType, targetId, detailJson, clientRequestInfoPort.clientIp());
  }

  private Long currentUserId() {
    try {
      return StpUtil.isLogin() ? StpUtil.getLoginIdAsLong() : null;
    } catch (RuntimeException e) {
      log.debug("无法解析当前操作人，跳过操作日志: {}", e.getMessage());
      return null;
    }
  }
}
