-- LOCAL-ONLY：本脚本仅在 local profile 下加载
-- （application-local.yml 的 spring.flyway.locations 显式包含 classpath:db/seed/local）。
-- 生产 / 测试环境不会执行本脚本；禁止把真实凭据写入本文件。
--
-- 本地开发账号：admin / Admin@12345
-- V20 已禁用 V3 遗留的默认口令账号，这里为本地开发恢复一个已知口令的管理员账号。

UPDATE sys_user
SET password_hash = '$2a$10$pd9.Rt5FH7BdbaYpoHhSnueGcHJ9ppEno/vTl06YUcA3tyL0iBMVS',
    status        = 'ENABLED',
    updated_at    = NOW(),
    updated_by    = 'local-seed'
WHERE deleted = 0
  AND username = 'admin';
