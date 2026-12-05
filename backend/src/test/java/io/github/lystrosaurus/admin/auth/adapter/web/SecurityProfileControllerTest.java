package io.github.lystrosaurus.admin.auth.adapter.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.lystrosaurus.admin.audit.application.vo.LoginLogResponse;
import io.github.lystrosaurus.admin.auth.application.ProfileApplicationService;
import io.github.lystrosaurus.admin.auth.application.vo.SecurityProfileResponse;
import io.github.lystrosaurus.admin.test.SaTokenTest;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** SecurityProfileController MVC 测试 */
@DisplayName("SecurityProfileController 测试")
class SecurityProfileControllerTest extends SaTokenTest {

  @Autowired private MockMvc mockMvc;

  @MockitoBean private ProfileApplicationService profileApplicationService;

  @Test
  @DisplayName("GET /app/profile/security — 有密码和登录记录")
  void should_return_security_profile_with_password_and_logs() throws Exception {
    LoginLogResponse loginLogResponse =
        new LoginLogResponse(
            1L, "admin", "192.168.1.1", true, LocalDateTime.of(2025, 1, 1, 10, 0), "Chrome");

    when(profileApplicationService.getSecurityProfile())
        .thenReturn(new SecurityProfileResponse(true, List.of(loginLogResponse)));

    mockMvc
        .perform(get("/app/profile/security"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.code").value(200))
        .andExpect(jsonPath("$.data.hasPassword").value(true))
        .andExpect(jsonPath("$.data.recentLogins").isArray())
        .andExpect(jsonPath("$.data.recentLogins.length()").value(1))
        .andExpect(jsonPath("$.data.recentLogins[0].username").value("admin"))
        .andExpect(jsonPath("$.data.recentLogins[0].ip").value("192.168.1.1"))
        .andExpect(jsonPath("$.data.recentLogins[0].success").value(true));
  }

  @Test
  @DisplayName("GET /app/profile/security — 无密码且无登录记录")
  void should_return_security_profile_without_password_and_logs() throws Exception {
    when(profileApplicationService.getSecurityProfile())
        .thenReturn(new SecurityProfileResponse(false, List.of()));

    mockMvc
        .perform(get("/app/profile/security"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.code").value(200))
        .andExpect(jsonPath("$.data.hasPassword").value(false))
        .andExpect(jsonPath("$.data.recentLogins").isArray())
        .andExpect(jsonPath("$.data.recentLogins.length()").value(0));
  }
}
