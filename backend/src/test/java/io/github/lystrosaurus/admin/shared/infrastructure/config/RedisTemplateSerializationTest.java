package io.github.lystrosaurus.admin.shared.infrastructure.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;

import io.github.lystrosaurus.admin.auth.domain.model.StateData;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.RedisSerializer;

/**
 * Redis 序列化往返测试。
 *
 * <p>守住 P1-24 的回归：序列化器必须使用 Jackson 3，且 {@code LocalDateTime}（OAuth state 的 {@code createdAt}）与标量
 * （tokenVersion 的 {@code Integer}）都能无损往返。
 */
class RedisTemplateSerializationTest {

  private final RedisTemplateConfig config = new RedisTemplateConfig();

  @Test
  @SuppressWarnings("unchecked")
  void stateDataRoundTripKeepsLocalDateTime() {
    RedisTemplate<String, StateData> template =
        config.stateDataRedisTemplate(mock(RedisConnectionFactory.class));
    StateData original =
        new StateData(
            "state-1", "nonce-1", "LOGIN", null, "http://localhost:3000", LocalDateTime.now());

    RedisSerializer<Object> serializer =
        (RedisSerializer<Object>) template.getValueSerializer();
    assertNotNull(serializer, "stateDataRedisTemplate 必须配置 valueSerializer");

    Object restored = serializer.deserialize(serializer.serialize(original));
    assertInstanceOf(StateData.class, restored);
    assertEquals(original, restored);
  }

  @Test
  @SuppressWarnings("unchecked")
  void objectTemplateRoundTripsScalarTokenVersion() {
    RedisTemplate<String, Object> template =
        config.objectRedisTemplate(mock(RedisConnectionFactory.class));

    RedisSerializer<Object> serializer =
        (RedisSerializer<Object>) template.getValueSerializer();
    assertNotNull(serializer, "objectRedisTemplate 必须配置 valueSerializer");

    Object restored = serializer.deserialize(serializer.serialize(3));
    assertEquals(3, restored, "tokenVersion 标量必须原样往返");
  }
}
