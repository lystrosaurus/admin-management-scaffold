import { get, post, del } from './client';
import type {
  OAuthAuthorizeUrl,
  OAuthBindRequest,
  OAuthAccount,
  OAuthLoginResult,
  SecurityProfileVO,
} from '@/types/auth';

/** OAuth 用途：登录 / 账号绑定 */
export type OAuthPurpose = 'login' | 'bind';

/** 记录本次 OAuth 跳转的用途，回调页据此决定落地页 */
const OAUTH_PURPOSE_KEY = 'oauth_purpose';

/**
 * 获取 OAuth 授权 URL
 *
 * <p>传入前端实际访问源，后端据此拼接回调地址 /oauth/callback/{provider}；
 * purpose=bind 时后端要求已登录，并将三方账号绑定到当前用户。
 *
 * @param provider 认证源编码（LARK / WECOM / WECHAT）
 * @param purpose 用途，默认 login
 */
export const getAuthorizeUrl = (
  provider: string,
  purpose: OAuthPurpose = 'login'
): Promise<OAuthAuthorizeUrl> => {
  sessionStorage.setItem(OAUTH_PURPOSE_KEY, purpose);
  return get<OAuthAuthorizeUrl>(`/public/oauth/${provider}/authorize`, {
    params: { redirectBase: window.location.origin, purpose },
  });
};

/** 读取并清除本次 OAuth 跳转的用途（默认 login） */
export const consumeOAuthPurpose = (): OAuthPurpose => {
  const value = sessionStorage.getItem(OAUTH_PURPOSE_KEY);
  sessionStorage.removeItem(OAUTH_PURPOSE_KEY);
  return value === 'bind' ? 'bind' : 'login';
};

/**
 * 处理 OAuth 回调（登录或绑定）
 *
 * <p>后端按 state 中记录的 purpose 决定：已绑定直接登录返回 accessToken，
 * 未绑定返回 needBind=true，绑定流程完成后两者均为空。
 */
export const handleOAuthCallback = (
  provider: string,
  data: OAuthBindRequest
): Promise<OAuthLoginResult> => {
  return get<OAuthLoginResult>(`/public/oauth/${provider}/callback`, { params: data });
};

/**
 * 绑定 OAuth 账户（兼容旧接口；新流程统一走公开回调）
 */
export const bindAccount = (provider: string, data: OAuthBindRequest): Promise<void> => {
  return post<void>(`/app/auth/oauth/${provider}/bind`, data);
};

/**
 * 解绑 OAuth 账户
 * 后端使用 Query Param: DELETE /app/auth/oauth/{provider}/unbind?accountId=xxx
 */
export const unbindAccount = (provider: string, accountId: number): Promise<void> => {
  return del<void>(`/app/auth/oauth/${provider}/unbind`, { params: { accountId } });
};

/**
 * 获取已绑定的 OAuth 账户列表
 * 后端返回 SecurityProfileVO，提取 boundAccounts 数组
 */
export const listBoundAccounts = async (): Promise<OAuthAccount[]> => {
  const profile = await get<SecurityProfileVO>('/app/profile/security');
  return profile.boundAccounts ?? [];
};
