import type { EmploymentStatus } from './api';

/**
 * 员工信息（后端 EmployeeResponse → 前端字段别名映射见 api/employee.ts）
 */
export interface Employee {
  id: number;
  userId?: number;
  username?: string;
  name: string;
  employeeNo: string;
  /** 主组织 ID（后端 primaryOrgId） */
  orgUnitId?: number;
  orgUnitName?: string;
  /** 职位（后端 jobTitle） */
  position?: string;
  email?: string;
  /** 手机号（后端 mobile） */
  phone?: string;
  /** 在职状态（后端 employmentStatus） */
  status: EmploymentStatus;
  createdAt?: string;
}

/**
 * 创建员工请求（后端 EmployeeCreateRequest：无 employmentStatus 字段）
 */
export interface CreateEmployeeRequest {
  userId?: number;
  name: string;
  employeeNo: string;
  orgUnitId?: number;
  position?: string;
  email?: string;
  phone?: string;
}

/**
 * 更新员工请求（后端 EmployeeUpdateRequest：工号不可修改）
 */
export interface UpdateEmployeeRequest {
  name?: string;
  orgUnitId?: number;
  position?: string;
  email?: string;
  phone?: string;
  status?: EmploymentStatus;
}

/**
 * 员工查询参数（与后端 EmployeeController.findPage 签名一致）
 */
export interface EmployeeQueryParams {
  page?: number;
  size?: number;
  /** 关键词，模糊匹配姓名 / 工号 / 手机号 */
  keyword?: string;
  /** 在职状态：ACTIVE / RESIGNED / SUSPENDED */
  employmentStatus?: EmploymentStatus;
  /** 主组织 ID */
  orgId?: number;
}
