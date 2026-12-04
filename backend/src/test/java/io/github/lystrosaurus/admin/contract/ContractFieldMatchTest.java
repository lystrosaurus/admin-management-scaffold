package io.github.lystrosaurus.admin.contract;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import io.github.lystrosaurus.admin.ops.adapter.web.OpsController;
import io.github.lystrosaurus.admin.ops.application.vo.AppInfoResponse;
import io.github.lystrosaurus.admin.organization.employee.adapter.request.EmployeeUpdateRequest;
import io.github.lystrosaurus.admin.shared.adapter.web.ApiResponse;
import io.github.lystrosaurus.admin.system.user.domain.model.UserStatus;
import jakarta.validation.constraints.Pattern;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.stream.Stream;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

/**
 * 前后端契约对齐测试（字段名 + 状态枚举）。
 *
 * <p>背景：曾发生「飞书点击绑定跳首页」的线上 bug——后端 {@code OAuthAuthorizeResponse} 序列化字段名为 {@code
 * authorizeUrl}，前端解构的是 {@code url}，拿到 {@code undefined} 后静默跳回首页。后端 MVC 测试只「自验证」后端发了什么，
 * 从不校验前端期望的字段名，因此该类契约裂缝长期未被发现。
 *
 * <p>本测试直接读取 {@code frontend/src/types/*.ts} 的类型声明，与后端 VO 的实际序列化字段做差集断言；同时校验前端状态枚举取值
 * 必须落在后端枚举/校验约束之内。任一侧改字段名或枚举值而不同步，测试立即变红。
 */
class ContractFieldMatchTest {

  /** 前端类型名 -> 后端 VO 全限定类名（按 (方法+路径) 配对，此处手工登记关键契约）。 */
  private static final Map<String, String> VO_MANIFEST =
      Map.of(
          "OAuthAuthorizeUrl",
          "io.github.lystrosaurus.admin.auth.application.vo.OAuthAuthorizeResponse",
          "OAuthAccount",
          "io.github.lystrosaurus.admin.auth.application.vo.ExternalAccountResponse",
          "SecurityProfileVO",
          "io.github.lystrosaurus.admin.auth.application.vo.SecurityProfileResponse",
          "UserVO",
          "io.github.lystrosaurus.admin.system.user.application.vo.UserResponse",
          "MenuVO",
          "io.github.lystrosaurus.admin.system.menu.application.vo.MenuResponse",
          "AppInfo",
          "io.github.lystrosaurus.admin.ops.application.vo.AppInfoResponse");

  /**
   * 定位前端类型目录：从 Maven 工作目录（backend/）向上查找包含 {@code frontend/src/types} 的仓库根。
   *
   * <p>不使用绝对路径兜底——换机器/换检出目录后硬编码路径会静默失效，让契约测试变成假绿。
   */
  private static Path typesDir() {
    Path current = Paths.get(System.getProperty("user.dir")).toAbsolutePath();
    while (current != null) {
      Path candidate = current.resolve("frontend").resolve("src").resolve("types");
      if (Files.isDirectory(candidate)) {
        return candidate;
      }
      current = current.getParent();
    }
    return null;
  }

  /** 解析全部 TS 类型声明，返回 类型名 -> 字段名集合。 */
  private Map<String, Set<String>> parseTsTypes(Path dir) throws Exception {
    Map<String, Set<String>> map = new HashMap<>();
    try (Stream<Path> files = Files.list(dir)) {
      for (Path file : files.filter(p -> p.toString().endsWith(".ts")).toList()) {
        String src = Files.readString(file);
        Matcher m =
            java.util.regex.Pattern.compile(
                    "(?:type|interface)\\s+(\\w+)\\s*(?:=\\s*)?\\{([^}]*)\\}")
                .matcher(src);
        while (m.find()) {
          Set<String> fields = new HashSet<>();
          Matcher fm = java.util.regex.Pattern.compile("(\\w+)\\s*\\??\\s*:").matcher(m.group(2));
          while (fm.find()) {
            fields.add(fm.group(1));
          }
          map.put(m.group(1), fields);
        }
      }
    }
    return map;
  }

  /** 取后端 VO 的序列化字段名（record 用组件名，class 用声明字段名）。 */
  private Set<String> backendFields(String fqn) throws Exception {
    Class<?> c = Class.forName(fqn);
    Set<String> set = new HashSet<>();
    if (c.isRecord()) {
      for (RecordComponent rc : c.getRecordComponents()) {
        set.add(rc.getName());
      }
    } else {
      for (Field f : c.getDeclaredFields()) {
        set.add(f.getName());
      }
    }
    return set;
  }

  /** 取前端某个联合类型字面量集合，如 {@code export type Status = 'ENABLED' | 'DISABLED'}。 */
  private Set<String> tsUnionLiterals(Path typesDir, String typeName) throws Exception {
    java.util.regex.Pattern p =
        java.util.regex.Pattern.compile(
            "type\\s+" + typeName + "\\s*=\\s*([^;]+);", java.util.regex.Pattern.DOTALL);
    Set<String> values = new HashSet<>();
    try (Stream<Path> files = Files.list(typesDir)) {
      for (Path file : files.filter(f -> f.toString().endsWith(".ts")).toList()) {
        Matcher m = p.matcher(Files.readString(file));
        while (m.find()) {
          Matcher literal = java.util.regex.Pattern.compile("'([^']+)'").matcher(m.group(1));
          while (literal.find()) {
            values.add(literal.group(1));
          }
        }
      }
    }
    return values;
  }

  @Test
  void frontendFieldsSubsetOfBackendVoFields() throws Exception {
    Path dir = typesDir();
    Assumptions.assumeTrue(dir != null, "未找到 frontend/src/types，跳过前端契约测试（后端单独构建时）");
    Map<String, Set<String>> ts = parseTsTypes(dir);
    StringBuilder failures = new StringBuilder();

    for (Map.Entry<String, String> e : VO_MANIFEST.entrySet()) {
      Set<String> feFields = ts.get(e.getKey());
      assertNotNull(feFields, "前端类型未在 frontend/src/types 找到: " + e.getKey());
      Set<String> beFields = backendFields(e.getValue());

      for (String f : feFields) {
        if (!beFields.contains(f)) {
          failures.append(
              String.format(
                  "  [%s] 前端字段 '%s' 在后端 VO %s 中不存在（后端字段: %s）%n",
                  e.getKey(), f, e.getValue(), beFields));
        }
      }
    }

    if (failures.length() > 0) {
      fail("前后端契约不匹配（前端字段 ⊄ 后端 VO 字段）:\n" + failures);
    }
  }

  /** 状态枚举：前端 Status 的每个字面量都必须是后端 UserStatus 的合法常量。 */
  @Test
  void frontendStatusEnumIsBackendCompatible() throws Exception {
    Path dir = typesDir();
    Assumptions.assumeTrue(dir != null, "未找到 frontend/src/types，跳过前端契约测试（后端单独构建时）");

    Set<String> feValues = tsUnionLiterals(dir, "Status");
    Set<String> beValues = new HashSet<>();
    Arrays.stream(UserStatus.values()).forEach(s -> beValues.add(s.name()));

    assertFalse(feValues.isEmpty(), "未在 frontend/src/types 解析到 Status 联合类型");
    for (String v : feValues) {
      assertTrue(
          beValues.contains(v),
          String.format("前端 Status 取值 '%s' 不是后端 UserStatus 的常量（后端: %s）", v, beValues));
    }
  }

  /** 员工在职状态：前端 EmploymentStatus 的取值必须匹配后端 UpdateRequest 的 @Pattern 约束。 */
  @Test
  void frontendEmploymentStatusMatchesBackendPattern() throws Exception {
    Path dir = typesDir();
    Assumptions.assumeTrue(dir != null, "未找到 frontend/src/types，跳过前端契约测试（后端单独构建时）");

    Set<String> feValues = tsUnionLiterals(dir, "EmploymentStatus");
    assertFalse(feValues.isEmpty(), "未在 frontend/src/types 解析到 EmploymentStatus 联合类型");

    Pattern pattern =
        EmployeeUpdateRequest.class.getDeclaredField("employmentStatus").getAnnotation(
            Pattern.class);
    assertNotNull(pattern, "EmployeeUpdateRequest.employmentStatus 缺少 @Pattern 约束");

    for (String v : feValues) {
      assertTrue(
          java.util.regex.Pattern.matches(pattern.regexp(), v),
          String.format(
              "前端 EmploymentStatus 取值 '%s' 不满足后端约束 %s", v, pattern.regexp()));
    }
  }

  /** 系统状态接口的返回契约：{@code OpsController#info} 必须返回 {@code ApiResponse<AppInfoResponse>}。 */
  @Test
  void opsInfoReturnsAppInfoResponse() throws Exception {
    Method info = OpsController.class.getMethod("info");
    ParameterizedType returnType = (ParameterizedType) info.getGenericReturnType();
    assertTrue(
        returnType.getRawType() == ApiResponse.class,
        "OpsController#info 必须返回 ApiResponse，实际: " + returnType);
    assertTrue(
        returnType.getActualTypeArguments()[0] == AppInfoResponse.class,
        "OpsController#info 的数据体必须是 AppInfoResponse，实际: " + returnType);
  }

  /**
   * 显式回归用例：飞书 bug 的根因保护。
   *
   * <p>前端 {@code OAuthAuthorizeUrl} 期望字段 {@code url}；后端 {@code OAuthAuthorizeResponse} 必须序列化 {@code
   * url}，且绝不能再出现 {@code authorizeUrl}。
   */
  @Test
  void oauthAuthorizeUrlFieldIsUrlNotAuthorizeUrl() throws Exception {
    Set<String> be =
        backendFields("io.github.lystrosaurus.admin.auth.application.vo.OAuthAuthorizeResponse");
    assertTrue(
        be.contains("url"),
        "OAuthAuthorizeResponse 必须序列化字段 'url'（前端 OAuthAuthorizeUrl.url 依赖此字段），实际字段: " + be);
    assertFalse(
        be.contains("authorizeUrl"),
        "回归保护：OAuthAuthorizeResponse 不应再使用 'authorizeUrl'（曾导致飞书绑定跳首页）");
  }
}
