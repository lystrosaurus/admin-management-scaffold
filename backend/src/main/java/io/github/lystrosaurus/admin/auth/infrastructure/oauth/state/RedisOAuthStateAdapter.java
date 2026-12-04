package io.github.lystrosaurus.admin.auth.infrastructure.oauth.state;

import io.github.lystrosaurus.admin.auth.domain.acl.OAuthStatePort;
import io.github.lystrosaurus.admin.auth.domain.model.StateData;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

/** OAuth state 端口的 Redis 实现。 */
@Service
public class RedisOAuthStateAdapter implements OAuthStatePort {

  private static final String STATE_KEY_PREFIX = "oauth:state:";
  private static final long STATE_TTL_MINUTES = 5;
  private static final char STATE_NONCE_SEPARATOR = '.';

  private final RedisTemplate<String, StateData> redisTemplate;

  public RedisOAuthStateAdapter(
      @Qualifier("stateDataRedisTemplate") RedisTemplate<String, StateData> redisTemplate) {
    this.redisTemplate = redisTemplate;
  }

  @Override
  public String issueState(String purpose, Long userId, String redirectUri) {
    String stateId = UUID.randomUUID().toString().replace("-", "");
    String nonce = UUID.randomUUID().toString().replace("-", "");
    StateData stateData =
        new StateData(stateId, nonce, purpose, userId, redirectUri, LocalDateTime.now());
    redisTemplate
        .opsForValue()
        .set(STATE_KEY_PREFIX + stateId, stateData, STATE_TTL_MINUTES, TimeUnit.MINUTES);
    return stateId + STATE_NONCE_SEPARATOR + nonce;
  }

  @Override
  public StateData validateAndConsumeState(String state) {
    if (state == null || state.isBlank()) {
      throw new BusinessException(ErrorCode.OAUTH_STATE_INVALID);
    }
    int separatorIndex = state.lastIndexOf(STATE_NONCE_SEPARATOR);
    if (separatorIndex <= 0 || separatorIndex == state.length() - 1) {
      throw new BusinessException(ErrorCode.OAUTH_STATE_INVALID);
    }

    String stateId = state.substring(0, separatorIndex);
    String nonce = state.substring(separatorIndex + 1);

    // 一次性消费：无论 nonce 是否匹配都删除，避免重放
    StateData stateData = redisTemplate.opsForValue().getAndDelete(STATE_KEY_PREFIX + stateId);
    if (stateData == null) {
      throw new BusinessException(ErrorCode.OAUTH_STATE_INVALID);
    }
    if (!constantTimeEquals(stateData.nonce(), nonce)) {
      throw new BusinessException(ErrorCode.OAUTH_NONCE_INVALID);
    }
    return stateData;
  }

  private boolean constantTimeEquals(String expected, String actual) {
    if (expected == null || actual == null) {
      return false;
    }
    return MessageDigest.isEqual(
        expected.getBytes(StandardCharsets.UTF_8), actual.getBytes(StandardCharsets.UTF_8));
  }
}
