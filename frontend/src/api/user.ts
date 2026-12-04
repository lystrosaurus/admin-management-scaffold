import { get, post, put, del } from './client';
import type { PageResult } from '@/types/api';
import type {
  User,
  UserStatus,
  CreateUserRequest,
  UpdateUserRequest,
  UserQueryParams,
} from '@/types/user';

/** 后端 UserResponse / UserDetailResponse 返回结构 */
interface RawUserVO {
  id: number;
  username: string;
  nickname: string;
  phone?: string;
  email?: string;
  avatar?: string;
  status: string;
  lastLoginAt?: string;
  createdAt?: string;
}

/** 后端 UserVO → 前端 User（status 直接沿用后端枚举值） */
const mapUser = (raw: RawUserVO): User => ({
  id: raw.id,
  username: raw.username,
  nickname: raw.nickname,
  email: raw.email,
  phone: raw.phone,
  avatar: raw.avatar,
  status: raw.status as UserStatus,
  lastLoginAt: raw.lastLoginAt,
  createdAt: raw.createdAt,
});

/**
 * 获取用户列表（分页）
 */
export const listUsers = async (params?: UserQueryParams): Promise<PageResult<User>> => {
  const result = await get<PageResult<RawUserVO>>('/app/users', { params });
  return { ...result, items: result.items.map(mapUser) };
};

/**
 * 获取用户详情
 */
export const getUser = async (id: number): Promise<User> => {
  const raw = await get<RawUserVO>(`/app/users/${id}`);
  return mapUser(raw);
};

/**
 * 创建用户
 */
export const createUser = async (data: CreateUserRequest): Promise<User> => {
  const raw = await post<RawUserVO>('/app/users', data);
  return mapUser(raw);
};

/**
 * 更新用户
 */
export const updateUser = async (id: number, data: UpdateUserRequest): Promise<User> => {
  const raw = await put<RawUserVO>(`/app/users/${id}`, data);
  return mapUser(raw);
};

/**
 * 删除用户
 */
export const deleteUser = (id: number): Promise<void> => {
  return del<void>(`/app/users/${id}`);
};
