package io.github.lystrosaurus.admin.shared.infrastructure.config;

import io.github.lystrosaurus.admin.auth.domain.model.StateData;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

/**
 * RedisTemplate 配置。
 *
 * <p>SEC-002 将 OAuth state 改为 Redis 存储后，{@code RedisOAuthStateAdapter} 需要类型安全的 {@code
 * RedisTemplate<String, StateData>}；{@code AuthApplicationService} / {@code
 * TokenVersionInterceptor} 需要 {@code RedisTemplate<String, Object>}。Spring Boot 自动配置仅提供 {@code
 * RedisTemplate<Object, Object>}，泛型不匹配，故在此显式声明两个类型安全的模板。
 *
 * <p>序列化统一使用 Spring Data Redis 4 的 Jackson 3 序列化器（{@code tools.jackson}），与 Spring Boot 4 的
 * HTTP 消息转换器保持同一套 Jackson 版本语义；Jackson 3 已内置 java.time 支持，无需额外注册 JavaTimeModule。
 *
 * <p>两个 bean 均依赖 {@link RedisConnectionFactory}（由 Redisson / Spring Data Redis 自动配置提供）， 以方法参数形式注入，在
 * bean 实例化时由 Spring 解析，故无需额外的 {@code @ConditionalOnBean}。
 */
@Configuration
public class RedisTemplateConfig {

  @Bean
  public RedisTemplate<String, StateData> stateDataRedisTemplate(
      RedisConnectionFactory connectionFactory) {
    RedisTemplate<String, StateData> template = new RedisTemplate<>();
    template.setConnectionFactory(connectionFactory);
    StringRedisSerializer keySerializer = new StringRedisSerializer();
    template.setKeySerializer(keySerializer);
    template.setHashKeySerializer(keySerializer);
    JacksonJsonRedisSerializer<StateData> valueSerializer =
        new JacksonJsonRedisSerializer<>(StateData.class);
    template.setValueSerializer(valueSerializer);
    template.setHashValueSerializer(valueSerializer);
    template.afterPropertiesSet();
    return template;
  }

  /**
   * 无类型提示的 JSON 序列化模板，仅供存储标量值（当前为 tokenVersion 的 {@code Integer}）。
   *
   * <p>刻意不启用 Jackson 默认类型信息（{@code @class}）：默认类型信息在反序列化时按其声明的类实例化，属于已知的远程代码执行面。
   * 若后续需要存放复杂对象，应新增类型明确的模板而非打开默认类型信息。
   */
  @Bean
  public RedisTemplate<String, Object> objectRedisTemplate(
      RedisConnectionFactory connectionFactory) {
    RedisTemplate<String, Object> template = new RedisTemplate<>();
    template.setConnectionFactory(connectionFactory);
    StringRedisSerializer keySerializer = new StringRedisSerializer();
    template.setKeySerializer(keySerializer);
    template.setHashKeySerializer(keySerializer);
    JacksonJsonRedisSerializer<Object> valueSerializer =
        new JacksonJsonRedisSerializer<>(Object.class);
    template.setValueSerializer(valueSerializer);
    template.setHashValueSerializer(valueSerializer);
    template.afterPropertiesSet();
    return template;
  }
}
