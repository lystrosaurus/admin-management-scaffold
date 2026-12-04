package io.github.lystrosaurus.admin.system.user.adapter.request;

import io.github.lystrosaurus.admin.system.user.application.command.UserUpdateCommand;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 用户更新请求。
 *
 * @param nickname 昵称
 * @param phone 手机号
 * @param email 邮箱
 * @param status 状态
 */
public record UserUpdateRequest(
    @Size(max = 64) String nickname,
    @Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确") String phone,
    @Email(message = "邮箱格式不正确") String email,
    @Pattern(regexp = "ENABLED|DISABLED|LOCKED", message = "状态值不合法") String status) {

  /** 转更新命令 */
  public UserUpdateCommand toCommand() {
    return new UserUpdateCommand(nickname, phone, email, status);
  }
}
