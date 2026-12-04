package io.github.lystrosaurus.admin.auth.infrastructure.oauth.state;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

import io.github.lystrosaurus.admin.auth.domain.model.StateData;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/** RedisOAuthStateAdapter 单元测试 */
@DisplayName("OAuth状态服务测试")
class RedisOAuthStateAdapterTest {

  @Mock private RedisTemplate<String, StateData> redisTemplate;
  @Mock private ValueOperations<String, StateData> valueOperations;
  private RedisOAuthStateAdapter stateAdapter;

  @BeforeEach
  void setUp() {
    MockitoAnnotations.openMocks(this);
    when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    stateAdapter = new RedisOAuthStateAdapter(redisTemplate);
  }

  @Test
  @DisplayName("issueState 应签发 stateId.nonce 形式的一次性 state 并写入 Redis")
  void should_issue_state_with_nonce() {
    String state =
        stateAdapter.issueState("LOGIN", null, "http://localhost:3000/oauth/callback/LARK");

    assertNotNull(state);
    int separator = state.indexOf('.');
    assertTrue(separator > 0 && separator < state.length() - 1);

    ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
    ArgumentCaptor<StateData> dataCaptor = ArgumentCaptor.forClass(StateData.class);
    verify(valueOperations).set(keyCaptor.capture(), dataCaptor.capture(), anyLong(), any());

    StateData saved = dataCaptor.getValue();
    assertEquals(state.substring(0, separator), saved.state());
    assertEquals(state.substring(separator + 1), saved.nonce());
    assertEquals("LOGIN", saved.purpose());
    assertEquals("http://localhost:3000/oauth/callback/LARK", saved.redirectUri());
    assertEquals("oauth:state:" + saved.state(), keyCaptor.getValue());
  }

  @Test
  @DisplayName("nonce 匹配时应成功消费 state")
  void should_validate_state_when_nonce_matches() {
    StateData expected =
        new StateData(
            "test-state",
            "test-nonce",
            "LOGIN",
            null,
            "http://localhost:3000/cb",
            LocalDateTime.now());
    when(valueOperations.getAndDelete("oauth:state:test-state")).thenReturn(expected);

    StateData result = stateAdapter.validateAndConsumeState("test-state.test-nonce");

    assertNotNull(result);
    assertEquals("test-state", result.state());
    assertEquals("test-nonce", result.nonce());
  }

  @Test
  @DisplayName("nonce 不匹配应抛出 OAUTH_NONCE_INVALID")
  void should_throw_exception_when_nonce_mismatched() {
    StateData expected =
        new StateData(
            "test-state",
            "test-nonce",
            "LOGIN",
            null,
            "http://localhost:3000/cb",
            LocalDateTime.now());
    when(valueOperations.getAndDelete("oauth:state:test-state")).thenReturn(expected);

    BusinessException exception =
        assertThrows(
            BusinessException.class,
            () -> stateAdapter.validateAndConsumeState("test-state.wrong-nonce"));
    assertEquals(ErrorCode.OAUTH_NONCE_INVALID.getCode(), exception.getCode());
  }

  @Test
  @DisplayName("验证不存在的 state 应该抛出 OAUTH_STATE_INVALID")
  void should_throw_exception_when_validating_nonexistent_state() {
    when(valueOperations.getAndDelete(any())).thenReturn(null);

    BusinessException exception =
        assertThrows(
            BusinessException.class,
            () -> stateAdapter.validateAndConsumeState("nonexistent.nonce"));
    assertEquals(ErrorCode.OAUTH_STATE_INVALID.getCode(), exception.getCode());
  }

  @Test
  @DisplayName("缺少 nonce 分隔符的 state 应该抛出 OAUTH_STATE_INVALID")
  void should_throw_exception_when_state_malformed() {
    BusinessException exception =
        assertThrows(
            BusinessException.class, () -> stateAdapter.validateAndConsumeState("no-separator"));
    assertEquals(ErrorCode.OAUTH_STATE_INVALID.getCode(), exception.getCode());
    verify(valueOperations, never()).getAndDelete(any());
  }

  @Test
  @DisplayName("空 state 应该抛出 OAUTH_STATE_INVALID")
  void should_throw_exception_when_state_blank() {
    BusinessException exception =
        assertThrows(BusinessException.class, () -> stateAdapter.validateAndConsumeState(" "));
    assertEquals(ErrorCode.OAUTH_STATE_INVALID.getCode(), exception.getCode());
  }
}
