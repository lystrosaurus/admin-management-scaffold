import type { Status } from './api';

/**
 * 数据字典信息（字段与后端 DictResponse 一致）
 */
export interface DictVO {
  id: number;
  dictType: string;
  dictLabel: string;
  dictValue: string;
  sortOrder: number;
  status: Status;
  remark?: string;
}

/**
 * 创建数据字典请求（后端 DictCreateRequest）
 */
export interface DictCreateDTO {
  dictType: string;
  dictLabel: string;
  dictValue: string;
  sortOrder?: number;
  status?: Status;
  remark?: string;
}

/**
 * 更新数据字典请求（后端 DictUpdateRequest）
 */
export interface DictUpdateDTO {
  dictType?: string;
  dictLabel?: string;
  dictValue?: string;
  sortOrder?: number;
  status?: Status;
  remark?: string;
}

/**
 * 数据字典查询参数（后端只支持 dictType 过滤 + 分页）
 */
export interface DictQuery {
  page?: number;
  size?: number;
  dictType?: string;
}
