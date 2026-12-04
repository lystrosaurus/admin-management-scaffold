import type { Status } from './api';

/**
 * 角色信息（字段与后端 RoleResponse 一致）
 */
export interface Role {
  id: number;
  code: string;
  name: string;
  description?: string;
  status: Status;
  dataScopeType?: string;
}

/**
 * 创建角色请求（后端 RoleCreateRequest：无 status 字段）
 */
export interface CreateRoleRequest {
  code: string;
  name: string;
  description?: string;
  sortOrder?: number;
  dataScopeType?: string;
}

/**
 * 更新角色请求（后端 RoleUpdateRequest）
 */
export interface UpdateRoleRequest {
  name?: string;
  description?: string;
  sortOrder?: number;
  status?: Status;
  dataScopeType?: string;
}

/**
 * 权限信息（字段与后端 PermissionResponse 一致）
 */
export interface Permission {
  id: number;
  code: string;
  name: string;
  type: string;
  module?: string;
  resource?: string;
  action?: string;
}
