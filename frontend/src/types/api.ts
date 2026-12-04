/**
 * 通用 API 响应类型
 */
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

/**
 * 分页查询参数
 */
export interface PageParams {
  page?: number;
  size?: number;
  [key: string]: unknown;
}

/**
 * 分页结果
 */
export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

/**
 * 通用 ID 参数
 */
export interface IdParam {
  id: number;
}

/**
 * 通用状态枚举（与后端 ENABLED/DISABLED 保持一致）
 */
export type Status = 'ENABLED' | 'DISABLED';

/**
 * 员工在职状态（后端 EmployeeUpdateRequest 取值）
 */
export type EmploymentStatus = 'ACTIVE' | 'RESIGNED' | 'SUSPENDED';

/**
 * 通用排序参数
 */
export interface SortParams {
  field?: string;
  order?: 'ascend' | 'descend';
}
