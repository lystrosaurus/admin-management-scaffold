import { get, post, put, del } from './client';
import type { Status } from '@/types/api';
import type { Role, CreateRoleRequest, UpdateRoleRequest } from '@/types/role';

/** 后端 RoleResponse / RoleDetailResponse 返回结构 */
interface RawRoleVO {
  id: number;
  code: string;
  name: string;
  description?: string;
  status: string;
  dataScopeType?: string;
}

/** 后端响应 → 前端 Role（status 直接沿用后端枚举值） */
const mapRole = (raw: RawRoleVO): Role => ({
  id: raw.id,
  code: raw.code,
  name: raw.name,
  description: raw.description,
  status: raw.status as Status,
  dataScopeType: raw.dataScopeType,
});

/**
 * 获取角色列表（后端返回全量数组，不支持过滤参数）
 */
export const listRoles = (): Promise<Role[]> => {
  return get<RawRoleVO[]>('/app/roles').then((items) => items.map(mapRole));
};

/**
 * 获取角色详情
 */
export const getRole = (id: number): Promise<Role> => {
  return get<RawRoleVO>(`/app/roles/${id}`).then(mapRole);
};

/**
 * 创建角色（后端 RoleCreateRequest 不接收 status）
 */
export const createRole = (data: CreateRoleRequest): Promise<Role> => {
  return post<RawRoleVO>('/app/roles', {
    code: data.code,
    name: data.name,
    description: data.description,
    sortOrder: data.sortOrder,
    dataScopeType: data.dataScopeType,
  }).then(mapRole);
};

/**
 * 更新角色
 */
export const updateRole = (id: number, data: UpdateRoleRequest): Promise<Role> => {
  return put<RawRoleVO>(`/app/roles/${id}`, {
    name: data.name,
    description: data.description,
    sortOrder: data.sortOrder,
    status: data.status,
    dataScopeType: data.dataScopeType,
  }).then(mapRole);
};

/**
 * 删除角色
 */
export const deleteRole = (id: number): Promise<void> => {
  return del<void>(`/app/roles/${id}`);
};

/**
 * 分配权限给角色（后端接收 List<Long>，调用方需过滤树形分组节点）
 */
export const assignPermissions = (roleId: number, permissionIds: number[]): Promise<void> => {
  return post<void>(`/app/roles/${roleId}/permissions`, permissionIds);
};
