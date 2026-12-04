-- P2-1：审计日志表按 append-only 处理。
-- 两张日志表只追加、不更新、不做逻辑删除，因此显式豁免 AGENTS.md「每张业务表默认包含
-- created_by / updated_at / updated_by / deleted」的约定。该豁免同时登记在 AGENTS.md 数据库规范一节，
-- PO 类（LoginLogPO / OperationLogPO）也不继承审计列基类。
-- 已发布的 V7 脚本不可修改，故通过表注释把豁免落在库结构上。
ALTER TABLE `sys_login_log`
    COMMENT = '登录日志（append-only：豁免 updated_at/updated_by/deleted）';
ALTER TABLE `sys_operation_log`
    COMMENT = '操作日志（append-only：豁免 updated_at/updated_by/deleted）';

-- P2-2：统一排序规则为 utf8mb4_0900_ai_ci。
-- V1 / V2 建表时误用 utf8mb4_unicode_ci，与 V4 之后的表不一致，联表比较可能出现隐式转换。
-- 这些表没有被外键引用，可安全 CONVERT。
ALTER TABLE `sys_user` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
ALTER TABLE `sys_role` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
ALTER TABLE `sys_user_role` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
ALTER TABLE `sys_permission` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
ALTER TABLE `sys_role_permission` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
ALTER TABLE `sys_menu` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
ALTER TABLE `sys_role_menu` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- P2-3：auth_provider 主键去掉 AUTO_INCREMENT，与「主键 BIGINT 非自增、由应用生成」的约定一致
-- （MyBatis-Plus 使用 assign_id / 雪花 ID）。deleted 统一为 TINYINT。
-- MySQL 不允许 MODIFY 被外键引用的列，需先摘除外键、改完再挂回（列类型保持 BIGINT，约束语义不变）。
ALTER TABLE `auth_external_account` DROP FOREIGN KEY `fk_account_provider`;
ALTER TABLE `auth_provider`
    MODIFY COLUMN `id` BIGINT NOT NULL COMMENT '主键ID';
ALTER TABLE `auth_provider`
    MODIFY COLUMN `deleted` TINYINT DEFAULT 0 COMMENT '逻辑删除标志：0-未删除，1-已删除';
ALTER TABLE `auth_external_account`
    ADD CONSTRAINT `fk_account_provider` FOREIGN KEY (`provider_id`) REFERENCES `auth_provider` (`id`);
