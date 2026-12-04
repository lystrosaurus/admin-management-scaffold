package io.github.lystrosaurus.admin.shared.kernel.exception;

/** 错误码枚举 - 使用 CATEGORY_NUMBER 格式 */
public enum ErrorCode {
  // 系统通用错误码 (SYSTEM_xxx)
  SYSTEM_SUCCESS(200, "操作成功"),
  SYSTEM_400(400, "请求参数错误"),
  SYSTEM_401(401, "未授权"),
  SYSTEM_403(403, "禁止访问"),
  SYSTEM_404(404, "资源不存在"),
  SYSTEM_409(409, "资源冲突"),
  SYSTEM_413(413, "请求体过大"),
  SYSTEM_429(429, "请求过于频繁"),
  SYSTEM_500(500, "服务器内部错误"),

  // 认证相关错误码 (AUTH_xxx)
  AUTH_401(1001, "认证失败"),
  AUTH_403(1003, "权限不足"),
  AUTH_TOKEN_EXPIRED(1004, "Token 已过期"),
  AUTH_TOKEN_INVALID(1005, "Token 无效"),

  // 用户相关错误码 (USER_xxx)
  USER_NOT_FOUND(2001, "用户不存在"),
  USER_ALREADY_EXISTS(2002, "用户已存在"),
  USER_INVALID_PASSWORD(2003, "密码错误"),
  USER_ACCOUNT_DISABLED(2004, "账户已禁用"),
  USER_DISABLED(2005, "用户已禁用"),
  USER_LOCKED(2006, "用户已锁定"),
  PASSWORD_MISMATCH(2007, "密码不匹配"),

  // 角色相关错误码 (ROLE_xxx)
  ROLE_NOT_FOUND(3001, "角色不存在"),
  ROLE_ALREADY_EXISTS(3002, "角色已存在"),

  // 权限相关错误码 (PERMISSION_xxx)
  PERMISSION_DENIED(4001, "权限不足"),
  PERMISSION_NOT_FOUND(4002, "权限不存在"),

  // 菜单相关错误码 (MENU_xxx)
  MENU_NOT_FOUND(5001, "菜单不存在"),
  MENU_ALREADY_EXISTS(5002, "菜单已存在"),

  // 用户-员工绑定相关错误码
  USER_EMPLOYEE_ALREADY_BOUND(2008, "该员工已绑定其他用户"),

  // 数据相关错误码 (DATA_xxx)
  DATA_INTEGRITY_VIOLATION(6001, "数据完整性违反"),
  DATA_DUPLICATE_KEY(6002, "数据重复"),

  // 员工相关错误码 (EMPLOYEE_xxx)
  EMPLOYEE_NOT_FOUND(7001, "员工不存在"),
  EMPLOYEE_ALREADY_EXISTS(7002, "员工已存在"),

  // 组织单元相关错误码 (ORG_UNIT_xxx)
  ORG_UNIT_NOT_FOUND(8001, "组织单元不存在"),
  ORG_UNIT_ALREADY_EXISTS(8002, "组织单元已存在"),
  ORG_UNIT_HAS_CHILDREN(8003, "组织单元存在子节点，无法删除"),

  // 外部身份源相关错误码 (SOURCE_xxx)
  SOURCE_NOT_FOUND(9001, "外部身份源不存在"),
  SOURCE_ALREADY_EXISTS(9002, "外部身份源已存在"),

  // 外部主体相关错误码 (PRINCIPAL_xxx)
  PRINCIPAL_NOT_FOUND(9101, "外部主体不存在"),
  PRINCIPAL_ALREADY_EXISTS(9102, "外部主体已存在"),

  // 身份匹配候选相关错误码 (CANDIDATE_xxx)
  CANDIDATE_NOT_FOUND(9201, "候选记录不存在"),
  CANDIDATE_ALREADY_HANDLED(9202, "候选记录已处理"),

  // 认证源相关错误码 (AUTH_PROVIDER_xxx)
  AUTH_PROVIDER_NOT_FOUND(9301, "认证源不存在"),
  AUTH_PROVIDER_ALREADY_EXISTS(9302, "认证源编码已存在"),

  // 三方账号相关错误码 (EXTERNAL_ACCOUNT_xxx)
  EXTERNAL_ACCOUNT_NOT_FOUND(9401, "三方账号不存在"),
  EXTERNAL_ACCOUNT_ALREADY_BOUND(9402, "三方账号已绑定"),

  // OAuth 相关错误码 (OAUTH_xxx)
  OAUTH_STATE_INVALID(9501, "OAuth state 无效"),
  OAUTH_STATE_EXPIRED(9502, "OAuth state 已过期"),
  OAUTH_CODE_EXCHANGE_FAILED(9503, "授权码换取 access_token 失败"),
  OAUTH_USERINFO_FAILED(9504, "获取三方用户信息失败"),
  OAUTH_PROVIDER_NOT_FOUND(9505, "OAuth 提供方不存在"),
  OAUTH_PROVIDER_DISABLED(9506, "OAuth 提供方已禁用"),
  OAUTH_PROVIDER_NOT_SUPPORTED(9520, "OAuth 提供方暂未支持"),
  OAUTH_REDIRECT_URI_INVALID(9507, "redirect_uri 不合法"),
  OAUTH_NONCE_INVALID(9510, "OAuth nonce 无效"),

  // 绑定相关错误码 (BIND_xxx)
  BIND_ACCOUNT_ALREADY_EXISTS(9508, "该三方账号已被其他用户绑定"),

  // 解绑相关错误码 (UNBIND_xxx)
  UNBIND_LAST_LOGIN_METHOD(9509, "无法解绑：这是您唯一的登录方式"),

  // 文件相关错误码 (FILE_xxx)
  FILE_NOT_FOUND(11001, "文件不存在"),
  FILE_UPLOAD_FAILED(11002, "文件上传失败"),
  FILE_NOT_READABLE(11003, "文件不可读"),
  FILE_TYPE_NOT_SUPPORTED(11004, "文件类型不支持");

  private final int code;
  private final String message;

  ErrorCode(int code, String message) {
    this.code = code;
    this.message = message;
  }

  public int getCode() {
    return code;
  }

  public String getMessage() {
    return message;
  }
}
