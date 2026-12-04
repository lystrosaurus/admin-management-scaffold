# 前后端代码审查报告（2026-11-13）

- 审查对象：`c:\project\admin-management-scaffold`
- 审查范围：`backend/`、`frontend/`（Ant Design 版）、`web-reui/`（Radix 版）、`web-astryx/`（Astryx 版）
- 审查方式：只读静态审查（源码逐文件阅读 + 跨端契约比对 + 文件哈希比对 + 关键字检索）；**未修改任何代码，未启动/停止任何服务，未执行构建或测试**
- 与既有文档的关系：`docs/code-review-m8.md`、`docs/code-optimization-followup.md` 中已修复项未重复列入；本报告只列当前代码仍然存在的问题

> **后续状态**：本报告记录的是 2026-11-13 审查时的代码状态。2026-12-01 已按用户确认的口径完成逐项修复，
> 修复内容、验证方式、保留项与 9 项设计意图的选择理由见 **第九节「逐项修复状态」**。

---

## 一、总体结论

**后端**：分层骨架扎实（Controller 不依赖 DAO/Mapper/PO，Service 不绕过 DAO，响应统一为 record VO，`AuthzCoverageTest` 强制权限注解覆盖，ArchUnit 有基础守卫）。主要短板集中在**安全闭环**与**契约落地**：

- 三方登录链路端到端不可用，且违反项目安全红线（nonce 未校验、redirect_uri 无白名单）；
- 数据权限、操作日志两个"已建模"的能力**从未接线**；
- 会话吊销（改密/禁用）依赖的 tokenVersion 机制存在 fail-open；
- 异常映射不完整，多种客户端错误被放大为 500；
- Flyway 把本地种子数据当作全局迁移执行，包含默认口令与明文占位密钥。

**前端**：三套前端共用/复制了同一套 `api/` 与 `types/`（`frontend` 与 `web-astryx` 的 17 个 API 文件**字节完全一致**，`web-reui` 有 10 个一致），因此同一批契约缺陷在三个应用中同时存在。共性问题：

- 多处 URL、HTTP 方法、请求体结构、查询参数名、状态枚举与后端不一致（上传、角色授权、OAuth、状态筛选等直接不可用）；
- 鉴权仅停留在"localStorage 有 token"层面，菜单与按钮不受权限点控制，登出不注销服务端会话；
- 业务错误以 `HTTP 200 + code != 200` 返回时，前端只当作普通错误，不清理会话；
- 三份实现的共同缺陷被 `.gitignore`、e2e 配置、测试覆盖不足共同掩盖。

**结论**：当前状态适合作为"功能骨架/演示"，不建议直接用于生产。上线前必须完成下方 P0 全部与 P1 中安全相关项。

### 问题统计

| 级别 | 数量 | 含义 |
|---|---|---|
| 阻塞（P0） | 5 | 核心功能不可用或违反安全红线 |
| 重要（P1） | 24 | 功能错误、安全弱化、契约不一致、工程风险 |
| 建议（P2） | 21 | 可维护性、类型安全、规范一致性问题 |
| 设计意图待确认 | 9 | 无法从代码/文档判断意图，不做臆测 |

---

## 二、阻塞问题（P0）

### P0-1 三方登录（OAuth）返回空 token，登录流程从未完成

- 位置：`backend/src/main/java/io/github/lystrosaurus/admin/auth/application/OAuthApplicationService.java:97-107`；前端 `frontend/src/pages/oauth/OAuthCallbackPage.tsx:36,53`（`web-reui`、`web-astryx` 同构）
- 现象：`handleCallback` 在"已绑定账号"分支直接 `return new OAuthLoginResponse(null, false, ...)`，**从未调用 `tokenSessionPort.login`，也未生成 JWT**；新账号仅返回 `needBind=true`。前端回调页也只调用绑定接口，不存在登录落地分支。
- 影响：三套前端的"飞书/企微/微信登录"全部不可用；即使用户已在系统中绑定账号，回调后仍拿不到会话。
- 修复方向：明确 OAuth 是"登录"还是"仅绑定"；若为登录，需在已绑定分支登录取 token 并返回 `LoginResponse` 结构；前端回调页区分 `state.purpose=login|bind`，登录成功后写入 token 并进入首页。

### P0-2 OAuth 缺少 nonce 与 redirect_uri 白名单校验（违反安全红线 #4）

- 位置：`OAuthApplicationService.java:58-61,81,116`；`auth/infrastructure/oauth/state/RedisOAuthStateAdapter.java:31-34`
- 现象：
  - `statePort.saveState(state, null)`：nonce 恒为 null，`ErrorCode.OAUTH_NONCE_INVALID` 定义后从未抛出；
  - `authorize` 接受客户端传入的任意 `redirectBase` 拼接回调地址，无白名单；
  - 授权时使用 `callbackUri`（由 `redirectBase` 派生），换 token 时却固定使用配置的 `redirectUri`（`OAuthApplicationService.java:81,116`），两者不一致会被 Provider 拒绝；默认配置为 `localhost:3001`，与三套前端实际端口 3000/3100/3200 均不符。
- 影响：可构造任意回调域完成授权码劫持/开放重定向；正常换 token 也会因 `redirect_uri` 不匹配失败。
- 修复方向：`redirectBase` 必须按环境白名单校验（命中 `OAUTH_REDIRECT_URI_INVALID`）；`state` 记录 nonce 并在回调时校验；授权与换 token 使用同一个 `redirectUri`。

### P0-3 三套前端文件上传 URL 错误（必然 405）

- 位置：`frontend/src/api/file.ts:17`、`web-reui/src/api/file.ts:17`、`web-astryx/src/api/file.ts:17`
- 后端：`file/adapter/web/FileController.java:80` 为 `@PostMapping("/upload")`（完整路径 `/app/files/upload`）
- 现象：前端 `post('/app/files', formData)`，与 `@GetMapping` 列表同路径但方法不同，上传直接 405。
- 修复方向：改为 `/app/files/upload`；同步修正页面注释与测试。

### P0-4 三套前端"角色分配权限"请求体结构错误

- 位置：`frontend/src/api/role.ts:87`、`web-astryx/src/api/role.ts:87`、`web-reui/src/api/role.ts:72`
- 后端：`system/role/adapter/web/RoleController.java:108-110` 接收 `@RequestBody List<Long>`
- 现象：前端发送 `{ permissionIds: [...] }`，Jackson 反序列化失败，角色授权 100% 失败（并因异常映射缺口表现为 500）。
- 修复方向：直接提交数组；提交前过滤树形分组节点（非数字 key）。

### P0-5 Ant Design / Radix 登录页三方登录入口实现错误

- 位置：`frontend/src/pages/login/LoginPage.tsx:20-24,65`；`web-reui/src/pages/login/LoginPage.tsx:23-27,63`
- 现象：
  - `window.open('/api/public/oauth/{provider}/authorize')` 直接打开接口；后端 `OAuthController.java:31` 返回 JSON `{url,state}`，浏览器会停留在 JSON 页面；
  - provider 使用 `feishu/wecom/wechat` 小写，而后端 `auth_provider.code` 为 `LARK/WECOM/WECHAT`（`V15__seed_oauth_providers.sql`）。
- 影响：三方登录入口 100% 不可用（与 P0-1 叠加）。
- 修复方向：调用 `api/oauth.ts#getAuthorizeUrl(provider, window.location.origin)`，取 `url` 后 `location.assign`；provider 使用后端编码。

---

## 三、重要问题（P1）

### 安全与认证

| ID | 位置 | 问题与影响 | 修复方向 |
|---|---|---|---|
| P1-1 | `backend/src/main/resources/application.yml:44` | 配置被写成字面量 `auth:/n  default-deny:/n    enabled: true`，YAML 实际键名为 `auth:/n  default-deny:/n    enabled`，`auth.default-deny.enabled` **始终为 false**。注释声称 fail-closed，实际 fail-open，新增未注解端点不会被拦截。 | 改为标准三行 YAML，并用配置绑定测试断言 `defaultDeny=true`。 |
| P1-2 | `shared/infrastructure/datascope/DataScope.java`、`DataScopeHelper.java` | `@DataScope` 注解与 `DataScopeHelper` 有零处调用/切面，数据权限完全未生效。任何拥有 `system:user:view` 的用户可看到全部用户/员工，存在水平越权。 | 在查询 DAO 入口按当前用户角色 `dataScopeType` 拼接范围，并补集成测试。 |
| P1-3 | `audit/application/OperationLogApplicationService.java:26` | `recordOperation` **零调用点**；`sys_operation_log` 永远为空。绑定/解绑、用户/角色变更等操作无审计，违反红线 #5。 | 用切面或显式调用接入写操作，至少覆盖账号绑定、权限分配、删除。 |
| P1-4 | `auth/application/AuthApplicationService.java:63,75`；`audit/application/listener/LoginAuditListener.java:17-20` | 登录失败（用户不存在/密码错误/禁用）不写审计、无失败计数与锁定；且错误码区分"用户不存在"与"密码错误"，可枚举用户名。`sys_login_log.success` 永远为 true。 | 统一"用户名或密码错误"提示；失败也发事件写日志；连续失败达阈值后锁定并审计。 |
| P1-5 | `system/user/application/UserApplicationService.java:104-113`；`system/user/domain/model/User.java`；`auth/config/TokenVersionInterceptor.java:42-45` | 改密、禁用/状态变更**不递增 tokenVersion**；拦截器在 Redis 键缺失时 `return true`（fail-open）。改密或被禁用后旧 JWT 仍可用，最长到 token 过期；且拦截器每请求查库。 | 改密/禁用/角色变更时递增 tokenVersion；拦截器缺失版本应拒绝而非放行；版本查询走缓存。 |
| P1-6 | `shared/adapter/web/util/ClientIpUtil.java` | 无条件信任 `X-Forwarded-For`。攻击者可轮换该头绕过登录限流（`@RateLimit` 按 IP 计数），并伪造审计日志中的 IP。 | 仅在受信代理网段下解析 XFF，否则使用 `remoteAddr`。 |
| P1-7 | `shared/adapter/web/GlobalExceptionHandler.java:28-33,84-105`；`auth/aspect/PermissionAspect.java` | 仅覆盖 Business/Domain/校验绑定/未登录/权限/404/兜底。`HttpMessageNotReadableException`（如 P0-4 的对象体）、`MethodArgumentTypeMismatchException`（如非法时间参数）、`MaxUploadSizeExceededException`、`DataIntegrityViolationException` 均落入 500；且权限不足存在两条路径：Aspect 抛 `BusinessException` → HTTP 200 + code 1003，Sa-Token 原生 `NotPermissionException` → HTTP 403，前端无法统一处理。 | 补 400/413/409 映射；权限不足统一为 HTTP 403（或统一业务码并让前端一致处理）。 |
| P1-8 | 14 处 Controller `@RequestBody`（`UserController.java:74`、`RoleController.java:68` 等）；`audit/adapter/web/LoginLogController.java:31-33` | 更新接口全部缺 `@Valid`，UpdateRequest 也基本无约束；分页接口手工构造带 `@Min/@Max` 的 QueryRequest，校验注解不生效，`size` 可传任意大或负数。 | 更新请求补 `@Valid` 与约束；分页参数统一 `@Min(1)`/`@Max(200)`。 |
| P1-9 | `db/migration/V3__seed_data.sql:2,9-59,76-83`；`V11/V14/V15/V17/V18/V19` | Flyway 对所有环境执行全部脚本。"LOCAL-ONLY"标记**没有实际隔离作用**：V3 既含必需 DDL（第 9-59 行 `ALTER TABLE`）又插入 `admin/admin123` 与 `testuser`（第 76-83 行；注释写 test123，实际哈希与 admin 相同，口令仍是 admin123）。生产首次启动即产生弱口令账号，且无法单独跳过种子而保留 DDL。 | 拆分结构迁移与种子；种子用独立 Flyway location/profile 或 `INSERT ... ON DUPLICATE KEY` + 首登强制改密；删除固定口令。 |
| P1-10 | `db/migration/V15__seed_oauth_providers.sql:13,16-20`；`auth/application/AuthProviderApplicationService.java`；`auth/infrastructure/oauth/WechatOAuthClient.java:19,24,29` | `client_secret_encrypted` 列实际存明文占位符 `YOUR_*_APP_SECRET`，代码也未做任何加解密；三个 provider 全部 `enabled=1`，但 `WECHAT` 客户端三个方法直接 `throw new UnsupportedOperationException`（经兜底处理变成 500）；`redirect_uri` 硬编码 `localhost:3001`，并在授权与换 token 两处使用不同来源（见 P0-2）。 | 明确密钥加密方案（KMS/应用密钥）或改列名；未实现 provider 默认 `enabled=0` 并返回可读错误；回调地址按环境注入。 |
| P1-11 | `frontend/src/api/client.ts:35-59`（三套一致） | 业务错误（HTTP 200 + `code!=200`）被压成普通 `Error`，丢失 code；`AUTH_401`、`PERMISSION_DENIED` 不清理 token、不跳登录；仅 HTTP 401 才处理。 | 抛带 code 的错误对象；对 1001 类业务码复用 401 清理逻辑；区分 403 提示。 |
| P1-12 | `frontend/src/routes/AuthGuard.tsx:10-16`、`web-reui/src/routes/AuthGuard.tsx:10-16` | 守卫只看 localStorage token；刷新后不恢复 profile（只有登录动作会拉取），`user/roles/permissions` 为空；菜单与按钮不消费权限点，任意登录用户可进入全部页面（依赖后端 403 兜底）。`web-astryx` 已在 `AuthGuard.tsx:14-20` 补拉 profile，但仍无权限门控。 | 应用启动时统一 bootstrap profile；菜单按 `/app/menus/user` + permissions 过滤；关键写操作按权限码隐藏。 |
| P1-13 | `frontend/src/layouts/MainLayout.tsx:117` | 退出登录只调用 `clearAuth()`，不调用 `POST /public/auth/logout`，服务端会话仍在有效期内。`web-reui`（`MainLayout.tsx:198-199`）与 `web-astryx` 已正确调用 `authStore.logout()`。 | 改为调用 `authStore.logout()`。 |
| P1-14 | `frontend/src/stores/authStore.ts:53-71`、`web-reui/src/stores/authStore.ts:56-71`、`web-astryx/src/stores/authStore.ts:56-71` | 先 `setToken`+`isAuthenticated=true` 再 `fetchProfile`，profile 失败不回滚 → 半登录态（页面提示失败但下次可直达内页并持续 401）。 | profile 失败时 `clearAuth()` 并清除 token；登录成功判定以 profile 成功为准。 |

### 契约一致性

| ID | 位置 | 问题与影响 | 修复方向 |
|---|---|---|---|
| P1-15 | 三套前端 `types/api.ts` 的 `Status = 'ACTIVE' \| 'INACTIVE'`；`api/dict.ts:53,61`、`api/config.ts`、`api/role.ts:33-37`、`api/employee.ts:42`、`api/orgUnit.ts:49-55` | 后端状态枚举为 `ENABLED/DISABLED`（user/role/dict/config/source/principal）与 `ACTIVE/RESIGNED/SUSPENDED`（employee）。前端统一用 `ACTIVE/INACTIVE`：列表筛选恒空；字典/配置直接写入非法状态值；员工 `RESIGNED/SUSPENDED` 被折叠成 `INACTIVE` 后编辑会污染原值；角色新建时 status 被丢弃。 | 以 OpenAPI/常量生成状态枚举；前端不再做二元折叠；所有写入前显式映射并覆盖未知值。 |
| P1-16 | `api/menu.ts:79-87`（创建发 `status`、更新发 `parentId`）、`api/role.ts:33`、`api/employee.ts:60`、`api/orgUnit.ts:49`、`web-astryx/src/pages/system/UsersPage.tsx:113,125` | 前端提交后端 DTO 不存在的字段，被 Jackson 静默忽略：菜单创建 `status`（`MenuCreateRequest` 无该字段）、菜单更新 `parentId`（`MenuUpdateRequest` 无该字段）、角色 `status`、员工创建 `employmentStatus`、组织 `type`/`status`、用户 `roleIds`。用户看到"保存成功"但设置未生效（尤其"改上级菜单""选择员工状态"）。 | 后端补齐字段与用例，或前端移除控件；契约测试对"发送字段 ⊆ 接收字段"断言。 |
| P1-17 | `api/user.ts:50`、`api/menu.ts:73`、`api/orgUnit.ts:73`、`api/role.ts:52`、`api/auditLog.ts`/`types/auditLog.ts:45-47,58-60`、`api/file.ts:26`/`types/file.ts:38` | 查询参数与后端不符：`nickname`→应为 `keyword`；`status=ACTIVE`→应为 `ENABLED`；`/tree` 与 `/app/roles` 不接收过滤参数；日志 `startTime/endTime`→应为 `start/end` 且格式需 `LocalDateTime`；文件 `originalName`→应为 `filename`。筛选"看起来生效实际无效"。 | 逐接口对齐参数；无服务端过滤能力的页面改为前端过滤或移除搜索区。 |
| P1-18 | `frontend/src/types/role.ts:12-14`、`api/role.ts:13`、`web-astryx/src/pages/system/RolesPage.tsx:160` | `RoleResponse` 不返回 `createdAt/createdBy/updatedAt/updatedBy`，前端类型声明为必填并渲染"创建时间"，实际显示空/当前时间。同类：`UserVO.avatar/updatedAt`、`MenuVO.createdAt/updatedAt`。 | 类型改为可选并兜底展示，或后端补字段。 |
| P1-19 | 32 个 `application` 类（例：`auth/application/ProfileApplicationService.java:3-14`） | application 层反向依赖 `adapter.request/response` DTO，跨模块直接复用他模块的 Web DTO。四层依赖方向被打穿，API 变更会波及应用层，且 ArchUnit 未覆盖该规则。 | 在 `application.dto` 定义用例 DTO，adapter 只做转换；补 ArchUnit 规则 `..application..` 不依赖 `..adapter..`。 |

### 工程与测试

| ID | 位置 | 问题与影响 | 修复方向 |
|---|---|---|---|
| P1-20 | 三套 `src/api/*`、`src/types/*` | `frontend` 与 `web-astryx` 的 17 个 API 文件字节一致，`web-reui` 有 10 个一致。P0-3/P0-4/P1-15/P1-17 等缺陷在三处同时存在，修复需三改，极易漏改。 | 抽共享包（workspace package）或明确废弃其中一套；至少在 CI 加"三份 api/types 必须一致"的校验。 |
| P1-21 | `.gitignore`；`web-astryx/` | 仅忽略 `frontend/node_modules` 与 `frontend/dist`；`web-reui`、`web-astryx` 的 `node_modules/dist` 未忽略。`web-astryx` 整体未纳入版本控制，`git add -A` 会把依赖与构建产物提交。 | 补 `**/node_modules`、`**/dist`、`**/.vite`；将 `web-astryx` 纳入仓库。 |
| P1-22 | `frontend/package.json`；`frontend/e2e/playwright.config.ts:14,19`；`frontend/e2e/oauth-binding.spec.ts:32-33` | 未声明 `@playwright/test`，e2e 无法运行；dev 端口 3000 与配置 3001 不一致；`input#username` 与 antd 生成的 `#login_username` 不匹配。e2e 处于"写了但跑不起来"的状态。 | 补依赖与脚本；端口/baseURL 对齐；改用 role/placeholder 定位。 |
| P1-23 | `frontend/src/pages/settings/SettingsPage.tsx:68-83`（`web-reui` 88-98、`web-astryx` 同） | "保存"仅 `setTimeout` 后提示成功，无任何后端调用，刷新即丢失。属误导性功能。 | 接后端配置接口，或禁用并标注未实现。 |
| P1-24 | `backend/pom.xml`；`shared/infrastructure/config/RedisTemplateConfig.java`、`IdempotentAspect.java` | 同时使用 Jackson 2（`com.fasterxml...ObjectMapper` + `GenericJackson2JsonRedisSerializer`）与 Jackson 3（`tools.jackson...ObjectMapper`，Spring Boot 4 默认），pom 又把 Jackson 版本钉在 2.20.1 而 BOM 为 2.21.2。序列化行为与升级路径存在隐患。 | 统一到 Boot 4 的 Jackson 3；删除手工版本钉死；补 Redis 序列化往返测试。 |

---

## 四、建议问题（P2）

| ID | 位置 | 建议 |
|---|---|---|
| P2-1 | `V7__add_login_log_and_operation_log.sql` | 两张日志表缺 `updated_at/updated_by/deleted`。若确认 append-only，请在迁移注释与规范中显式豁免。 |
| P2-2 | `V1__init_schema.sql`、`V2__add_menu_and_permission_fields.sql` vs `V4+` | V1/V2 使用 `utf8mb4_unicode_ci`，V4 起为 `utf8mb4_0900_ai_ci`（与 AGENTS.md 不一致）。新环境混用排序规则，联表比较可能出现隐式转换。 |
| P2-3 | `V6__add_external_identity_tables.sql` | `auth_provider.id` 使用 `AUTO_INCREMENT`，与"主键 BIGINT 非自增"约定不符；`deleted INT` 建议统一 `TINYINT`。 |
| P2-4 | `file/infrastructure/storage/LocalFileStorageAdapter.java`；`application.yml` | 存储路径未做 `normalize + startsWith` 校验；无扩展名/大小白名单；未配置 `spring.servlet.multipart.max-file-size`（默认 1MB），大文件上传直接 500。 |
| P2-5 | `auth/config/StpInterfaceImpl.java` | 每次权限判定都查库（`findCodesByUserId`），写操作多次判定时放大查询。建议按 userId 短 TTL 缓存并在角色/权限变更时失效。 |
| P2-6 | `web-reui/tsconfig.app.json`、`web-astryx/tsconfig.app.json` | 未开启 `strict`；大量 `any`/`as never`/`as unknown as` 掩盖契约错配（`api/client.ts:41`、`api/user.ts:6`）。 |
| P2-7 | 三套前端 | 死代码/无用依赖：`components/LoadingSpinner.tsx`、`hooks/useAuth.ts`、`api/file.ts#getDownloadUrl`、`api/integrationSource.ts`（与 `integration.ts` 重复）、`@ant-design/pro-components`、`@astryxdesign/cli`、`cn`。`api/menu.ts#getMenu` 调用不存在的 `GET /app/menus/{id}`。 |
| P2-8 | `frontend/src/pages/dict/DictPage.tsx:46,286,336` 等 6 个页面 | 搜索表单与新增/编辑弹窗共用同一个 `Form` 实例，点"新增"会清空搜索条件并互相污染校验。拆成两个 form 实例。 |
| P2-9 | `web-reui/src/hooks/usePagedList.ts:22-49,66-76`；`web-astryx/src/hooks/useList.ts:34,55`；`web-astryx/src/components/FormDialog.tsx:25` | 无请求竞态保护；删除末页最后一条不回退页码；`setPage` 传相同值会把 loading 置 true 且不重跑；deps 变更与请求同轮执行导致双请求；提交中可重复触发。 |
| P2-10 | `web-reui/src/pages/dashboard/DashboardPage.tsx:54-64`；`web-astryx/src/pages/AuditLogsPage.tsx:17-26` | 仪表盘用 `Promise.all` 把无权限的审计日志与统计绑在一起，缺权限则整体失败并静默置 0；审计页两个 tab 同时请求。 |
| P2-11 | 三套前端的用户/角色/菜单/字典/配置/组织/员工删除；`web-astryx/src/pages/integration/LinkCandidatesPage.tsx:74,81` | 删除类操作多数无二次确认；身份匹配的"确认/拒绝"不可逆且无确认。 |
| P2-12 | `frontend/src/types/auth.ts:44`、`types/auditLog.ts:31` | `MenuVO.visible` 声明 boolean，后端为 `Byte`；`OperationLog.bizId` 声明 string，后端为 `Long`。类型与运行时不符。 |
| P2-13 | `frontend/src/pages/menus/MenuListPage.tsx:50,110,131`、`EmployeeListPage.tsx:53,142`、`OrgUnitListPage.tsx:50,108` | catch 中写死"加载失败"，丢弃后端 `message`（权限不足、编码重复等不可见）。统一透出错误信息。 |
| P2-14 | `frontend/src/pages/settings/SettingsPage.tsx:100-157` 与 `pages/integration/SourcePage.tsx` | 同一套身份源 CRUD 存在两个页面 + 两套 api（`integration.ts`/`integrationSource.ts`），维护成本翻倍。 |
| P2-15 | `AGENTS.md`、`CLAUDE.md`、`docs/code-optimization-followup.md`；`backend/src/main/java/...` | 文档描述的 `controller/service/dao/mapper` 分层与实际的 `adapter/application/domain/infrastructure`（Hex）不符；文档中的错误码示例 `COMMON_400` 与代码 `1001/1004`（int）不符、响应 `code:"0"` 与实现 `code:200` 不符；文档称 Ant Design 6，`frontend/package.json` 为 `antd ^5.29.3`。仓库还残留 100+ 个空的旧分层包目录，误导后续开发与 Agent。 |
| P2-16 | `backend/src/test/java/.../contract/ContractFieldMatchTest.java` | 硬编码 `C:/workspace/...` 路径，只校验 `frontend/src/types/auth.ts` 的少量类型，且只比字段名不比类型。P0-4/P1-15/P1-17 均无法被发现。 |
| P2-17 | `application.yml:42-44`、`auth/config/SaTokenConfig.java` | 文档与拦截器配置排除了 `/api/open/**`，但仓库内不存在 `X-API-Token` 校验实现，也无 `/open` 端点。若未来新增将默认无认证。 |
| P2-18 | 三套前端页面 | `SystemStatusPage` 同一批指标用 `Statistic` + `Descriptions` 重复渲染；`web-astryx` 缺少 `frontend` 的 `/settings` 页面；面包屑"偏好设置"与页面标题"系统配置"不一致。 |
| P2-19 | `types/auditLog.ts:45-47,58-60`；后端 `LoginLogController.java:31-32` | 前端用 `toISOString()`（UTC，带 `Z`）绑定后端 `LocalDateTime`，即使参数名改对也无法解析。统一 `yyyy-MM-ddTHH:mm:ss`。 |
| P2-20 | `frontend/src/pages/ops/SystemStatusPage.tsx`、`api/ops.ts` | `AppInfo` 与后端 `OpsController#info` 的返回结构建议加契约测试；当前仅靠人工比对。 |
| P2-21 | `backend/src/main/java/io/github/lystrosaurus/admin/file/adapter/web/FileController.java:42,69-72,85` | Controller 直接注入 `TokenSessionPort`（domain ACL）获取当前用户，绕过 Service；下载响应使用上传时客户端声明的 `mimeType`，且无扩展名/MIME 白名单（当前靠 `attachment` 缓解，若改为 inline 即形成存储型 XSS 风险）。 | 当前用户由应用层获取；上传/下载增加类型白名单，下载统一 `application/octet-stream`。 |

---

## 五、设计意图待确认（不做臆测）

以下问题无法仅从代码/现有文档判断是"缺陷"还是"有意为之"，请确认后再纳入修复：

> 2026-12-01 已全部确认，选择与理由见 **9.5 节**。

1. **三套前端是否长期并存？** 若是过渡方案，建议明确哪套是唯一目标、其余冻结；否则 P1-20 的重复维护成本会持续放大。
2. **`auth.default-deny.enabled` 的预期值**：`application.yml:42-43` 注释写"fail-closed"，`docs/rbac-v19-default-deny-prep.md` 又提到生产保留 false 作为回滚开关。当前 YAML 损坏导致恒为 false，需确认目标是"开启"还是"删除该行"。
3. **OAuth 的产品语义**：仅"绑定第三方账号"，还是也支持"第三方登录"？后端 `OAuthLoginResponse` 有 token 字段、`ErrorCode` 有 nonce/redirect 错误码，前端文案也暗示登录，但实现只有绑定。
4. **数据权限（`@DataScope`）与操作日志**：是尚未完成的后继任务，还是已放弃的能力？当前只建了模型和测试，无任何调用点。
5. **登录错误粒度**：区分"用户不存在/密码错误"是刻意的 UX 选择，还是安全疏忽？若保留，需要额外的风控补偿。
6. **审计日志表是否必须包含 `updated_at/updated_by/deleted`**：作为 append-only 表可以豁免，但规范目前写的是"每张业务表默认包含"。
7. **文件下载直接返回 `InputStreamResource`（非 `ApiResponse`）**：是否为统一响应的合理例外？建议在 API 规范中显式声明。
8. **`client_secret_encrypted` 的加密契约**：列名与注释表明应加密存储，但代码/种子均为明文，是否计划后续接入加密组件？
9. **`/api/open/**` + `X-API-Token`**：是否仍是规划中的开放接口能力？若是，需补全校验过滤器，否则建议从拦截器配置与文档移除。

---

## 六、已验证符合规范的部分

为避免只列问题，以下关键约束经代码检索确认**当前符合**：

- Controller 不依赖 `dao`/`mapper`/`po`/`entity`（`adapter/web` 全量检索无命中）；
- Service 不直接依赖 MyBatis-Plus Mapper（`application` 全量检索无命中）；
- 响应均为 `record` VO，未直接返回持久化对象；
- `/api/app/**` 端点均声明 `@RequiresPermission`/`@PermitAll`，并有 `AuthzCoverageTest` 静态守卫；
- 登录接口有 `@RateLimit`（5 次/分钟/用户名+IP）、密码使用 BCrypt、Sa-Token 采用 JWT + Redis 会话、`state` 单次消费；
- `application.yml` 的 `token-name: Authorization` / `token-prefix: Bearer` 与三套前端请求头一致；
- 三套前端 Vite 代理均保留 `/api` 前缀，与后端 `server.servlet.context-path: /api` 一致；
- Flyway 版本 V1–V19 连续，未发现编号冲突；本地 `.env` 已被 `.gitignore` 覆盖且未被跟踪。

---

## 七、按优先级排序的修复清单

### 第一批：上线阻断（必须先做）

1. P0-1 + P0-2 + P0-5：OAuth 端到端修复（后端 nonce/redirect 白名单、统一 redirectUri、登录签发 token；前端改用 authorize 返回的 url 与大写 provider 编码）。
2. P0-3：三套前端上传路径改 `/app/files/upload`。
3. P0-4：角色授权改为直接提交 `List<Long>`，并过滤分组节点。
4. P1-9 + P1-10：拆分 Flyway 结构/种子迁移，删除默认口令，处理占位密钥与未实现 provider。
5. P1-1：修复 `application.yml:44` 并按目标值开启/删除 default-deny。
6. P1-11：三套前端统一业务错误码处理（401 清理会话、403 提示、保留 code）。

### 第二批：安全闭环与核心功能

7. P1-3 + P1-4：操作日志接线、登录失败审计与锁定、统一登录错误提示。
8. P1-5：改密/禁用递增 tokenVersion；拦截器取消 fail-open。
9. P1-2：数据权限接入查询层（若确认保留该能力）。
10. P1-6：修复 XFF 信任策略。
11. P1-7 + P1-8：补全异常映射与更新接口/分页参数校验。
12. P1-12 + P1-13 + P1-14：启动时恢复 profile、Ant Design 版服务端登出、登录失败回滚。

### 第三批：契约与状态一致性

13. P1-15 + P1-16 + P1-17 + P1-18：状态枚举、字段映射、查询参数、响应类型全量对齐，并以契约测试固化。
14. P1-19：application 层 DTO 去 adapter 依赖，补 ArchUnit 规则。
15. P1-20 + P1-21 + P1-22：~~三套前端去重/共享~~ → 按 2026-12-01 结论改为「`frontend/` 单目标 + `web-reui/`、`web-astryx/` 冻结」；`.gitignore` 修复、e2e 可运行。

### 第四批：工程质量

16. P1-23、P1-24 与全部 P2：假保存、Jackson 统一、日志表规范、字符集、前端 lint/strict、死代码清理、文档与目录纠偏。

---

## 八、审查方法与局限

- 逐文件阅读了后端 `shared`/`auth`/`system`/`organization`/`integration`/`audit`/`file`/`ops`/`dashboard` 的核心实现、全部 Controller/DTO/VO、Flyway V1–V19、测试目录结构与关键测试；逐文件阅读了三套前端的 `api/`、`types/`、`stores/`、`routes/`、`layouts/`、关键页面与 hooks。
- 使用 MD5 对三套前端的 `api/*.ts`、`types/*.ts` 做了逐文件比对，确认重复范围。
- 使用全仓检索确认"零调用点"类结论（`applyDataScope`、`recordOperation`、`OAUTH_NONCE_INVALID`、`@DataScope`）。
- 未运行 `mvn test` / `npm run test` / Playwright，未启动或停止 3200、8080 服务；因此本报告不包含运行时行为验证，所有结论均来自静态代码。
- 未修改任何文件。唯一新增文件为本报告。

---

## 九、逐项修复状态（2026-12-01）

### 9.1 范围与验证结论

- **前端范围收敛**：`frontend/`（Ant Design 5）为唯一目标前端；`web-reui/`、`web-astryx/` **冻结**——代码保留不删，
  不再投入功能与契约演进，已在 `web-reui/README.md`、`web-astryx/README.md`、根 `README.md`、
  `docs/admin-management-scaffold-design.md` 标注定位与维护边界。本报告中以「三套并存」为前提的建议（P1-20 共享包 /
  CI 一致性校验）随之收敛为「单目标 + 两套冻结」，不再设计多端共用抽象。
- **验证结果**：
  - 后端 `mvn test`：**773 个用例，0 失败 0 错误**（含 ArchUnit、契约测试、Flyway 迁移测试、登录集成测试）。
  - 前端 `frontend/`：`npm run test` **18/18 通过**，`npm run build` 通过，`npm run lint` 通过。
  - 服务重启后四条链路实测：登录 ✅、文件上传 ✅、角色授权 ✅、OAuth 授权/回调校验 ✅（记录见 9.6）。
- **实测中发现并修复的新缺陷**：P0-4 前端改为直接提交 `List<Long>` 后，后端 `replacePermissions` / `replaceMenus` /
  `assignRoles` 的批量插入未给 `id` 赋值（`BasePO` 为 `IdType.INPUT`，ID 由应用预生成），导致 `Column 'id' cannot be null`
  → 角色授权 500。已在三处批量插入中补 `IdGenerator.nextId()`，实测通过。该缺陷在原静态审查中不可见。

### 9.2 阻塞项（P0）

| ID | 状态 | 修复内容 | 验证方式 |
|---|---|---|---|
| P0-1 | 已修复 | `OAuthApplicationService` 重写：`purpose=LOGIN` 已绑定直接签发 token，未绑定返回 `needBind`；`purpose=BIND` 走绑定。前端 `OAuthCallbackPage` 分登录/绑定两支，登录成功写入 token 并拉 profile。 | `OAuthApplicationServiceTest`；实测授权入口返回 url+state；回调错误处理见 9.6 |
| P0-2 | 已修复 | `OAuthStatePort` / `RedisOAuthStateAdapter` 存储 `state + nonce + purpose + redirectUri` 并一次性消费；`redirectBase` 必须命中 `app.oauth.redirect-whitelist`（未命中 `OAUTH_REDIRECT_URI_INVALID`）；授权与换 token 使用同一 `redirectUri`。 | `RedisOAuthStateAdapterTest`；实测 `redirectBase=https://evil.example` → `9507`；伪造 state → `9501` |
| P0-3 | 已修复 | 上传路径改 `/app/files/upload`（三套前端；`frontend` 为主，另两套随冻结前同步修正）。 | 实测 `POST /api/app/files/upload` 200 |
| P0-4 | 已修复 | 前端直接提交权限 ID 数组并过滤树形分组节点；后端批量插入补 ID 生成（见 9.1 新缺陷）。 | 实测 `POST /api/app/roles/2/permissions` → `code=200` |
| P0-5 | 已修复 | 登录页改用 `getAuthorizeUrl(provider, origin)`，provider 使用后端编码（LARK/WECOM/WECHAT），取 `url` 后 `location.assign`。 | 实测授权返回飞书 authorize URL（含 `redirect_uri`、`state`、`scope`） |

### 9.3 重要项（P1）

| ID | 状态 | 修复内容 | 验证方式 |
|---|---|---|---|
| P1-1 | 已修复 | `application.yml` 修复被写坏的转义值，`auth.default-deny.enabled: true`（fail-closed 生效）。 | `ApplicationYamlConfigTest` 断言绑定值为 true；`AuthzCoverageTest` |
| P1-2 | 已修复 | 数据权限接入查询层：`EmployeeQueryRepositoryImpl`、`UserQueryRepositoryImpl` 按当前用户角色的 `dataScopeType` 拼接范围；原 `@DataScope` 注解与 `DataScopeHelper` 空转实现删除（改为查询层显式实现，更简单可测）。 | `EmployeeQueryRepositoryImplTest`、`UserQueryRepositoryImplTest` |
| P1-3 | 已修复 | `OperationAuditPort` 接入：外部账号绑定/解绑、角色分配权限/菜单、删除等写操作落 `sys_operation_log`。 | 实测 `sys_operation_log` 出现 `PERMISSION_ASSIGN / ROLE / 2` |
| P1-4 | 部分修复（按确认保留粒度） | 登录失败（用户不存在/密码错误/禁用）发布 `LoginFailed` 事件并落 `sys_login_log`（`status=FAILED`，`user_id` 可空）。**错误粒度维持现状、不加锁定与风控补偿**（用户确认）。 | 实测错误口令 → `code=2003`，`sys_login_log` 记录 `FAILED/2003` |
| P1-5 | 已修复 | 改密、禁用/状态变更、角色授权变更递增 tokenVersion；`TokenVersionInterceptor` 在 Redis 键缺失时 `StpUtil.logout()` 并拒绝（fail-closed）；开关 `auth.token-version.enabled`。 | `TokenVersionInterceptorTest`、`TokenVersionRevocationListener` 单测 |
| P1-6 | 已修复 | `ClientIpUtil` 仅在来源命中 `app.web.trusted-proxies`（CIDR，默认为空）时解析 `X-Forwarded-For`，否则用 `remoteAddr`。 | `RequestLogFilterTest`、登录限流集成测试 |
| P1-7 | 已修复 | `GlobalExceptionHandler` 补 `HttpMessageNotReadable`(400)、`MethodArgumentTypeMismatch`(400)、`MaxUploadSizeExceeded`(413)、`DataIntegrityViolation`(409)、`ConstraintViolation`(400)；权限不足统一 HTTP 403。 | `GlobalExceptionHandlerTest`、`PermissionAspectDecisionTest` |
| P1-8 | 已修复 | 12 处 Controller 更新/创建接口补 `@Valid`；分页参数统一 `@Min(1)` / `@Max(200)`。 | `UserControllerTest`、`RoleControllerTest` 等 MVC 测试 |
| P1-9 | 已修复 | 新增 `V20__harden_seed_credentials.sql` 禁用 V3 遗留默认口令账号；本地种子迁到 `db/seed/local/V900__local_seed_admin.sql`，仅 `local` profile 加载（`LOCAL-ONLY`，`admin/Admin@12345`）。 | `FlywayMigrationTest`；本地启动日志显示 V20/V21/V900 依次应用 |
| P1-10 | 已修复（保留明文限制） | V20 清空占位 `client_id/client_secret/redirect_uri` 并 `enabled=0`；WECHAT 客户端改为抛 `OAUTH_PROVIDER_NOT_SUPPORTED(9520)` 而非 `UnsupportedOperationException`；`redirect_uri` 按环境注入。**保留项**：`client_secret_encrypted` 仍为明文（用户确认暂不接加密），已作为已知限制写入 `AGENTS.md` / `CLAUDE.md` / 设计文档。 | 单测 + 文档核对 |
| P1-11 | 已修复 | `api/client.ts` 重写：抛携带 `code` 的 `ApiError`；`1001/1004/1005` 清理会话并跳登录；403 单独提示。 | `userApi.test.ts`、`authStore.test.ts` |
| P1-12 | 已修复（保留按钮级权限点） | `AuthGuard` 启动/刷新时若无 profile 先补拉，失败清会话跳登录；菜单由后端 `/app/menus/user` 按角色过滤。**保留项**：按钮级权限点仍未在前端隐藏，依赖后端 403（已在 9.5 记录）。 | `loginPage.test.tsx` 登录后进入内页 |
| P1-13 | 已修复 | `MainLayout` 退出改为 `authStore.logout()`，调用服务端 `POST /public/auth/logout` 后再跳转。 | 实测 logout `code=200` |
| P1-14 | 已修复 | 登录以 profile 成功为准；profile 失败 `clearAuth()` 回滚并抛错，不再留下半登录态。 | `authStore.test.ts` |
| P1-15 | 已修复 | 前端 `Status = 'ENABLED' \| 'DISABLED'`，新增独立 `EmploymentStatus = 'ACTIVE' \| 'RESIGNED' \| 'SUSPENDED'`，不再做二元折叠；写入前显式映射。 | `ContractFieldMatchTest`（枚举与后端 `UserStatus`、`@Pattern` 对齐） |
| P1-16 | 已修复 | 前端不再提交后端 DTO 不存在的字段：菜单 `status`/`parentId`、角色 `status`、员工 `employmentStatus`（改仅编辑态可见）、组织 `type`/`status`、用户 `roleIds`。 | 契约测试 + 页面回归 |
| P1-17 | 已修复 | 查询参数对齐：`keyword`、`start`/`end`（`yyyy-MM-ddTHH:mm:ss`）、`filename`；`/tree` 与 `/app/roles` 改为前端过滤。 | 实测日志/文件筛选；`ContractFieldMatchTest` |
| P1-18 | 已修复 | 删除角色列表「创建时间」列；`MenuVO.type/visible/status` 改数字；`OperationLog.bizId` 改 `number`；可选字段在类型上标注可选。 | 前端 `tsc` + 契约测试 |
| P1-19 | 已修复 | 33 个 `adapter/response` → `application/vo`，2 个审计 query → `application/query`，`PageResult` → `shared/application/vo`；新增 ArchUnit 规则 `application 不依赖 adapter`。 | `FourLayerArchitectureTest`（全绿） |
| P1-20 | 按新口径收敛 | 不再抽共享包：`frontend/` 为唯一目标，`web-reui/`、`web-astryx/` 冻结（README + 设计文档标注）；两套冻结前端中与 `frontend/` 共享/复制的 `api`、`types` 已同步到与后端契约一致。 | 文档核对 + 冻结 README |
| P1-21 | 已修复 | `.gitignore` 增补 `**/node_modules`、`**/dist`、`**/.vite`、`**/playwright-report`、`**/test-results`；`web-astryx/` 纳入仓库。 | `git status` 核对 |
| P1-22 | 已修复 | 补 `@playwright/test` 依赖与 `test:e2e` 脚本；dev 端口 3000 与 `baseURL` 对齐；选择器改 placeholder/role；登录口令改本地种子 `Admin@12345`。 | 2026-12-04 全量 e2e 在 3100 端口实跑通过（1/1，见 9.7 第 6 条） |
| P1-23 | 已修复 | `SettingsPage` 的假保存改为只读占位 + `Alert` 明示"未接入后端持久化"。 | 页面核对 |
| P1-24 | 已修复 | 统一到 Spring Boot 4 / Spring Data Redis 4 的 **Jackson 3**：`RedisTemplateConfig` 改用 `JacksonJsonRedisSerializer` / `GenericJacksonJsonRedisSerializer`；删除 `pom.xml` 中 `jackson-datatype-jsr310:2.20.1` 的手工钉死（Jackson 3 内置 java.time）。 | 新增 `RedisTemplateSerializationTest`（`StateData` 含 `LocalDateTime` 与 `Integer` 往返） |

### 9.4 建议项（P2）

| ID | 状态 | 修复内容 |
|---|---|---|
| P2-1 | 已修复 | 新增 `V21` 为 `sys_login_log`、`sys_operation_log` 补表注释声明 append-only；`AGENTS.md` / `CLAUDE.md` 数据库规范写入豁免（不含 `updated_at/updated_by/deleted`，PO 不继承审计列基类）。 |
| P2-2 | 已修复 | `V21` 将 V1/V2 的 7 张表 `CONVERT TO utf8mb4_0900_ai_ci`（无外键引用，安全）。 |
| P2-3 | 已修复 | `V21` 去掉 `auth_provider.id` 的 `AUTO_INCREMENT`（先摘除并被回挂 `fk_account_provider`），`deleted` 改 `TINYINT`。 |
| P2-4 | 已修复 | `LocalFileStorageAdapter` 路径 `normalize + startsWith` 校验（防穿越）；`FileApplicationService` 按扩展名白名单校验（非法 → `FILE_TYPE_NOT_SUPPORTED 11004`）；`application.yml` 配置 multipart `max-file-size=20MB` / `max-request-size=25MB`，超限映射 413。 |
| P2-5 | 已具备（核实无须改动） | `PermissionQueryPortImpl` / `RoleQueryPortImpl` 已有两级缓存（`perm:codes:user`、`role:user`，L1 60s / L2 300s），角色/权限变更由 `RoleAuthorizationCacheListener`、`PermissionCacheListener` 全量失效。 |
| P2-6 | 不处理（冻结） | `web-reui/`、`web-astryx/` 已冻结，不再调整 `tsconfig` strict 与 `any`。 |
| P2-7 | 已修复 | 删除 `hooks/useAuth.ts`、`components/LoadingSpinner.tsx`、`api/file.ts#getDownloadUrl`、`api/menu.ts#getMenu`、`api/integrationSource.ts` + `types/integrationSource.ts`，移除 `@ant-design/pro-components` 依赖。 |
| P2-8 | 已修复 | 字典/配置/角色/用户/身份源/主体 6 个页面的搜索表单与编辑弹窗拆为两个 `Form` 实例。 |
| P2-9 | 不处理（冻结） | 属 `web-reui`/`web-astryx` 的 hooks；`frontend/` 无等价实现。 |
| P2-10 | 不处理（冻结） | 同上。 |
| P2-11 | 已修复（frontend） | 删除与不可逆操作（含身份匹配确认/拒绝）统一加 `Popconfirm` 二次确认。 |
| P2-12 | 已修复 | `MenuVO.visible` 改数字、`OperationLog.bizId` 改 `number`，与后端运行时类型一致。 |
| P2-13 | 已修复 | 页面 `catch` 统一透出后端 `message`（替换写死的"加载失败"）。 |
| P2-14 | 已修复 | `SettingsPage` 身份源 CRUD 改为只读占位并复用 `@/api/integration`，删除重复的 `integrationSource` 副本。 |
| P2-15 | 已修复（主文档） | `AGENTS.md`、`CLAUDE.md`、`docs/admin-management-scaffold-design.md` 纠偏：四层（adapter/application/domain/infrastructure）结构、整数错误码（1001/1003/9501+/11001+）、`code: 200`、Ant Design 5、契约测试位置、统一响应例外。**保留项**：`sprint_plan_m6.md`、`task_m6.md` 属历史计划归档，未改。 |
| P2-16 | 已修复 | 重写 `ContractFieldMatchTest`：从 `backend/` 向上定位 `frontend/src/types`（去掉 `C:/workspace` 硬编码，找不到则 skip 而非假绿），扫描全部 `types/*.ts`，校验「前端字段 ⊄ 后端 VO 字段」、`Status`↔`UserStatus`、`EmploymentStatus`↔后端 `@Pattern`。 |
| P2-17 | 已修复 | 新增 `OpenApiTokenInterceptor` 注册到 `/open/**`，`app.open-api.token` 为空时一律拒绝（fail-closed），与文档一致。 |
| P2-18 | 已修复 | `SystemStatusPage` 删除重复 `Statistic` 块；面包屑与页面标题统一为「系统状态 / 系统配置」。 |
| P2-19 | 已修复 | 日志时间筛选改为 `YYYY-MM-DDTHH:mm:ss`（本地时间，无 `Z`），与后端 `LocalDateTime` 对齐。 |
| P2-20 | 已修复 | `AppInfo` 已纳入契约测试，并断言 `OpsController#info` 返回 `ApiResponse<AppInfoResponse>`。 |
| P2-21 | 已修复 | `FileController` 不再注入 `TokenSessionPort`，上传人由 `FileApplicationService` 取当前会话用户；下载统一 `application/octet-stream`，`FileDownloadResponse` 去掉 `mimeType`。 |

### 9.5 9 项设计意图的选择与理由（供推翻）

| # | 议题 | 选择 | 理由 |
|---|---|---|---|
| 1 | 三套前端是否并存 | `frontend/` 唯一目标；`web-reui/`、`web-astryx/` 冻结 | 用户确认；避免重复维护与契约漂移，同时保留代码可回溯 |
| 2 | `auth.default-deny.enabled` | 开启（`true`） | 用户确认 fail-closed；修复 YAML 转义损坏后用配置绑定测试锁定 |
| 3 | OAuth 语义 | 支持第三方登录完整闭环（未绑定引导绑定、已绑定直接登录） | 用户确认；后端已有 token 字段与 nonce/redirect 错误码，语义应落地 |
| 4 | 数据权限与操作日志 | 均接入真实链路；删除 `@DataScope` 注解，改为查询层按 `dataScopeType` 显式过滤 | 用户确认能力需要；注解+切面在 MyBatis-Plus 查询构造下难以正确挂载，显式实现更简单可测 |
| 5 | 登录错误粒度 | 维持现状（区分用户不存在/密码错误），仅补失败审计，不加锁定与风控补偿 | 用户明确要求本次不改 |
| 6 | 审计日志表是否含审计列/逻辑删除 | 按 append-only 豁免 | 日志只追加语义；表注释 + 规范文档双处落地 |
| 7 | 文件下载返回 `InputStreamResource` | 作为统一响应的显式例外，并固定 `application/octet-stream` | 大文件需流式输出；固定 MIME 避免存储型 XSS 面 |
| 8 | `client_secret_encrypted` | 维持明文，不接入加密组件 | 用户确认暂不接入；如实记录为已知限制，不表述为已加密 |
| 9 | `/api/open/**` | 保留规划能力，补 `X-API-Token` 过滤器（空 token 全拒绝） | 用户确认保留；fail-closed 避免新增端点默认无认证 |

### 9.6 运行时实测记录（2026-12-01，本地 MySQL/Redis，后端 8080 + 前端 3000）

```text
LOGIN                 code=200 hasToken=True
PROFILE               code=200 roles=ADMIN perms=44
UPLOAD_OK             code=200 id=2127617872539402242 name=verify-upload.txt size=16
UPLOAD_REJECTED       code=11004 msg=文件类型不支持        # .sh 被扩展名白名单拒绝
DOWNLOAD              status=200 contentType=application/octet-stream bytes=16
ASSIGN_PERMISSIONS    code=200 msg=操作成功               # 角色 2（USER）分配权限 1,2
OAUTH_AUTHORIZE       code=200 url=https://open.feishu.cn/open-apis/authen/v1/authorize?...&state=...&scope=openid
OAUTH_BAD_REDIRECT    code=9507 msg=redirect_uri 不合法
OAUTH_CALLBACK_BAD_STATE code=9501 msg=OAuth state 无效
LOGOUT                code=200 msg=操作成功
登录失败审计          code=2003（密码错误）；sys_login_log → status=FAILED, failure_reason=2003
操作审计              sys_operation_log → PERMISSION_ASSIGN / ROLE / 2
前端                  http://localhost:3000/ → 200
```

### 9.7 保留项与已知限制

1. **OAuth 真实三方换 token 未联网实测**：本地 provider 使用占位应用凭据，无法完成真实 `code → access_token` 交换。
   已验证授权入口、`redirect_uri` 白名单、state/nonce 一次性消费与错误映射；上线前需用真实应用凭据补一次端到端。
2. **`client_secret` 明文**：`auth_provider.client_secret_encrypted` 仍存明文，属已知限制；未接入加密组件，接口与日志均不回显。
3. **WECHAT provider 未实现**：默认禁用；被调用时返回 `OAUTH_PROVIDER_NOT_SUPPORTED(9520)` 而非 500。
4. **按钮级权限点未在前端隐藏**：仅菜单由服务端按角色过滤，写操作仍依赖后端 `@RequiresPermission` 403。
5. **冻结前端不再维护**：`web-reui/`、`web-astryx/` 的 P2-6 / P2-9 / P2-10 等随冻结关闭，不再修复。
6. **e2e 已执行（2026-12-02、2026-12-04）**：Playwright 全量用例在 **3100** 端口跑通（1/1），避开本机 3000 占用；
   OAuth 用例对授权端点与后端回调接口打桩，只验证前端「授权 → 回跳解析 → 绑定成功」链路。
   2026-12-04 前端交互打磨后再次全量复跑，仍 1/1 通过。
   **真实 `code → access_token` 换 token 仍未联网实测**（无可登记的真实回调域名），待部署后用真实应用凭据补做，
   与第 1 条限制一致。
7. **本地库 Flyway 历史对齐**：本地 `admin_scaffold` 的 V8–V14 校验和与仓库脚本不一致（历史提交所致，非本次改动），
   已用 Flyway `repair` 对齐本地开发库；**未修改任何已发布迁移脚本**，结构变更全部走 V20 / V21 / `db/seed/local/V900`。
