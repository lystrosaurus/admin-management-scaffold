# web-astryx — Admin Management Scaffold（Astryx 版前端）

> **状态：已冻结（实验态，不再维护）**
>
> 本目录是 Astryx 组件体系下的后台 UI 实验版本，用于验证非 Ant Design 组件栈的可行性。
> 项目已确认 **`frontend/`（Ant Design 版）是唯一目标前端**，因此：
>
> - 代码保留在仓库中作为参考实现，**不删除**；
> - 不再投入功能开发与后端契约演进（后端契约变更后，本目录可能与实际接口不一致）；
> - 缺陷修复、测试与构建验证不再覆盖本目录；
> - 若后续需要复用，请以 `frontend/` + `backend/` 的当前契约为准重新对齐。
>
> 设计记录见 [`docs/astryx-frontend-design.md`](../docs/astryx-frontend-design.md) 与 [`docs/astryx-ui-audit/`](../docs/astryx-ui-audit/)。

## 定位

- 目标：在不改变后端契约的前提下，验证 Astryx 组件体系能否承载后台管理页面（表格、表单、树、弹窗、权限门控）。
- 非目标：生产交付、与 `frontend/` 并存维护、多端共用抽象。

## 运行（仅供参考，已不在维护范围）

```bash
npm install
npm run dev
npm run build
npm run test
```

依赖版本与接口契约停留在冻结时点，如需运行请先对照 `backend/` 当前 DTO 自行校准。
