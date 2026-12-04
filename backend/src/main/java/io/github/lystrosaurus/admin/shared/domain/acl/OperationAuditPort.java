package io.github.lystrosaurus.admin.shared.domain.acl;

/** 操作审计端口：应用服务记录关键操作事实，由 audit 上下文负责落库与补充操作人/IP。 */
public interface OperationAuditPort {

  /**
   * 记录一次管理端操作。
   *
   * @param operationType 操作类型（如 ACCOUNT_BIND / PERMISSION_ASSIGN / USER_DELETE）
   * @param targetType 目标类型（如 EXTERNAL_ACCOUNT / ROLE / USER）
   * @param targetId 目标ID
   * @param detailJson 操作详情 JSON（可空）
   */
  void record(String operationType, String targetType, Long targetId, String detailJson);
}
