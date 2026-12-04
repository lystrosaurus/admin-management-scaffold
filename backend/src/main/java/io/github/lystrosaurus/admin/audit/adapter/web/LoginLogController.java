package io.github.lystrosaurus.admin.audit.adapter.web;

import io.github.lystrosaurus.admin.audit.application.query.LoginLogQueryRequest;
import io.github.lystrosaurus.admin.audit.application.vo.LoginLogResponse;
import io.github.lystrosaurus.admin.audit.application.LoginLogApplicationService;
import io.github.lystrosaurus.admin.auth.annotation.RequiresPermission;
import io.github.lystrosaurus.admin.shared.adapter.web.ApiResponse;
import io.github.lystrosaurus.admin.shared.application.vo.PageResult;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 登录日志控制器 */
@Validated
@RestController
@RequestMapping("/app/audit/login-logs")
@RequiredArgsConstructor
public class LoginLogController {

  private final LoginLogApplicationService loginLogApplicationService;

  /** 分页查询登录日志 */
  @RequiresPermission("audit:log:view")
  @GetMapping
  public ApiResponse<PageResult<LoginLogResponse>> list(
      @RequestParam(required = false) String username,
      @RequestParam(required = false) String ipAddress,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) LocalDateTime start,
      @RequestParam(required = false) LocalDateTime end,
      @RequestParam(defaultValue = "1") @Min(1) int page,
      @RequestParam(defaultValue = "10") @Min(1) @Max(200) int size) {
    LoginLogQueryRequest request =
        new LoginLogQueryRequest(username, ipAddress, status, start, end, page, size);
    return ApiResponse.success(loginLogApplicationService.listLoginLogs(request));
  }
}
