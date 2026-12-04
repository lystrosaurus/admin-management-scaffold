package io.github.lystrosaurus.admin.auth.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cn.dev33.satoken.stp.StpUtil;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserRepository;
import io.github.lystrosaurus.admin.system.user.domain.model.User;
import io.github.lystrosaurus.admin.system.user.domain.model.UserId;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/** TokenVersion 校验拦截器单元测试：验证 fail-closed 与版本比对语义。 */
@ExtendWith(MockitoExtension.class)
class TokenVersionInterceptorTest {

  private static final long USER_ID = 9L;

  @Mock private RedisTemplate<String, Object> redisTemplate;

  @Mock private ValueOperations<String, Object> valueOperations;

  @Mock private UserRepository userRepository;

  private MockedStatic<StpUtil> stpUtilMock;

  private TokenVersionInterceptor interceptor;

  @BeforeEach
  void setUp() {
    interceptor = new TokenVersionInterceptor(redisTemplate, userRepository);
    stpUtilMock = mockStatic(StpUtil.class);
    stpUtilMock.when(StpUtil::getLoginIdAsLong).thenReturn(USER_ID);
  }

  @AfterEach
  void tearDown() {
    stpUtilMock.close();
  }

  @Test
  @DisplayName("Redis 中缺少 tokenVersion 时应拒绝访问（fail-closed）")
  void should_reject_when_token_version_missing() {
    when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    when(valueOperations.get("satoken:login:token-version:" + USER_ID)).thenReturn(null);

    BusinessException exception =
        assertThrows(
            BusinessException.class, () -> interceptor.preHandle(null, null, new Object()));

    assertEquals(ErrorCode.AUTH_401.getCode(), exception.getCode());
    stpUtilMock.verify(StpUtil::logout);
  }

  @Test
  @DisplayName("会话版本与数据库不一致时应拒绝访问")
  void should_reject_when_token_version_mismatched() {
    when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    when(valueOperations.get("satoken:login:token-version:" + USER_ID)).thenReturn(1);
    User user = mock(User.class);
    when(user.tokenVersion()).thenReturn(2);
    when(userRepository.findById(UserId.of(USER_ID))).thenReturn(Optional.of(user));

    BusinessException exception =
        assertThrows(
            BusinessException.class, () -> interceptor.preHandle(null, null, new Object()));

    assertEquals(ErrorCode.AUTH_401.getCode(), exception.getCode());
    stpUtilMock.verify(StpUtil::logout);
  }

  @Test
  @DisplayName("会话版本与数据库一致时放行")
  void should_pass_when_token_version_matched() {
    when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    when(valueOperations.get("satoken:login:token-version:" + USER_ID)).thenReturn("3");
    User user = mock(User.class);
    when(user.tokenVersion()).thenReturn(3);
    when(userRepository.findById(UserId.of(USER_ID))).thenReturn(Optional.of(user));

    assertTrue(interceptor.preHandle(null, null, new Object()));
    verify(userRepository).findById(UserId.of(USER_ID));
  }
}
