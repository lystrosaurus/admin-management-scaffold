import axios, { type AxiosRequestConfig, type AxiosResponse } from 'axios';
import { getToken, removeToken } from '@/utils/token';
import type { ApiResponse } from '@/types/api';

/** 统一响应体约定的成功码 */
const SUCCESS_CODE = 200;

/** 与登录态失效相关的业务错误码：AUTH_401 / AUTH_TOKEN_EXPIRED / AUTH_TOKEN_INVALID */
const SESSION_EXPIRED_CODES = new Set([1001, 1004, 1005]);

/**
 * 带业务错误码的异常
 *
 * <p>后端在 HTTP 200 下通过 {@code code != 200} 表达业务失败，调用方需要同时拿到 code 与 message。
 */
export class ApiError extends Error {
  /** 后端业务错误码 */
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

/**
 * 创建 axios 实例
 */
const client = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/** 清理本地会话并跳转登录页 */
const handleSessionExpired = () => {
  removeToken();
  if (!window.location.pathname.includes('/login')) {
    window.location.href = '/login';
  }
};

/**
 * 请求拦截器：添加 Token 到请求头
 */
client.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * 响应拦截器：处理响应数据和错误
 */
client.interceptors.response.use(
  (response: AxiosResponse<ApiResponse<unknown>>) => {
    const { data } = response;
    // 业务成功
    if (data.code === SUCCESS_CODE) {
      // 拦截器解包后返回业务数据（非 AxiosResponse），使用 any 绕过 axios 类型约束
      return data.data as unknown as AxiosResponse<never>;
    }
    // 业务错误：保留 code，登录态失效时清理会话
    if (SESSION_EXPIRED_CODES.has(data.code)) {
      handleSessionExpired();
    }
    return Promise.reject(new ApiError(data.code, data.message || '请求失败'));
  },
  (error) => {
    // HTTP 401 未授权：清除 Token 并跳转登录页
    if (error.response?.status === 401) {
      handleSessionExpired();
      return Promise.reject(new ApiError(1001, '登录已过期，请重新登录'));
    }
    // 其他错误：优先透出后端业务错误码
    const responseData = error.response?.data as ApiResponse<unknown> | undefined;
    const code = typeof responseData?.code === 'number' ? responseData.code : error.response?.status ?? 0;
    const message = responseData?.message || error.message || '网络错误';
    return Promise.reject(new ApiError(code, message));
  }
);

/**
 * GET 请求
 */
export const get = <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
  return client.get(url, config) as Promise<T>;
};

/**
 * POST 请求
 */
export const post = <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
  return client.post(url, data, config) as Promise<T>;
};

/**
 * PUT 请求
 */
export const put = <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
  return client.put(url, data, config) as Promise<T>;
};

/**
 * DELETE 请求
 */
export const del = <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
  return client.delete(url, config) as Promise<T>;
};

export default client;
