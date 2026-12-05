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
  @DisplayName("local profile 应允许 schema 迁移晚于 V900 本地种子应用")
  @SuppressWarnings("unchecked")
  void local_profile_should_allow_migrations_after_local_seed() throws Exception {
    Map<String, Object> root = loadApplicationYaml("/application-local.yml");
    Map<String, Object> flyway = (Map<String, Object>) root.get("spring.flyway");
    assertNotNull(flyway, "application-local.yml 缺少 spring.flyway 配置");
    assertEquals(Boolean.TRUE, flyway.get("out-of-order"));
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> loadApplicationYaml() throws Exception {
    return loadApplicationYaml("/application.yml");
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> loadApplicationYaml(String resource) throws Exception {
    try (InputStream in = getClass().getResourceAsStream(resource)) {
      assertNotNull(in, resource + " 不存在");
      return new Yaml().load(in);
    }
  }
}
