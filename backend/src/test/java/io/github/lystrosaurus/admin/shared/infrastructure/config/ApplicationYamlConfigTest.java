package io.github.lystrosaurus.admin.shared.infrastructure.config;

import static org.junit.jupiter.api.Assertions.*;

import java.io.InputStream;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

/**
 * application.yml 关键安全配置的回归测试。
 *
 * <p>历史问题：default-deny 的 YAML 被写成字面量 {@code auth:/n ...}，导致开关静默失效（fail-open）。
 */
@DisplayName("application.yml 安全开关配置")
class ApplicationYamlConfigTest {

  @Test
  @DisplayName("auth.default-deny.enabled 必须为 true（fail-closed）")
  @SuppressWarnings("unchecked")
  void default_deny_should_be_enabled() throws Exception {
    Map<String, Object> root = loadApplicationYaml();
    Map<String, Object> auth = (Map<String, Object>) root.get("auth");
    assertNotNull(auth, "application.yml 缺少 auth 配置");
    Map<String, Object> defaultDeny = (Map<String, Object>) auth.get("default-deny");
    assertNotNull(defaultDeny, "application.yml 缺少 auth.default-deny 配置");
    assertEquals(Boolean.TRUE, defaultDeny.get("enabled"));
  }

  @Test
  @DisplayName("OAuth 回调白名单必须覆盖三套前端 dev server 端口")
  @SuppressWarnings("unchecked")
  void oauth_redirect_whitelist_should_cover_frontend_ports() throws Exception {
    Map<String, Object> root = loadApplicationYaml();
    Map<String, Object> app = (Map<String, Object>) root.get("app");
    Map<String, Object> oauth = (Map<String, Object>) app.get("oauth");
    String whitelist = String.valueOf(oauth.get("redirect-whitelist"));

    assertTrue(whitelist.contains("http://localhost:3000"), whitelist);
    assertTrue(whitelist.contains("http://localhost:3100"), whitelist);
    assertTrue(whitelist.contains("http://localhost:3200"), whitelist);
    assertNotNull(oauth.get("redirect-uri"));
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> loadApplicationYaml() throws Exception {
    try (InputStream in = getClass().getResourceAsStream("/application.yml")) {
      assertNotNull(in, "application.yml 不存在");
      return new Yaml().load(in);
    }
  }
}
