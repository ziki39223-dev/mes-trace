# devinsight（mes-trace 分支）轻量 MES 工单与批次追溯 — 架构设计

> 在 DevInsight（Express 5 + Prisma + SQLite / React 19 + Vite）任务管理骨架上，扩展轻量 MES 批次追溯能力。
> 工艺路线与批次数据均为模拟数据，不代表真实晶圆厂生产系统。

## 1. 能力范围

| 能力 | 实现位置 | 说明 |
|---|---|---|
| Lot / Batch 主数据 | `backend/src/routes/mes.ts`、`backend/prisma/schema.prisma::Lot` | 自动编号/产品/片数/优先级/当前工序/状态/停线原因/放行人 |
| 工序 Flow | `ProcessStep`、`services/mesService.ts::DEFAULT_PROCESS_FLOW` | 光刻 → 刻蚀 → 薄膜 → CMP → 量测（标准工时 45/40/60/30/25 min），首次访问幂等初始化 |
| 报工与工序流转 | `POST /api/mes/lots/:id/report` | 校验当前工序禁止跳站、校验数量、事务写报工记录 + Recipe 参数 + 流转下一工序 |
| Recipe 参数记录 | `RecipeParam` | 每批次每工序的 `recipeId + paramName/paramValue` 快照 |
| 异常停线/放行/报废 | `hold` / `release` / `scrap` | 记录 `LotRecord` 事件时间线 |
| WIP 看板 / Cycle Time | `GET /api/mes/wip` | 按工序聚合在制批次/片数、停线数、卡滞批次（超 `WIP_STUCK_HOURS` 默认 24h）、完工平均 Cycle Time |
| 全链路追溯报表 | `GET /api/mes/lots/:id/trace` | 批次摘要（含 `yieldPercent/reportedQty/reportedGoodQty/scrapQty`）+ 五道工序状态 + 报工/Recipe 参数 + 全量事件时间线；`?format=csv` 导出 CSV |
| 良率分析（M6） | `GET /api/mes/yield` | 按工序/产品聚合良率、报废数、Top 损失工序，支持 `productCode/from/to` 过滤 |
| 角色权限 RBAC（M6） | `User.role`、`middleware/auth.ts::requireRole` | ADMIN / ENGINEER / OPERATOR；停线/放行/报废限 ENGINEER/ADMIN，越权 403 |
| 前端看板 | `frontend/src/pages/MesBoard.tsx` | 登录后 Header「MES 追溯」进入：WIP 看板、新建批次、批次操作、追溯报表（含良率展示、按角色隐藏操作按钮、角色标识） |
| 认证与隔离 | `middleware/auth.ts` | JWT Bearer（payload 含 `role`）；所有 MES 数据按 `req.user.userId` 隔离，越权 403 |

原有任务/标签/注册登录能力保留，路由拆分：`src/app.ts`（可测试 Express 应用）与 `src/server.ts`（仅 listen）。

## 2. 总体架构

```mermaid
flowchart LR
    subgraph FE["React 19 + Vite 前端 :5173"]
        LOGIN["Login / Register"]
        DASH["Dashboard 任务看板"]
        MES["MesBoard<br/>WIP 看板 / 批次操作 / 全链路追溯"]
        AXIOS["axios api 实例<br/>自动注入 Bearer Token"]
    end

    subgraph BE["Express 5 后端 :5000"]
        APP["src/app.ts<br/>CORS + JSON + 路由挂载"]
        AUTH["middleware/auth.ts<br/>JWT 校验 → req.user{userId,email,role}<br/>requireRole('ENGINEER','ADMIN')"]
        R_AUTH["routes/auth.ts"]
        R_TASK["routes/tasks.ts"]
        R_TAG["routes/tags.ts"]
        R_MES["routes/mes.ts"]
        SVC["services/mesService.ts<br/>流程初始化 / 工序计算 / 时长与卡滞阈值"]
        PRISMA["src/lib/prisma.ts<br/>PrismaClient（DATABASE_URL 可切换）"]
    end

    DB[("SQLite<br/>devinsight.db / 测试临时库")]

    LOGIN --> AXIOS
    DASH --> AXIOS
    MES --> AXIOS
    AXIOS -- "/api 代理（vite proxy → :5000）" --> APP
    APP --> R_AUTH
    APP --> R_TASK
    APP --> R_TAG
    APP --> R_MES
    R_TASK --> AUTH
    R_TAG --> AUTH
    R_MES --> AUTH
    R_MES --> SVC
    R_MES --> PRISMA
    R_AUTH --> PRISMA
    R_TASK --> PRISMA
    R_TAG --> PRISMA
    PRISMA --> DB
```

### 后端文件职责

| 文件 | 职责 |
|---|---|
| `src/app.ts` | 构建 Express 应用、挂载 `/api/auth`、`/api/tasks`、`/api/tags`、`/api/mes` |
| `src/server.ts` | 读取 `PORT`（默认 5000）并监听 |
| `src/lib/prisma.ts` | `new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL \|\| 'file:./devinsight.db' } } })` |
| `src/routes/mes.ts` | MES 全部 REST 接口、鉴权隔离、事务、状态校验 |
| `src/schemas/mes.ts` | zod 入参校验（创建批次、报工、停线、放行、报废） |
| `src/services/mesService.ts` | `DEFAULT_PROCESS_FLOW`、`ensureProcessFlow`、`nextStepOf`、`stepOf`、`hoursBetween`、`wipStuckHours` |
| `src/seed.ts` | 原任务种子 + `seedMesData`（工序主数据与 2 个示例批次，幂等）+ RBAC 演示账号（ADMIN / ENGINEER / OPERATOR） |
| `src/middleware/auth.ts` | `authenticateToken`（JWT → `req.user`，缺省角色 OPERATOR）、`requireRole(...roles)` 角色校验（403） |

## 3. 数据模型（ER）

```mermaid
erDiagram
    USER ||--o{ LOT : owns
    USER ||--o{ TASK : owns
    USER ||--o{ TAG : owns
    LOT ||--o{ LOT_RECORD : has
    LOT ||--o{ RECIPE_PARAM : snapshots

    USER {
        int id PK
        string email UK
        string password
        string name
        string role "ADMIN/ENGINEER/OPERATOR，默认 OPERATOR"
        datetime createdAt
    }
    PROCESS_STEP {
        int id PK
        string code UK "LITH/ETCH/FILM/CMP/METRO"
        string name "光刻/刻蚀/薄膜/CMP/量测"
        int sequence UK "1..5"
        string description
        int standardTimeMin
    }
    LOT {
        int id PK
        string lotNo UK
        string productCode
        string productName
        int waferCount "默认 25"
        string currentStage "当前工序 code"
        enum status "ACTIVE/ON_HOLD/COMPLETED/SCRAPPED"
        int priority "1..5，越小越优先"
        string holdReason
        string releasedBy
        int userId FK
        datetime createdAt
        datetime updatedAt
    }
    LOT_RECORD {
        int id PK
        int lotId FK
        string stepCode
        string stepName
        string action "CREATE/REPORT/HOLD/RELEASE/SCRAP"
        string operator
        string equipmentCode
        int quantity
        int goodQty
        string comment
        datetime createdAt
    }
    RECIPE_PARAM {
        int id PK
        int lotId FK
        string stepCode
        string recipeId "默认 RCP-工序-STD"
        string paramName
        string paramValue
        datetime createdAt
    }
```

说明：`ProcessStep` 是全局工序主数据（不按用户隔离）；`Lot` 必须归属创建用户，所有查询/操作校验归属。

## 4. 工艺路线与批次状态机

```mermaid
flowchart LR
    LITH["1 光刻 LITH<br/>standard 45min"] --> ETCH["2 刻蚀 ETCH<br/>40min"]
    ETCH --> FILM["3 薄膜 FILM<br/>60min"]
    FILM --> CMP["4 CMP CMP<br/>30min"]
    CMP --> METRO["5 量测 METRO<br/>25min"]
    METRO --> DONE["COMPLETED<br/>完工（currentStage 保持 METRO）"]
```

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: POST /lots（currentStage=LITH，写 CREATE 记录）
    ACTIVE --> ACTIVE: POST /lots/:id/report（工序推进；末道→COMPLETED）
    ACTIVE --> ON_HOLD: POST /lots/:id/hold（写 HOLD 记录）
    ON_HOLD --> ACTIVE: POST /lots/:id/release（写 RELEASE 记录，记录 releasedBy）
    ACTIVE --> SCRAPPED: POST /lots/:id/scrap（写 SCRAP 记录）
    ON_HOLD --> SCRAPPED: POST /lots/:id/scrap
    ACTIVE --> COMPLETED: 末道 METRO 报工完成
    COMPLETED --> [*]
    SCRAPPED --> [*]
    note right of ON_HOLD: 停线期间报工返回 409
    note right of ACTIVE
        hold / release / scrap 需要
        ENGINEER 或 ADMIN 角色，
        OPERATOR 调用返回 403
    end note
```

## 5. 报工时序（事务与校验）

```mermaid
sequenceDiagram
    autonumber
    participant FE as MesBoard
    participant R as routes/mes.ts
    participant SVC as mesService
    participant DB as Prisma / SQLite

    FE->>R: POST /api/mes/lots/:id/report {operator, equipmentCode, quantity, goodQty, recipeParams}
    R->>R: zod 校验 + JWT 归属校验（403）
    R->>DB: 读取 Lot（404 不存在）
    R->>R: 状态校验：ON_HOLD/COMPLETED/SCRAPPED → 409
    R->>SVC: ensureProcessFlow + stepOf(currentStage)
    R->>R: 若传 stepCode 且 ≠ currentStage → 409 禁止跳站
    R->>R: 数量校验 0 ≤ goodQty ≤ quantity ≤ waferCount，否则 400
    R->>SVC: nextStepOf(steps, currentStep)
    R->>DB: prisma.$transaction
        DB-->>R: 1) INSERT LotRecord(action=REPORT)
        DB-->>R: 2) createMany RecipeParam（recipeParams 提供时）
        DB-->>R: 3) UPDATE Lot（currentStage=nextStep.code 或 status=COMPLETED）
    R-->>FE: {lot, record, nextStep}
    FE->>FE: toast 成功 + 刷新 WIP / 批次列表
```

## 6. WIP / Cycle Time / 卡滞计算

```mermaid
flowchart TD
    A["GET /api/mes/wip"] --> B["ensureProcessFlow 取 5 道工序"]
    B --> C["查询当前用户 status in ACTIVE/ON_HOLD 的 Lot<br/>按 priority ASC, createdAt ASC"]
    C --> D["按 currentStage 分组到各工序"]
    D --> E["对每个 Lot：ageHours = now - updatedAt<br/>isStuck = ageHours > WIP_STUCK_HOURS（默认 24）"]
    B --> F["查询当前用户 COMPLETED Lot 的 createdAt/updatedAt"]
    F --> G["avgCycleTimeHours = 平均(updatedAt - createdAt)"]
    E --> H["summary: totalWipLots / totalWipWafers / onHoldLots / stuckLots / completedLots / avgCycleTimeHours"]
    G --> H
    H --> I["返回 byStage 各工序 lot 明细 + summary"]
```

### 6.1 良率分析聚合（`GET /api/mes/yield`）

```mermaid
flowchart TD
    A["GET /api/mes/yield<br/>?productCode=&from=&to="] --> B{"from/to 日期合法?"}
    B -- 否 --> B1["400 非法日期"]
    B -- 是 --> C["按 userId + 可选 productCode/createdAt 查询 Lot<br/>include 仅 action=REPORT 的记录"]
    C --> D["工序维度聚合：reportCount / inputQty / goodQty<br/>yieldPercent = good/input*100"]
    C --> E["产品维度聚合：lotCount / completedLots / scrappedLots / onHoldLots / yieldPercent"]
    D --> F["summary：lotCount / completedLots / scrappedLots / scrappedWafers<br/>inputQty / goodQty / scrapQty / yieldPercent"]
    D --> G["topLossStep：投入 > 0 中 yieldPercent 最低的工序"]
    F --> H["返回 summary + topLossStep + byStep + byProduct"]
    E --> H
    G --> H
```

## 7. 追溯报表结构（`GET /api/mes/lots/:id/trace`）

```mermaid
flowchart LR
    T["trace 响应"] --> L["lot：批次基础信息"]
    T --> S["summary：状态 / 当前工序 / 停线次数 / 记录数 / Recipe 参数数<br/>reportedQty / reportedGoodQty / scrapQty / yieldPercent / Cycle Time / 完成时间"]
    T --> ST["steps：5 道工序视图 DONE/CURRENT/PENDING + latestReport + recipeParams"]
    T --> R["records：CREATE/REPORT/HOLD/RELEASE/SCRAP 时间线"]
    T --> P["recipeParams：全量 Recipe 参数快照"]
    T --> CSV["?format=csv：text/csv 附件<br/>RECORD 行 + RECIPE_PARAM 行（UTF-8 BOM，filename=trace-<lotNo>.csv）"]
```

## 8. API 与错误约定

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/mes/steps` | 工序 Flow 列表（幂等初始化） |
| GET | `/api/mes/lots?status=&stage=&search=&page=&limit=` | 批次分页查询（带 `_count`） |
| POST | `/api/mes/lots` | 新建批次（首工序 LITH，写 CREATE 记录） |
| GET | `/api/mes/lots/:id` | 批次详情（含 `currentStep`、记录、Recipe 参数） |
| POST | `/api/mes/lots/:id/report` | 报工并推进工序（末道完工） |
| POST | `/api/mes/lots/:id/hold` | 停线（仅 ACTIVE；需 ENGINEER/ADMIN） |
| POST | `/api/mes/lots/:id/release` | 放行（仅 ON_HOLD；需 ENGINEER/ADMIN） |
| POST | `/api/mes/lots/:id/scrap` | 报废（ACTIVE / ON_HOLD，COMPLETED/SCRAPPED 拒绝；需 ENGINEER/ADMIN） |
| GET | `/api/mes/lots/:id/trace` | 全链路追溯报表（`?format=csv` 导出 CSV） |
| GET | `/api/mes/lots/:id/recipe-params` | 该批次 Recipe 参数列表 |
| GET | `/api/mes/yield?productCode=&from=&to=` | 良率分析：summary / topLossStep / byStep / byProduct；非法日期 400 |
| GET | `/api/mes/wip` | WIP 看板与 Cycle Time |

角色权限矩阵：

| 操作 | OPERATOR | ENGINEER | ADMIN |
|---|---|---|---|
| 查询（steps/lots/wip/trace/yield/recipe-params） | ✅ | ✅ | ✅ |
| 新建批次 / 报工 | ✅ | ✅ | ✅ |
| 停线 / 放行 / 报废 | ❌ 403 | ✅ | ✅ |

| 状态码 | 典型场景 |
|---|---|
| 400 | 入参校验失败（空 lotNo、数量非法、`quantity > waferCount` 等） |
| 401 / 403 | 未带/无效 JWT；访问他人批次（`403 Access denied`）；角色不足（`403 权限不足：需要角色 ENGINEER / ADMIN，当前角色 OPERATOR`） |
| 404 | 批次不存在 / 非法 id |
| 409 | Lot 编号重复；停线中报工；已完工/已报废报工；报工工序与当前工序不一致（禁止跳站）；重复停线/非停线放行；已完成/已报废再报废 |
| 500 | 数据库异常等未预期错误（日志输出） |

## 9. 测试与验证

| 测试 | 覆盖 |
|---|---|
| `src/tests/auth.test.ts`、`tasks.test.ts` | 原有认证与任务测试（保留） |
| `src/tests/mes.test.ts` | 使用临时 SQLite：`prisma db push`（`vitest.config.ts` 设置 `hookTimeout=60000` 避免初始化超时）→ 注册用户（默认 OPERATOR）→ 提升 ENGINEER 重登 → 工序初始化 → Lot 创建/重复/校验/分页 → 全流程报工+Recipe 参数+禁止跳站+完工拒绝+追溯良率与 CSV 导出 → 数量校验 → RBAC（OPERATOR 建批/报工成功、停线/放行/报废 403；ENGINEER 通过）→ 良率分析（按工序/产品、topLossStep、非法日期 400）→ 停线/放行/报废 → WIP/卡滞 → 跨用户 403 |

运行验证：
- 后端：`cd backend && npx vitest run` → 17 passed（auth 2 + tasks 3 + mes 12）
- 前端：`cd frontend && npm run build` → `tsc -b && vite build` 通过
- 迁移：`prisma/migrations/20261230000000_add_user_role/migration.sql`（User.role 默认 `OPERATOR`）

## 10. 相关文档

- 改造说明：[FAB-REFACTOR.md](../FAB-REFACTOR.md)
- 操作与异常处置 SOP：[SOP.md](./SOP.md)
- 作品集总览：[../../docs/OVERVIEW.md](../../docs/OVERVIEW.md)
