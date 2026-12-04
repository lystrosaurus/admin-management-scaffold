import { get, post, put, del } from './client';
import type { PageResult, EmploymentStatus } from '@/types/api';
import type {
  Employee,
  CreateEmployeeRequest,
  UpdateEmployeeRequest,
  EmployeeQueryParams,
} from '@/types/employee';

/** 后端 EmployeeResponse / EmployeeDetailResponse 返回结构 */
interface RawEmployeeVO {
  id: number;
  employeeNo: string;
  name: string;
  preferredName?: string;
  mobile?: string;
  email?: string;
  jobTitle?: string;
  employmentStatus?: string;
  primaryOrgId?: number;
  orgUnitName?: string;
  entryDate?: string;
  leaveDate?: string;
  createdAt?: string;
  userId?: number;
  username?: string;
}

/**
 * 后端 EmployeeVO → 前端 Employee
 * 字段别名: mobile→phone, jobTitle→position, employmentStatus→status, primaryOrgId→orgUnitId
 */
const mapEmployee = (raw: RawEmployeeVO): Employee => ({
  id: raw.id,
  userId: raw.userId,
  username: raw.username,
  name: raw.name,
  employeeNo: raw.employeeNo,
  orgUnitId: raw.primaryOrgId,
  orgUnitName: raw.orgUnitName,
  position: raw.jobTitle,
  email: raw.email,
  phone: raw.mobile,
  status: raw.employmentStatus as EmploymentStatus,
  createdAt: raw.createdAt,
});

/**
 * 获取员工列表（分页）
 */
export const listEmployees = async (params?: EmployeeQueryParams): Promise<PageResult<Employee>> => {
  const result = await get<PageResult<RawEmployeeVO>>('/app/employees', { params });
  return { ...result, items: result.items.map(mapEmployee) };
};

/**
 * 获取员工详情
 */
export const getEmployee = async (id: number): Promise<Employee> => {
  const raw = await get<RawEmployeeVO>(`/app/employees/${id}`);
  return mapEmployee(raw);
};

/**
 * 创建员工（后端 EmployeeCreateRequest 不接收 employmentStatus）
 */
export const createEmployee = async (data: CreateEmployeeRequest): Promise<Employee> => {
  const raw = await post<RawEmployeeVO>('/app/employees', {
    userId: data.userId,
    name: data.name,
    employeeNo: data.employeeNo,
    primaryOrgId: data.orgUnitId,
    jobTitle: data.position,
    email: data.email,
    mobile: data.phone,
  });
  return mapEmployee(raw);
};

/**
 * 更新员工（后端 EmployeeUpdateRequest：工号不可修改）
 */
export const updateEmployee = async (id: number, data: UpdateEmployeeRequest): Promise<Employee> => {
  const raw = await put<RawEmployeeVO>(`/app/employees/${id}`, {
    name: data.name,
    primaryOrgId: data.orgUnitId,
    jobTitle: data.position,
    email: data.email,
    mobile: data.phone,
    employmentStatus: data.status,
  });
  return mapEmployee(raw);
};

/**
 * 删除员工
 */
export const deleteEmployee = (id: number): Promise<void> => {
  return del<void>(`/app/employees/${id}`);
};
