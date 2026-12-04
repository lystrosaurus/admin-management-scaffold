package io.github.lystrosaurus.admin.integration;

import static org.junit.jupiter.api.Assertions.*;

import io.github.lystrosaurus.admin.IntegrationTest;
import io.github.lystrosaurus.admin.shared.application.vo.PageResult;
import io.github.lystrosaurus.admin.shared.domain.exception.DomainException;
import io.github.lystrosaurus.admin.system.user.application.vo.UserDetailResponse;
import io.github.lystrosaurus.admin.system.user.application.vo.UserResponse;
import io.github.lystrosaurus.admin.system.user.application.UserApplicationService;
import io.github.lystrosaurus.admin.system.user.application.command.UserCreateCommand;
import io.github.lystrosaurus.admin.system.user.application.command.UserQuery;
import io.github.lystrosaurus.admin.system.user.application.command.UserUpdateCommand;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserRepository;
import io.github.lystrosaurus.admin.system.user.domain.model.UserErrorCode;
import io.github.lystrosaurus.admin.system.user.domain.model.UserId;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

/** 用户 CRUD 集成测试 — 测试完整的用户增删改查流程 */
@DisplayName("用户 CRUD 集成测试")
@Transactional
class UserCrudIntegrationTest extends IntegrationTest {

  /**
   * 本用例关注 CRUD 语义，不搭建 Sa-Token 登录态；数据权限过滤行为由 {@link DataScopeIntegrationTest}
   * 与查询仓储单测覆盖，这里用 mock 让范围返回 ALL（null）。
   */
  @org.springframework.test.context.bean.override.mockito.MockitoBean
  private io.github.lystrosaurus.admin.shared.infrastructure.datascope.DataScopeHelper
      dataScopeHelper;

  @Autowired private UserApplicationService userApplicationService;

  @Autowired private UserRepository userRepository;

  @Autowired private BCryptPasswordEncoder passwordEncoder;

  @Autowired private DataSource dataSource;

  @BeforeEach
  void cleanUp() {
    // 数据权限按 ALL（null）处理，避免 mock 默认返回空集合导致查询被限制为 0 条
    org.mockito.Mockito.lenient().when(dataScopeHelper.getAccessibleOrgIds()).thenReturn(null);

    // 清理可能残留的测试数据
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    jdbc.update(
        "DELETE FROM sys_user WHERE username LIKE 'crud\\\\_%' ESCAPE '\\\\' OR username LIKE 'dup\\\\_%' ESCAPE '\\\\' OR username LIKE 'detail\\\\_%' ESCAPE '\\\\' OR username LIKE 'update\\\\_%' ESCAPE '\\\\' OR username LIKE 'delete\\\\_%' ESCAPE '\\\\' OR username LIKE 'page\\\\_%' ESCAPE '\\\\' OR username LIKE 'bcrypt\\\\_%' ESCAPE '\\\\'");
  }

  // ==================== 创建用户 ====================

  @Test
  @DisplayName("应该成功创建用户")
  void should_create_user_successfully() {
    UserCreateCommand command =
        new UserCreateCommand("crud_test_user", "pass123456", "CRUD测试", null, null);

    UserResponse result = userApplicationService.create(command);

    assertNotNull(result);
    assertNotNull(result.id());
    assertEquals("crud_test_user", result.username());
    assertEquals("CRUD测试", result.nickname());
  }

  @Test
  @DisplayName("应该抛出 USER_ALREADY_EXISTS 当用户名重复")
  void should_throw_already_exists_when_username_duplicate() {
    UserCreateCommand first = new UserCreateCommand("dup_user", "pass123456", null, null, null);
    userApplicationService.create(first);

    UserCreateCommand duplicate = new UserCreateCommand("dup_user", "pass123456", null, null, null);
    DomainException ex =
        assertThrows(DomainException.class, () -> userApplicationService.create(duplicate));
    assertEquals(UserErrorCode.USER_ALREADY_EXISTS.code(), ex.code());
  }

  // ==================== 查询用户 ====================

  @Test
  @DisplayName("应该查询用户详情")
  void should_find_user_detail_by_id() {
    UserCreateCommand command =
        new UserCreateCommand("detail_user", "pass123456", "详情测试", null, null);
    UserResponse created = userApplicationService.create(command);

    UserDetailResponse detail = userApplicationService.findById(created.id());

    assertNotNull(detail);
    assertEquals("detail_user", detail.username());
    assertEquals("详情测试", detail.nickname());
  }

  @Test
  @DisplayName("应该抛出 USER_NOT_FOUND 当查询不存在的用户")
  void should_throw_not_found_when_user_not_exist() {
    DomainException ex =
        assertThrows(DomainException.class, () -> userApplicationService.findById(999999L));
    assertEquals(UserErrorCode.USER_NOT_FOUND.code(), ex.code());
  }

  // ==================== 更新用户 ====================

  @Test
  @DisplayName("应该成功更新用户信息")
  void should_update_user_successfully() {
    UserCreateCommand createCommand =
        new UserCreateCommand("update_user", "pass123456", null, null, null);
    UserResponse created = userApplicationService.create(createCommand);

    UserUpdateCommand updateCommand =
        new UserUpdateCommand("更新昵称", "13900139000", "update@test.com", null);
    UserResponse updated = userApplicationService.update(created.id(), updateCommand);

    assertEquals("更新昵称", updated.nickname());
    assertEquals("13900139000", updated.phone());
    assertEquals("update@test.com", updated.email());
  }

  // ==================== 删除用户 ====================

  @Test
  @DisplayName("应该逻辑删除用户")
  void should_soft_delete_user() {
    UserCreateCommand command =
        new UserCreateCommand("delete_user", "pass123456", null, null, null);
    UserResponse created = userApplicationService.create(command);

    userApplicationService.deleteById(created.id());

    // 逻辑删除后仓储 findById 应为空（@TableLogic）
    assertTrue(userRepository.findById(UserId.of(created.id())).isEmpty(), "逻辑删除后不应查到该用户");
  }

  // ==================== 分页查询 ====================

  @Test
  @DisplayName("应该分页查询用户列表")
  void should_find_users_with_pagination() {
    // 创建多个测试用户
    for (int i = 1; i <= 5; i++) {
      userApplicationService.create(
          new UserCreateCommand("page_user_" + i, "pass123456", "分页测试" + i, null, null));
    }

    UserQuery query = new UserQuery("page_user_", null, null);
    PageResult<UserResponse> page1 = userApplicationService.findPage(query, 1, 3);
    PageResult<UserResponse> page2 = userApplicationService.findPage(query, 2, 3);

    assertTrue(page1.total() >= 5, "总记录数应 >= 5");
    assertEquals(3, page1.items().size(), "第一页应有 3 条记录");
    assertEquals(2, page2.items().size(), "第二页应有 2 条记录");
  }

  // ==================== 密码加密验证 ====================

  @Test
  @DisplayName("创建用户时密码应使用 BCrypt 加密")
  void should_encrypt_password_with_bcrypt_on_create() {
    UserCreateCommand command =
        new UserCreateCommand("bcrypt_user", "plaintext_pwd", null, null, null);
    UserResponse created = userApplicationService.create(command);

    // 直接从数据库查询密码哈希
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    String hash =
        jdbc.queryForObject(
            "SELECT password_hash FROM sys_user WHERE id = ? AND deleted = 0",
            String.class,
            created.id());

    assertNotNull(hash, "密码哈希不应为空");
    assertNotEquals("plaintext_pwd", hash, "密码不应明文存储");
    assertTrue(hash.startsWith("$2a$") || hash.startsWith("$2b$"), "密码应为 BCrypt 格式");
    assertTrue(passwordEncoder.matches("plaintext_pwd", hash), "BCrypt 应能验证原始密码");
  }
}
