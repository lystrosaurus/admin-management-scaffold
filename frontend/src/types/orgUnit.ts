import type { Status } from './api';

/**
 * 组织单元类型（后端不存储 type，由 level 推断，仅用于展示）
 */
export type OrgUnitType = 'COMPANY' | 'DEPARTMENT' | 'TEAM';

/**
 * 组织单元信息（字段与后端 OrgUnitResponse 一致）
 */
export interface OrgUnit {
  id: number;
  parentId?: number;
  name: string;
  code: string;
  type: OrgUnitType;
  leaderId?: number;
  leaderName?: string;
  sort: number;
  status: Status;
  children?: OrgUnit[];
  createdAt?: string;
}

/**
 * 创建组织单元请求（后端 OrgUnitCreateRequest：无 type / status 字段）
 */
export interface CreateOrgUnitRequest {
  parentId?: number;
  name: string;
  code: string;
  leaderId?: number;
  sort?: number;
}

/**
 * 更新组织单元请求（后端 OrgUnitUpdateRequest）
 */
export interface UpdateOrgUnitRequest {
  parentId?: number;
  name?: string;
  leaderId?: number;
  sort?: number;
  status?: Status;
}

/**
 * 组织单元过滤条件（后端 /app/org-units/tree 不接收参数，由前端本地过滤）
 */
export interface OrgUnitQueryParams {
  name?: string;
  code?: string;
  type?: OrgUnitType;
  status?: Status;
}
