/**
 * 审计日志相关类型
 * 字段命名与后端 LoginLogResponse / OperationLogResponse 一致
 */

/**
 * 登录日志
 */
export interface LoginLog {
  id: number;
  username?: string;
  ip: string;
  success: boolean;
  /** 登录时间 */
  loginAt: string;
  /** User-Agent */
  userAgent: string;
}

/**
 * 操作日志
 */
export interface OperationLog {
  id: number;
  username?: string;
  /** 业务模块 */
  module: string;
  /** 动作 */
  action: string;
  /** 业务 ID */
  bizId?: number;
  /** 操作时间 */
  opAt: string;
  ip: string;
}

/**
 * 登录日志查询参数（后端 LoginLogController：username / ipAddress / status / start / end）
 */
export interface LoginLogQueryParams {
  page?: number;
  size?: number;
  username?: string;
  ipAddress?: string;
  status?: string;
  /** 起始时间，格式 yyyy-MM-ddTHH:mm:ss（后端 LocalDateTime） */
  start?: string;
  /** 结束时间，格式 yyyy-MM-ddTHH:mm:ss（后端 LocalDateTime） */
  end?: string;
}

/**
 * 操作日志查询参数（后端 OperationLogController：username / module / action / start / end）
 */
export interface OperationLogQueryParams {
  page?: number;
  size?: number;
  username?: string;
  module?: string;
  action?: string;
  /** 起始时间，格式 yyyy-MM-ddTHH:mm:ss（后端 LocalDateTime） */
  start?: string;
  /** 结束时间，格式 yyyy-MM-ddTHH:mm:ss（后端 LocalDateTime） */
  end?: string;
}
