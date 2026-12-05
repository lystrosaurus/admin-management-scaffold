package io.github.lystrosaurus.admin.shared.infrastructure.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.RedisSerializer;

/** Redis 序列化往返测试，守住 tokenVersion 标量的 Jackson 3 无损序列化。 */
class RedisTemplateSerializationTest {

  private final RedisTemplateConfig config = new RedisTemplateConfig();

  @Test
  @SuppressWarnings("unchecked")
  void objectTemplateRoundTripsScalarTokenVersion() {
    RedisTemplate<String, Object> template =
        config.objectRedisTemplate(mock(RedisConnectionFactory.class));

    RedisSerializer<Object> serializer = (RedisSerializer<Object>) template.getValueSerializer();
    assertNotNull(serializer, "objectRedisTemplate 必须配置 valueSerializer");

    Object restored = serializer.deserialize(serializer.serialize(3));
    assertEquals(3, restored, "tokenVersion 标量必须原样往返");
  }
}
