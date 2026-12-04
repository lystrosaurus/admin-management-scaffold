package io.github.lystrosaurus.admin.auth.domain.model;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * OAuth 状态数据（端口返回值对象）。
 *
 * @param state 状态标识（不含 nonce 的内部 ID）
 * @param nonce 随机数（与 state 拼接后随授权请求传递，回调时校验）
 * @param purpose 用途：LOGIN（登录）或 BIND（绑定）
 * @param userId 发起绑定时的当前用户ID（仅 BIND 用途有值）
 * @param redirectUri 回调地址（授权与换取 token 必须使用同一值）
 * @param createdAt 创建时间（LocalDateTime；Jackson 3 内置 java.time 支持，可直接序列化）
 */
public record StateData(
    String state,
    String nonce,
    String purpose,
    Long userId,
    String redirectUri,
    LocalDateTime createdAt)
    implements Serializable {}
