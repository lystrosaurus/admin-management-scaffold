/**
 * 登录请求参数
 */
export interface LoginRequest {
  username: string;
  password: string;
}

/**
 * 用户基本信息（后端 UserVO）
 */
export interface UserVO {
  id: number;
  username: string;
  nickname: string;
  phone?: string;
  email?: string;
  status: string;
  lastLoginAt?: string;
  createdAt: string;
}

/**
 * 登录响应
 */
export interface LoginResponse {
  accessToken: string;
  user: UserVO;
}

/**
 * 菜单视图对象（后端 MenuResponse：type/visible/status 均为 Byte，按数字接收）
 */
export interface MenuVO {
  id: number;
  parentId?: number;
  name: string;
  path?: string;
  component?: string;
  icon?: string;
  sortOrder?: number;
  type: number;
  permissionCode?: string;
  visible?: number;
  status: number;
  children?: MenuVO[];
}

/**
 * 用户资料（后端 ProfileVO）
 * 包含用户信息、角色、权限、菜单等
 */
export interface ProfileVO {
  user: UserVO;
  roles: string[];
  permissions: string[];
  menus: MenuVO[];
}

/**
 * OAuth 授权 URL 响应
 */
export interface OAuthAuthorizeUrl {
  url: string;
  state: string;
}

/**
 * OAuth 绑定请求
 */
export interface OAuthBindRequest {
  code: string;
  state: string;
}

/**
 * OAuth 回调结果
 *
 * <p>accessToken 非空表示已绑定并登录成功；needBind=true 表示三方账号尚未绑定系统账号；
 * 两者皆空表示绑定流程完成。
 */
export interface OAuthLoginResult {
  accessToken: string | null;
  needBind: boolean;
  externalUserIdentity: string | null;
}

/**
 * OAuth 账户信息（对应后端 ExternalAccountVO）
 */
export interface OAuthAccount {
  id: number;
  providerId: number;
  providerCode: string;
  providerUserId: string;
  userId: number;
  employeeId?: number;
  nickname?: string;
  avatarUrl?: string;
  bindStatus: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt?: string;
}

/**
 * 安全资料（对应后端 SecurityProfileVO）
 */
export interface SecurityProfileVO {
  hasPassword: boolean;
  boundAccounts: OAuthAccount[];
}
