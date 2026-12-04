package io.github.lystrosaurus.admin.auth.application;

import io.github.lystrosaurus.admin.auth.application.vo.ExternalAccountResponse;
import io.github.lystrosaurus.admin.auth.application.vo.OAuthAuthorizeResponse;
import io.github.lystrosaurus.admin.auth.application.vo.OAuthLoginResponse;
import io.github.lystrosaurus.admin.auth.application.command.BindExternalAccountCommand;
import io.github.lystrosaurus.admin.auth.domain.acl.AuthProviderCatalog;
import io.github.lystrosaurus.admin.auth.domain.acl.ExternalAccountRepository;
import io.github.lystrosaurus.admin.auth.domain.acl.OAuthClient;
import io.github.lystrosaurus.admin.auth.domain.acl.OAuthClientCatalog;
import io.github.lystrosaurus.admin.auth.domain.acl.OAuthStatePort;
import io.github.lystrosaurus.admin.auth.domain.acl.OAuthTokenResponse;
import io.github.lystrosaurus.admin.auth.domain.acl.OAuthUserInfo;
import io.github.lystrosaurus.admin.auth.domain.acl.TokenSessionPort;
import io.github.lystrosaurus.admin.auth.domain.model.AuthProvider;
import io.github.lystrosaurus.admin.auth.domain.model.ExternalAccount;
import io.github.lystrosaurus.admin.auth.domain.model.StateData;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * OAuth 应用服务。
 *
 * <p>完整闭环：授权时校验回调来源白名单并签发一次性 state（含 nonce）；回调时校验 state/nonce， 已绑定账号直接登录，未绑定账号返回 {@code needBind}
 * 由前端引导绑定；绑定流程将三方账号绑定到 发起授权时的登录用户。
 */
@Service
@RequiredArgsConstructor
public class OAuthApplicationService {

  /** 用途：登录 */
  public static final String PURPOSE_LOGIN = "LOGIN";

  /** 用途：绑定 */
  public static final String PURPOSE_BIND = "BIND";

  private final OAuthClientCatalog clientCatalog;
  private final OAuthStatePort statePort;
  private final AuthProviderCatalog providerCatalog;
  private final ExternalAccountRepository accountRepository;
  private final ExternalAccountApplicationService externalAccountService;
  private final TokenSessionPort tokenSessionPort;
  private final AuthApplicationService authApplicationService;

  /** 未显式传入 redirectBase 时的回退来源 */
  @Value("${app.oauth.redirect-uri:http://localhost:3000}")
  private String defaultRedirectBase;

  /** 允许的回调来源白名单（精确匹配 origin） */
  @Value(
      "${app.oauth.redirect-whitelist:http://localhost:3000,http://localhost:3100,http://localhost:3200}")
  private List<String> redirectWhitelist;

  /**
   * 发起授权。
   *
   * @param providerCode 认证源编码（LARK / WECOM / WECHAT）
   * @param redirectBase 前端实际访问源（如 http://localhost:3000），必须命中白名单；可空时回退默认值
   * @param purpose 用途（login / bind），缺省为 login
   * @return 授权 URL 与 state
   */
  public OAuthAuthorizeResponse authorize(
      String providerCode, String redirectBase, String purpose) {
    enabledProvider(providerCode);
    OAuthClient client = clientCatalog.getClient(providerCode);

    String normalizedPurpose = normalizePurpose(purpose);

    Long userId = null;
    if (PURPOSE_BIND.equals(normalizedPurpose)) {
      // 绑定必须基于已登录会话，避免匿名请求把三方账号绑定到任意用户
      if (!tokenSessionPort.isLogin()) {
        throw new BusinessException(ErrorCode.AUTH_401);
      }
      userId = tokenSessionPort.currentUserId();
    }

    String base = resolveRedirectBase(redirectBase);
    String callbackUri = base + "/oauth/callback/" + providerCode;
    String state = statePort.issueState(normalizedPurpose, userId, callbackUri);

    // 部分提供方（如 WECHAT）尚未实现，buildAuthorizationUrl 会抛
    // UnsupportedOperationException，这里转译为清晰的业务错误，避免返回原始 500。
    String authorizeUrl;
    try {
      authorizeUrl = client.buildAuthorizationUrl(state, callbackUri);
    } catch (UnsupportedOperationException e) {
      throw new BusinessException(ErrorCode.OAUTH_PROVIDER_NOT_SUPPORTED);
    }

    return new OAuthAuthorizeResponse(authorizeUrl, state);
  }

  /**
   * 处理 OAuth 回调。
   *
   * <p>state 中的 purpose 决定行为：LOGIN 时已绑定账号直接登录、未绑定返回 needBind；BIND 时校验 当前会话与 state 中的用户一致后绑定三方账号。
   *
   * @param providerCode 认证源编码
   * @param code 授权码
   * @param state 授权时签发的 state
   * @return 登录/绑定结果
   */
  @Transactional(rollbackFor = Exception.class)
  public OAuthLoginResponse handleCallback(String providerCode, String code, String state) {
    StateData stateData = statePort.validateAndConsumeState(state);

    AuthProvider provider = enabledProvider(providerCode);
    OAuthClient client = clientCatalog.getClient(providerCode);

    // 授权与换取 token 必须使用同一个 redirect_uri
    OAuthTokenResponse tokenResponse = client.exchangeCode(code, stateData.redirectUri());
    OAuthUserInfo userInfo = resolveUserInfo(client, tokenResponse);

    ExternalAccount existing =
        accountRepository
            .findByProviderIdAndProviderUserId(provider.id(), userInfo.providerUserId())
            .orElse(null);

    if (PURPOSE_BIND.equals(stateData.purpose())) {
      return handleBindCallback(provider, stateData, existing, userInfo);
    }

    // 登录用途：已绑定直接建立会话
    if (existing != null) {
      LocalDateTime now = LocalDateTime.now();
      existing.touchLastLogin(now);
      accountRepository.update(existing);

      String token = authApplicationService.loginByOAuth(existing.getUserId(), providerCode);
      return new OAuthLoginResponse(token, false, null);
    }

    // 未绑定：由前端引导用户先用账号密码登录，再前往账号安全页绑定
    String identifierJson =
        "{\"providerUserId\":\""
            + userInfo.providerUserId()
            + "\",\"provider\":\""
            + providerCode
            + "\"}";
    return new OAuthLoginResponse(null, true, identifierJson);
  }

  /** 绑定用途回调：会话必须与发起授权时的用户一致 */
  private OAuthLoginResponse handleBindCallback(
      AuthProvider provider,
      StateData stateData,
      ExternalAccount existing,
      OAuthUserInfo userInfo) {
    Long userId = stateData.userId();
    if (userId == null
        || !tokenSessionPort.isLogin()
        || !userId.equals(tokenSessionPort.currentUserId())) {
      throw new BusinessException(ErrorCode.AUTH_401);
    }
    if (existing != null) {
      throw new BusinessException(ErrorCode.BIND_ACCOUNT_ALREADY_EXISTS);
    }

    externalAccountService.bind(
        new BindExternalAccountCommand(
            provider.id(),
            userInfo.providerUserId(),
            null,
            userInfo.nickname(),
            userInfo.avatarUrl(),
            userInfo.identifierJson()));
    return new OAuthLoginResponse(null, false, null);
  }

  @Transactional(rollbackFor = Exception.class)
  public ExternalAccountResponse bindAccount(String providerCode, String code, String state) {
    StateData stateData = statePort.validateAndConsumeState(state);

    AuthProvider provider = enabledProvider(providerCode);
    OAuthClient client = clientCatalog.getClient(providerCode);

    // 授权与换取 token 必须使用同一个 redirect_uri
    OAuthTokenResponse tokenResponse = client.exchangeCode(code, stateData.redirectUri());
    OAuthUserInfo userInfo = resolveUserInfo(client, tokenResponse);

    ExternalAccount existing =
        accountRepository
            .findByProviderIdAndProviderUserId(provider.id(), userInfo.providerUserId())
            .orElse(null);
    if (existing != null) {
      throw new BusinessException(ErrorCode.BIND_ACCOUNT_ALREADY_EXISTS);
    }

    return externalAccountService.bind(
        new BindExternalAccountCommand(
            provider.id(),
            userInfo.providerUserId(),
            null,
            userInfo.nickname(),
            userInfo.avatarUrl(),
            userInfo.identifierJson()));
  }

  @Transactional(rollbackFor = Exception.class)
  public void unbindAccount(String providerCode, Long accountId) {
    Long currentUserId = tokenSessionPort.currentUserId();
    ExternalAccount account =
        accountRepository
            .findById(accountId)
            .orElseThrow(() -> new BusinessException(ErrorCode.EXTERNAL_ACCOUNT_NOT_FOUND));
    if (!account.getUserId().equals(currentUserId)) {
      throw new BusinessException(ErrorCode.EXTERNAL_ACCOUNT_NOT_FOUND);
    }

    externalAccountService.unbind(accountId);
  }

  private OAuthUserInfo resolveUserInfo(OAuthClient client, OAuthTokenResponse tokenResponse) {
    return tokenResponse.providerUserId() != null
        ? new OAuthUserInfo(tokenResponse.providerUserId(), null, null, null)
        : client.getUserInfo(tokenResponse.accessToken());
  }

  /** 解析并校验回调来源：必须是白名单中的精确 origin */
  private String resolveRedirectBase(String redirectBase) {
    String candidate =
        (redirectBase != null && !redirectBase.isBlank())
            ? redirectBase.trim()
            : defaultRedirectBase;
    String normalized = stripTrailingSlash(candidate);
    if (!allowedRedirectBases().contains(normalized)) {
      throw new BusinessException(ErrorCode.OAUTH_REDIRECT_URI_INVALID);
    }
    return normalized;
  }

  private Set<String> allowedRedirectBases() {
    Set<String> allowed = new HashSet<>();
    if (redirectWhitelist != null) {
      redirectWhitelist.stream()
          .filter(base -> base != null && !base.isBlank())
          .map(String::trim)
          .map(this::stripTrailingSlash)
          .forEach(allowed::add);
    }
    return allowed;
  }

  private String stripTrailingSlash(String value) {
    String result = value;
    while (result.endsWith("/")) {
      result = result.substring(0, result.length() - 1);
    }
    return result;
  }

  private String normalizePurpose(String purpose) {
    if (purpose == null || purpose.isBlank()) {
      return PURPOSE_LOGIN;
    }
    String normalized = purpose.trim().toUpperCase();
    if (!PURPOSE_LOGIN.equals(normalized) && !PURPOSE_BIND.equals(normalized)) {
      throw new BusinessException(ErrorCode.SYSTEM_400.getCode(), "不支持的 OAuth 授权用途");
    }
    return normalized;
  }

  private AuthProvider enabledProvider(String providerCode) {
    AuthProvider provider =
        providerCatalog
            .findByCode(providerCode)
            .orElseThrow(() -> new BusinessException(ErrorCode.OAUTH_PROVIDER_NOT_FOUND));
    if (!provider.isEnabled()) {
      throw new BusinessException(ErrorCode.OAUTH_PROVIDER_DISABLED);
    }
    return provider;
  }
}
