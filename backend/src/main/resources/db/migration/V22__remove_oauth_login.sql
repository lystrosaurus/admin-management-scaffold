-- V22: 下线 OAuth 三方登录与外部账号绑定，清理失效授权并删除专属表。
-- 保留 sys_login_log.provider_code 历史审计字段以及 ext_* 外部人员/组织集成表。

DELETE rp FROM sys_role_permission rp
JOIN sys_permission p ON p.id = rp.permission_id
WHERE p.code IN (
  'auth:external-account:view',
  'auth:external-account:bind',
  'auth:external-account:unbind'
);

DELETE rm FROM sys_role_menu rm
JOIN sys_menu m ON m.id = rm.menu_id
WHERE m.permission_code IN (
  'auth:external-account:view',
  'auth:external-account:bind',
  'auth:external-account:unbind'
);

DELETE FROM sys_menu
WHERE permission_code IN (
  'auth:external-account:view',
  'auth:external-account:bind',
  'auth:external-account:unbind'
);

DELETE FROM sys_permission
WHERE code IN (
  'auth:external-account:view',
  'auth:external-account:bind',
  'auth:external-account:unbind'
);

DROP TABLE IF EXISTS auth_external_account;
DROP TABLE IF EXISTS auth_provider;
