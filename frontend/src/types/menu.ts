import type { Status } from './api';

/**
 * 菜单类型
 */
export type MenuType = 'DIRECTORY' | 'MENU' | 'BUTTON';

/**
 * 菜单信息（字段与后端 MenuResponse 一致）
 */
export interface Menu {
  id: number;
  parentId?: number;
  name: string;
  type: MenuType;
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort: number;
  status: Status;
  children?: Menu[];
}

/**
 * 创建菜单请求（后端 MenuCreateRequest：无 status 字段）
 */
export interface CreateMenuRequest {
  parentId?: number;
  name: string;
  type: MenuType;
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort?: number;
}

/**
 * 更新菜单请求（后端 MenuUpdateRequest：无 parentId 字段）
 */
export interface UpdateMenuRequest {
  name?: string;
  type?: MenuType;
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort?: number;
  status?: Status;
}

/**
 * 菜单过滤条件（后端 /app/menus/tree 不接收参数，由前端本地过滤）
 */
export interface MenuQueryParams {
  name?: string;
  type?: MenuType;
  status?: Status;
}
