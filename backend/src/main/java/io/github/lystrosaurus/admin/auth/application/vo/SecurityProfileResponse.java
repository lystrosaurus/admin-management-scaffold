package io.github.lystrosaurus.admin.auth.application.vo;

import io.github.lystrosaurus.admin.audit.application.vo.LoginLogResponse;
import java.util.List;

/**
 * 账号安全信息响应
 *
 * @param hasPassword 是否设置了密码
 * @param recentLogins 最近登录记录
 */
public record SecurityProfileResponse(boolean hasPassword, List<LoginLogResponse> recentLogins) {}
