# Astryx 版管理后台前端设计说明

## 背景与可行性确认

- 目标仓库：<https://github.com/meta/astryx>（Meta 开源设计系统，MIT 协议）。
- 确认结果：仓库可公开访问，包含可用的设计规范、150+ React 组件、主题包与 CLI，不是占位仓库。
- 实际可安装的 npm 包：
  - `@astryxdesign/core@0.7.15`：组件、主题系统、布局组件
  - `@astryxdesign/theme-neutral@0.7.15`：中性主题
  - `@astryxdesign/cli`：组件文档与模板查询
  - `@stylexjs/stylex@0.19.2`：Astryx 的 peer dependency（消费方无需配置构建插件）
- 设计要求：React 19，Astryx 以“预构建 CSS + 类型化 React 组件”的方式使用，无需 StyleX Babel/PostCSS 插件。

## 技术选型

| 维度 | 选择 | 说明 |
|---|---|---|
| 目录 | `web-astryx/` | 与 `frontend/`、`web-reui/` 完全独立，不改动既有前端 |
| 端口 | `3200` | 独立 dev server，`strictPort` |
| 构建 | Vite 8 + TypeScript 6 | 与仓库现有前端保持同一工具链代际 |
| UI | Astryx `AppShell` / `TopNav` / `SideNav` / `Table` / `Dialog` / `Form` 等 | 不引入 Ant Design，不自造组件库 |
| 主题 | `@astryxdesign/theme-neutral` | 通过 `Theme` Provider + CSS 变量，支持后续换肤 |
| 路由 | react-router-dom 7 | 与现有前端一致的 SPA 路由 |
| 数据请求 | axios（复用现有 `api/`、`types/`、`utils/`、`stores/`） | 直接复用后端契约，保证 API 兼容 |
| 测试 | Vitest + Testing Library + jsdom | 覆盖工具函数与数据加载 Hook |

## 后端复用方式

- 开发环境通过 Vite 代理 `/api` → `http://localhost:8080`，不新增后端接口。
- 复用现有 `src/api`、`src/types`、`src/utils`、`src/stores/authStore`（均为框架无关代码）。
- 登录、当前用户、角色与权限沿用现有 Sa-Token 流程，localStorage 令牌键保持独立域名隔离（端口不同）。

## 页面覆盖

| 路由 | 页面 | 能力 |
|---|---|---|
| `/login` | 登录 | 用户名密码登录 |
| `/oauth/callback/:provider` | 三方回调 | 完成账号绑定 |
| `/dashboard` | 仪表盘 | 用户/角色/员工/组织统计 + 当前账号信息 |
| `/system/users` | 用户管理 | 列表、筛选、增删改、角色分配 |
| `/system/roles` | 角色管理 | 列表、增删改、权限分配 |
| `/system/menus` | 菜单管理 | 树形列表、增删改 |
| `/system/dicts` | 数据字典 | 列表、筛选、增删改 |
| `/system/configs` | 配置项 | 列表、筛选、增删改 |
| `/org/units` | 组织单元 | 树形列表、增删改 |
| `/org/employees` | 员工管理 | 列表、筛选、增删改 |
| `/integration/sources` | 外部身份源 | 列表、增删改 |
| `/integration/principals` | 外部主体 | 列表、筛选、增删改 |
| `/integration/link-candidates` | 身份匹配 | 待处理候选确认/拒绝 |
| `/audit/logs` | 审计日志 | 登录日志 / 操作日志分页查询 |
| `/files` | 文件管理 | 上传、下载、删除、筛选 |
| `/ops` | 系统状态 | 应用运行时信息 |
| `/profile/security` | 账号安全 | 修改密码、三方账号绑定/解绑 |

## 设计系统落地约定

- 页面骨架统一使用 `AppShell` + `TopNav` + `SideNav`，内容区由 `PageHeader` 统一标题与操作区。
- 数据列表统一使用自研 `DataTable`（Astryx `Table` 组合式 API + `Pagination`），避免重复样板。
- 表单弹窗统一使用 `FormDialog`（Astryx `Dialog` + `DialogHeader`），删除确认使用 `ConfirmDialog`。
- 状态展示统一使用 `StatusBadge`（Astryx `Badge`），错误提示使用 `Banner`，成功反馈使用 `useToast`。
- 不使用 Ant Design 组件；新增样式仅用于布局兜底（CSS 变量取自 Astryx 主题）。

## 验证方式

```bash
cd web-astryx
npm run test    # Vitest
npm run build   # tsc -b && vite build
npm run dev     # http://localhost:3200
```

后端：

```bash
cd backend
mvn spring-boot:run   # http://localhost:8080，依赖 MySQL 3306 与 Redis 6379
```

## 约束遵守

- 未修改 `frontend/`、`web-reui/` 任何文件。
- 未新增/修改后端接口与 Flyway 脚本。
- 新前端独立依赖、独立端口、独立构建与测试。
