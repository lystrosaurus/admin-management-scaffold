import { post, get, put } from './client';
import type { LoginRequest, LoginResponse, ProfileVO } from '@/types/auth';

/**
 * 用户登录
 */
export const login = (data: LoginRequest): Promise<LoginResponse> => {
  return post<LoginResponse>('/public/auth/login', data);
};

/**
 * 用户登出
 */
export const logout = (): Promise<void> => {
  return post<void>('/public/auth/logout');
};

/**
 * 获取当前用户资料
 */
export const getProfile = (): Promise<ProfileVO> => {
  return get<ProfileVO>('/app/profile');
};

/**
 * 修改密码
 */
export const changePassword = (data: {
  oldPassword: string;
  newPassword: string;
}): Promise<void> => {
  return put<void>('/app/profile/password', data);
};
