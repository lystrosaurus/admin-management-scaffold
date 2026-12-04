package io.github.lystrosaurus.admin.system.permission.adapter.request;

import io.github.lystrosaurus.admin.system.permission.application.command.PermissionUpdateCommand;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 权限更新请求（字段与原 PermissionUpdateDTO 一致）。
 *
 * @param name 权限名称
 * @param type 类型
 * @param module 所属模块
 * @param resource 资源标识
 * @param action 操作类型
 * @param status 状态
 */
public record PermissionUpdateRequest(
    @Size(max = 64) String name,
    @Size(max = 64) String type,
    @Size(max = 64) String module,
    @Size(max = 64) String resource,
    @Size(max = 64) String action,
    @Pattern(regexp = "ENABLED|DISABLED", message = "状态值不合法") String status) {

  /** 转为应用层命令 */
  public PermissionUpdateCommand toCommand() {
    return new PermissionUpdateCommand(name, type, module, resource, action, status);
  }
}
