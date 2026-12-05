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
 * 安全资料（对应后端 SecurityProfileVO）
 */
export interface SecurityProfileVO {
  hasPassword: boolean;
}
