package io.github.lystrosaurus.admin.organization.orgunit.adapter.request;

import io.github.lystrosaurus.admin.organization.orgunit.application.command.OrgUnitUpdateCommand;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 组织单元更新请求（字段与原 OrgUnitUpdateDTO 一致）。
 *
 * @param name 组织名称
 * @param parentId 父节点ID
 * @param managerEmployeeId 负责人员工ID
 * @param sortOrder 排序号
 * @param status 状态
 */
public record OrgUnitUpdateRequest(
    @Size(max = 64) String name,
    Long parentId,
    Long managerEmployeeId,
    Integer sortOrder,
    @Pattern(regexp = "ENABLED|DISABLED", message = "状态值不合法") String status) {

  /** 转为应用层命令 */
  public OrgUnitUpdateCommand toCommand() {
    return new OrgUnitUpdateCommand(name, parentId, managerEmployeeId, sortOrder, status);
  }
}
