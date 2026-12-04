/**
 * 用户状态（后端 UserUpdateRequest 允许 ENABLED / DISABLED / LOCKED）
 */
export type UserStatus = 'ENABLED' | 'DISABLED' | 'LOCKED';

/**
 * 用户信息（字段与后端 UserResponse 一致）
 */
export interface User {
  id: number;
  username: string;
  nickname: string;
  email?: string;
  phone?: string;
  avatar?: string;
  status: UserStatus;
  lastLoginAt?: string;
  createdAt?: string;
  createdBy?: number;
  updatedAt?: string;
  updatedBy?: number;
}

/**
 * 创建用户请求（后端 UserCreateRequest 只接收下列字段）
 */
export interface CreateUserRequest {
  username: string;
  password: string;
  nickname: string;
  email?: string;
  phone?: string;
}

/**
 * 更新用户请求（后端 UserUpdateRequest 只接收下列字段）
 */
export interface UpdateUserRequest {
  nickname?: string;
  email?: string;
  phone?: string;
  status?: UserStatus;
}

/**
 * 用户查询参数（与后端 UserController.findPage 签名一致）
 */
export interface UserQueryParams {
  page?: number;
  size?: number;
  username?: string;
  status?: UserStatus;
  /** 关键词，模糊匹配用户名 / 昵称 */
  keyword?: string;
}
