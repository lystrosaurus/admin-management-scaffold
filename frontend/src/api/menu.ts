import { get, post, put, del } from './client';
import type { Status } from '@/types/api';
import type { Menu, CreateMenuRequest, UpdateMenuRequest } from '@/types/menu';

/** 后端菜单类型: 1=目录, 2=菜单, 3=按钮 */
const typeMap: Record<number, 'DIRECTORY' | 'MENU' | 'BUTTON'> = {
  1: 'DIRECTORY',
  2: 'MENU',
  3: 'BUTTON',
};

/** 前端菜单类型 → 后端数字 */
const reverseTypeMap: Record<string, number> = {
  DIRECTORY: 1,
  MENU: 2,
  BUTTON: 3,
};

/** 后端 MenuResponse 返回结构 */
interface RawMenuVO {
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
  children?: RawMenuVO[];
}

/** 后端响应 → 前端 Menu */
const mapMenu = (raw: RawMenuVO): Menu => ({
  id: raw.id,
  parentId: raw.parentId,
  name: raw.name,
  path: raw.path,
  component: raw.component,
  icon: raw.icon,
  sort: raw.sortOrder ?? 0,
  type: typeMap[raw.type] ?? 'DIRECTORY',
  permission: raw.permissionCode,
  status: raw.status === 1 ? ('ENABLED' as Status) : ('DISABLED' as Status),
  children: raw.children?.map(mapMenu),
});

/**
 * 获取菜单列表（树形结构；后端 /app/menus/tree 不接收过滤参数）
 */
export const listMenus = (): Promise<Menu[]> => {
  return get<RawMenuVO[]>('/app/menus/tree').then((items) => items.map(mapMenu));
};

/**
 * 创建菜单（后端 MenuCreateRequest：无 status 字段）
 */
export const createMenu = (data: CreateMenuRequest): Promise<Menu> => {
  return post<RawMenuVO>('/app/menus', {
    parentId: data.parentId,
    name: data.name,
    path: data.path,
    component: data.component,
    icon: data.icon,
    sortOrder: data.sort,
    type: reverseTypeMap[data.type] ?? 1,
    permissionCode: data.permission,
  }).then(mapMenu);
};

/**
 * 更新菜单（后端 MenuUpdateRequest：无 parentId 字段）
 */
export const updateMenu = (id: number, data: UpdateMenuRequest): Promise<Menu> => {
  return put<RawMenuVO>(`/app/menus/${id}`, {
    name: data.name,
    path: data.path,
    component: data.component,
    icon: data.icon,
    sortOrder: data.sort,
    type: data.type === undefined ? undefined : reverseTypeMap[data.type] ?? 1,
    permissionCode: data.permission,
    status: data.status === undefined ? undefined : data.status === 'ENABLED' ? 1 : 0,
  }).then(mapMenu);
};

/**
 * 删除菜单
 */
export const deleteMenu = (id: number): Promise<void> => {
  return del<void>(`/app/menus/${id}`);
};
