import { get, post, put, del } from './client';
import type { Status } from '@/types/api';
import type {
  OrgUnit,
  CreateOrgUnitRequest,
  UpdateOrgUnitRequest,
  OrgUnitType,
} from '@/types/orgUnit';

/** 根据后端 level 推断组织类型: 1=公司, 2=部门, 3+=团队 */
const inferType = (level?: number): OrgUnitType => {
  if (!level || level <= 1) return 'COMPANY';
  if (level === 2) return 'DEPARTMENT';
  return 'TEAM';
};

/** 后端 OrgUnitResponse / OrgUnitTreeResponse 返回结构 */
interface RawOrgUnitVO {
  id: number;
  code: string;
  name: string;
  parentId?: number;
  fullPath?: string;
  level?: number;
  managerEmployeeId?: number;
  sortOrder?: number;
  status: string;
  leaderName?: string;
  createdAt?: string;
  children?: RawOrgUnitVO[];
}

/** 后端响应 → 前端 OrgUnit（status 直接沿用后端枚举值） */
const mapOrgUnit = (raw: RawOrgUnitVO): OrgUnit => ({
  id: raw.id,
  parentId: raw.parentId,
  name: raw.name,
  code: raw.code,
  type: inferType(raw.level),
  leaderId: raw.managerEmployeeId,
  leaderName: raw.leaderName,
  sort: raw.sortOrder ?? 0,
  status: raw.status as Status,
  createdAt: raw.createdAt,
  children: raw.children?.map(mapOrgUnit),
});

/**
 * 获取组织单元列表（树形结构；后端 /app/org-units/tree 不接收过滤参数）
 */
export const listOrgUnits = (): Promise<OrgUnit[]> => {
  return get<RawOrgUnitVO[]>('/app/org-units/tree').then((items) => items.map(mapOrgUnit));
};

/**
 * 获取组织单元详情
 */
export const getOrgUnit = (id: number): Promise<OrgUnit> => {
  return get<RawOrgUnitVO>(`/app/org-units/${id}`).then(mapOrgUnit);
};

/**
 * 创建组织单元（后端 OrgUnitCreateRequest：无 type / status 字段）
 */
export const createOrgUnit = (data: CreateOrgUnitRequest): Promise<OrgUnit> => {
  return post<RawOrgUnitVO>('/app/org-units', {
    code: data.code,
    name: data.name,
    parentId: data.parentId,
    managerEmployeeId: data.leaderId,
    sortOrder: data.sort,
  }).then(mapOrgUnit);
};

/**
 * 更新组织单元
 */
export const updateOrgUnit = (id: number, data: UpdateOrgUnitRequest): Promise<OrgUnit> => {
  return put<RawOrgUnitVO>(`/app/org-units/${id}`, {
    name: data.name,
    parentId: data.parentId,
    managerEmployeeId: data.leaderId,
    sortOrder: data.sort,
    status: data.status,
  }).then(mapOrgUnit);
};

/**
 * 删除组织单元
 */
export const deleteOrgUnit = (id: number): Promise<void> => {
  return del<void>(`/app/org-units/${id}`);
};
