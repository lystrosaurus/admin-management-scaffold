-- V20: 种子凭据与占位密钥加固（增量修正，不改动已发布脚本）
-- 背景：V3/V15 属早期迁移，其中包含默认口令账号与明文占位密钥，且 Flyway 会在所有环境执行。
-- 本脚本只做“有则修正、无则不动”的收敛，避免覆盖用户已修改过的真实配置。

-- 1. 登录日志允许记录“用户名不存在”的失败登录：user_id 置空，避免伪造用户归属。
ALTER TABLE sys_login_log
    MODIFY COLUMN user_id BIGINT NULL COMMENT '用户ID（用户名不存在或未知时为空）';

-- 2. 移除 V3 种子的默认口令：仅当口令仍是种子哈希时禁用账号（密码已被修改的账号不受影响）。
UPDATE sys_user
SET status     = 'DISABLED',
    updated_at = NOW(),
    updated_by = 'system'
WHERE deleted = 0
  AND username IN ('admin', 'testuser')
  AND password_hash = '$2a$10$P6lqkvsCYZINKMUv0gjW7ON8IJB8UM71Rk4i9oAQxaHjSoXZ5TCLm';

-- 3. OAuth 认证源：清空明文占位凭据并默认禁用；启用前须由管理员在后台填入真实应用信息。
--    注意：client_secret_encrypted 列当前仍以明文存储（未接入加密组件），属已知限制。
UPDATE auth_provider
SET client_id              = NULL,
    client_secret_encrypted = NULL,
    redirect_uri           = NULL,
    enabled                = 0,
    updated_at             = NOW(),
    updated_by             = 'system'
WHERE deleted = 0
  AND (client_id LIKE 'YOUR\_%' OR client_secret_encrypted LIKE 'YOUR\_%');
