# devinsight → 轻量 MES 工单与批次追溯（改造说明）

**分支**：`mes-trace`（从 main 拉出，主干不动）
**改造目标**：把通用任务管理系统改成半导体轻量 MES 批次追溯系统。

## 现有骨架（沿用）

- Express 5 + Prisma + SQLite 后端、React 19 + Vite + TailwindCSS 前端
- JWT 认证 / 任务 / 标签 / 分页搜索 / Docker 部署
- 重构：`src/lib/prisma.ts`（支持 `DATABASE_URL` 切换库）、`src/app.ts`（可测试的应用工厂，`server.ts` 仅负责监听）

## 改造点（M4，已完成）

- [x] **Lot/Batch 主数据**：`Lot` 模型（lotNo 唯一、productCode/productName、waferCount、currentStage、status、priority、holdReason、releasedBy），创建时自动投入首道工序并写入 CREATE 记录
- [x] **工序 Flow**：`ProcessStep` 主数据（LITH 光刻 → ETCH 刻蚀 → FILM 薄膜 → CMP → METRO 量测），`ensureProcessFlow` 幂等初始化
- [x] **报工与 WIP 看板**：`POST /lots/:id/report` 校验当前工序（禁止跳站）、校验投入/良品数量、自动流转下一道工序，末道完工置 COMPLETED；`GET /wip` 按工序聚合在制批次数/片数、停线数、卡滞批次（超过 `WIP_STUCK_HOURS`，默认 24h）、完工平均 Cycle Time
- [x] **Recipe 参数记录**：`RecipeParam` 每批次每工序 Recipe 参数快照（报工时传入 `recipeParams` + `recipeId`），追溯报表与独立接口可查
- [x] **异常停线/放行**：`hold`（ACTIVE→ON_HOLD，停线期间禁止报工）/ `release`（ON_HOLD→ACTIVE，记录 releasedBy）/ `scrap`（→SCRAPPED），全部写事件记录
- [x] **全链路追溯报表**：`GET /lots/:id/trace` 返回批次摘要、五道工序状态（DONE/CURRENT/PENDING）、每工序报工与 Recipe 参数、完整事件时间线、停线次数、Cycle Time
- [x] **前端页面**：登录后 Header「MES 追溯」进入 `MesBoard`（WIP 看板、新建批次、报工/停线/放行/报废、全链路追溯报表）
- [x] **RBAC 角色权限（M6）**：`User.role`（ADMIN/ENGINEER/OPERATOR，默认 OPERATOR）+ `requireRole` 中间件；停线/放行/报废限 ENGINEER/ADMIN（403）；JWT 与登录/注册响应携带 role；seed 新增 engineer/operator 演示账号；前端按角色隐藏操作并显示角色标识
- [x] **良率分析（M6）**：`GET /api/mes/yield?productCode=&from=&to=` 按工序/产品聚合良率、报废数、Top 损失工序；追溯摘要新增 `reportedQty/reportedGoodQty/scrapQty/yieldPercent`
- [x] **追溯 CSV 导出（M6）**：`GET /api/mes/lots/:id/trace?format=csv` 返回 `text/csv` 附件（RECORD 时间线 + RECIPE_PARAM 参数行，UTF-8 BOM）
- [x] **测试基线修复（M6）**：`vitest.config.ts` 设置 `hookTimeout=60000`，修复 `prisma db push` 初始化超时导致 `mes.test.ts` 被跳过的问题

## 数据模型（Prisma）

`ProcessStep` / `Lot` / `LotRecord` / `RecipeParam` + `LotStatus(ACTIVE, ON_HOLD, COMPLETED, SCRAPPED)`；`User.role`（默认 `OPERATOR`）
迁移：`prisma/migrations/20261228100000_add_mes/migration.sql`、`prisma/migrations/20261230000000_add_user_role/migration.sql`
`datasource url` 改为 `env("DATABASE_URL")`；本地 `backend/.env` 配置 `DATABASE_URL="file:./devinsight.db"`（`.env.example` 已同步）。

## 新增 API（均需 JWT，挂在 `/api/mes`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/steps` | 工序 Flow 列表（首次访问自动初始化为 5 道标准工序） |
| GET | `/lots?status=&stage=&search=&page=&limit=` | 批次列表 |
| POST | `/lots` | 新建批次（自动投首道工序） |
| GET | `/lots/:id` | 批次详情（含记录、Recipe 参数、当前工序） |
| POST | `/lots/:id/report` | 报工并流转下一工序（`stepCode` 必须等于当前工序） |
| POST | `/lots/:id/hold` / `release` / `scrap` | 停线 / 放行 / 报废（需 ENGINEER/ADMIN，OPERATOR 403） |
| GET | `/lots/:id/trace` | 全链路追溯报表（`?format=csv` 导出 CSV） |
| GET | `/lots/:id/recipe-params` | 批次 Recipe 参数记录 |
| GET | `/yield?productCode=&from=&to=` | 良率分析（summary / topLossStep / byStep / byProduct） |
| GET | `/wip` | WIP 看板 + Cycle Time + 卡滞分析 |

## 测试

`cd backend && npx vitest run` → 17 passed（原有 5 + `src/tests/mes.test.ts` 12 个集成测试，使用临时 SQLite 库 `prisma db push`；`vitest.config.ts` 设置 `hookTimeout=60000`）。
前端 `cd frontend && npm run build` 通过。
> 变更 schema 后需执行 `npx prisma generate` 重新生成客户端。

## 文档

- 架构设计（总体架构、ER 图、工艺路线、批次状态机、报工时序、WIP 计算）：[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- 操作与异常处置 SOP（建批投产、报工、停线/放行、报废、追溯与 WIP 巡检）：[docs/SOP.md](./docs/SOP.md)

## 命中 JD

「工单、工序、报工、追溯、Lot 流转异常、派工卡滞、WIP / Cycle Time 分析」。

## 底线声明

MES 流程与批次数据均为模拟生产数据，不代表真实晶圆厂经历。
