package io.github.lystrosaurus.admin.auth.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Open API 令牌过滤器：{@code /api/open/**} 必须携带与配置一致的 {@code X-API-Token}。
 *
 * <p>未配置令牌时一律拒绝（fail-closed），避免“空配置即放行”的默认开放。
 */
@Slf4j
@Component
public class OpenApiTokenInterceptor implements HandlerInterceptor {

  private static final String HEADER_NAME = "X-API-Token";

  private final String expectedToken;

  public OpenApiTokenInterceptor(@Value("${app.open-api.token:}") String expectedToken) {
    this.expectedToken = expectedToken;
  }

  @Override
  public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
      throws IOException {
    if (expectedToken == null || expectedToken.isBlank()) {
      log.warn(
          "Open API 未配置 app.open-api.token，按 fail-closed 拒绝 {} {}",
          request.getMethod(),
          request.getRequestURI());
      reject(response, "Open API 未启用");
      return false;
    }

    String provided = request.getHeader(HEADER_NAME);
    if (provided == null || !constantTimeEquals(provided, expectedToken)) {
      log.warn("Open API 令牌校验失败: {} from {}", request.getRequestURI(), request.getRemoteAddr());
      reject(response, "X-API-Token 无效");
      return false;
    }
    return true;
  }

  private void reject(HttpServletResponse response, String message) throws IOException {
    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
    response.setContentType("application/json;charset=UTF-8");
    response.getWriter().write("{\"code\":401,\"message\":\"" + message + "\",\"data\":null}");
  }

  private boolean constantTimeEquals(String provided, String expected) {
    return MessageDigest.isEqual(
        provided.getBytes(StandardCharsets.UTF_8), expected.getBytes(StandardCharsets.UTF_8));
  }
}
