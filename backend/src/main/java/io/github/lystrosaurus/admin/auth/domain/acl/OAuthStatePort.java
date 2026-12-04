package io.github.lystrosaurus.admin.auth.domain.acl;

import io.github.lystrosaurus.admin.auth.domain.model.StateData;

/** OAuth state 存取端口：签发（含 nonce）、一次性消费校验。 */
public interface OAuthStatePort {

  /**
   * 生成并保存 state，返回随授权请求传递的 state 串（内部为 {@code stateId.nonce}）。
   *
   * @param purpose 用途（LOGIN / BIND）
   * @param userId 发起绑定时的当前用户ID，登录场景为 null
   * @param redirectUri 回调地址（授权与换取 token 必须一致）
   * @return 可放入授权 URL 的 state 串
   */
  String issueState(String purpose, Long userId, String redirectUri);

  /**
   * 校验 nonce 并一次性消费 state。
   *
   * @param state 回调传入的 state 串
   * @return 保存的状态数据
   */
  StateData validateAndConsumeState(String state);
}
