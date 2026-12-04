import type { Status } from './api';

/**
 * 配置项信息（字段与后端 ConfigItemResponse 一致）
 */
export interface ConfigItemVO {
  id: number;
  configKey: string;
  configValue: string;
  configType: string;
  description?: string;
  status: Status;
}

/**
 * 创建配置项请求（后端 ConfigItemCreateRequest）
 */
export interface ConfigItemCreateDTO {
  configKey: string;
  configValue?: string;
  configType?: string;
  description?: string;
  status?: Status;
}

/**
 * 更新配置项请求（后端 ConfigItemUpdateRequest）
 */
export interface ConfigItemUpdateDTO {
  configKey?: string;
  configValue?: string;
  configType?: string;
  description?: string;
  status?: Status;
}

/**
 * 配置项查询参数（后端只支持 configKey 过滤 + 分页）
 */
export interface ConfigItemQuery {
  page?: number;
  size?: number;
  configKey?: string;
}
