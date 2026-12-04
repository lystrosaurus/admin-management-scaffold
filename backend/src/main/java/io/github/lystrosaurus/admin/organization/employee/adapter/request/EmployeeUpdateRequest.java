package io.github.lystrosaurus.admin.organization.employee.adapter.request;

import io.github.lystrosaurus.admin.organization.employee.application.command.EmployeeUpdateCommand;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * 员工更新请求（字段与原 EmployeeUpdateDTO 一致）。
 *
 * @param name 员工姓名
 * @param preferredName 常用名/花名
 * @param mobile 手机号
 * @param email 邮箱
 * @param jobTitle 职位
 * @param primaryOrgId 主组织ID
 * @param employmentStatus 在职状态
 * @param entryDate 入职日期
 * @param leaveDate 离职日期
 * @param userId 关联系统用户ID（可空）
 */
public record EmployeeUpdateRequest(
    @Size(max = 64) String name,
    @Size(max = 64) String preferredName,
    @Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确") String mobile,
    @Email(message = "邮箱格式不正确") String email,
    @Size(max = 64) String jobTitle,
    Long primaryOrgId,
    @Pattern(regexp = "ACTIVE|RESIGNED|SUSPENDED", message = "在职状态值不合法")
        String employmentStatus,
    LocalDate entryDate,
    LocalDate leaveDate,
    Long userId) {

  /** 转为应用层命令 */
  public EmployeeUpdateCommand toCommand() {
    return new EmployeeUpdateCommand(
        name,
        preferredName,
        mobile,
        email,
        jobTitle,
        primaryOrgId,
        employmentStatus,
        entryDate,
        leaveDate,
        userId);
  }
}
