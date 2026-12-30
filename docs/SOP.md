# devinsight（mes-trace）轻量 MES 批次追溯 SOP

> 适用对象：MES 值班/工艺工程师/演示操作人。批次、工序、Recipe 参数均为模拟数据，不代表真实产线。

## 0. 环境准备与启动

```powershell
# 1. 后端
cd e:\project\fab-suite\devinsight\backend
npx prisma generate
npx prisma migrate deploy        # 或 npx prisma db push（本地开发）
npx tsx src/seed.ts              # 可选：写入测试用户 + 工序 + 示例批次
npm run dev                      # http://localhost:5000

# 2. 前端
cd e:\project\fab-suite\devinsight\frontend
npm run dev                      # http://localhost:5173（/api 代理到 :5000）
```

- 示例账号（执行 seed 后，密码均为 `password123`）：
  - `test@example.com`（ADMIN 管理员）
  - `engineer@example.com`（ENGINEER 工艺工程师）
  - `operator@example.com`（OPERATOR 产线作业员，可建批/报工，不可停线/放行/报废）
- 数据库地址由 `backend/.env` 的 `DATABASE_URL` 控制（默认 `file:./devinsight.db`）
- 角色迁移：`prisma/migrations/20261230000000_add_user_role/migration.sql`（`User.role` 默认 `OPERATOR`）；已有老库执行 `npx prisma migrate deploy` 或 `npx prisma db push`
- 卡滞阈值：环境变量 `WIP_STUCK_HOURS`，默认 `24` 小时

---

## SOP-01 登录与进入 MES 看板

1. 浏览器打开 http://localhost:5173 并登录。
2. 在任务看板 Header 点击 **MES 追溯**，进入 `MesBoard`。
3. 检查 WIP 看板：
   - 在制批次数 / 在制片数 / 停线批次 / 卡滞批次 / 平均 Cycle Time 五张指标卡；
   - 五列工序看板（光刻→刻蚀→薄膜→CMP→量测），每列显示批次数、片数、标准工时与批次卡片（Lot 号、产品、片数、停留时长、卡滞标记、状态）。
4. 若页面提示获取失败：检查后端 `:5000` 是否启动、前端代理配置 `vite.config.ts` 的 `/api → http://localhost:5000`、以及 `prisma migrate deploy` 是否已执行。

---

## SOP-02 新建 Lot 批次并投产

1. 在「新建 Lot 批次」表单填写：
   - Lot 编号（必填且全局唯一，如 `LOT-20261228-003`）
   - 产品代码（如 `CIS-5MP`）
   - 产品名称（如 `图像传感器 500 万像素`）
   - 片数（1–100，默认 25）
2. 点击 **创建并投产**。
3. **预期**：
   - HTTP 201；批次 `status=ACTIVE`、`currentStage=LITH`（光刻）；
   - 自动写入一条 `CREATE` 事件记录（comment：批次创建，投产至首道工序 光刻）；
   - WIP 看板「光刻」列出现该 Lot。
4. 异常处理：

| 现象 | 原因 | 处置 |
|---|---|---|
| 409 `Lot 编号 XXX 已存在` | Lot 号重复 | 更换 Lot 号或查询已有批次 |
| 400 校验错误 | lotNo/产品字段为空或片数非法 | 补全必填项与合法片数 |
| 页面无数据 | 未登录/Token 过期 | 重新登录 |

---

## SOP-03 报工（工序流转，禁止跳站）

```mermaid
flowchart TD
    A["选择 ACTIVE 批次 → 点击「报工」"] --> B["填写操作员 / 设备编号 / 良品片数 / 备注"]
    B --> C{"批次状态是否 ACTIVE?"}
    C -- ON_HOLD --> C1["409：已停线，先按 SOP-04 放行"]
    C -- COMPLETED/SCRAPPED --> C2["409：不可报工"]
    C -- 是 --> D{"良品片数 ≤ 投入片数?"}
    D -- 否 --> D1["400：数量不合法"]
    D -- 是 --> E["校验报工工序 = 当前工序<br/>（不一致返回 409 禁止跳站）"]
    E --> F["事务：写 REPORT 记录 + Recipe 参数快照 + 流转下一工序"]
    F --> G{"是否末道 METRO?"}
    G -- 是 --> H["批次状态 COMPLETED，Cycle Time 可统计"]
    G -- 否 --> I["currentStage 更新为下一工序，WIP 列随之移动"]
```

**操作步骤**：

1. 在批次列表找到目标 `ACTIVE` 批次，点击 **报工**。
2. 依次输入：报工操作员（默认 `作业员-A`）、设备编号（默认 `EQ-01`）、良品片数（默认等于投入片数）、备注。
3. **预期**：提示「批次 XXX 报工成功」；WIP 看板中该批次从当前工序列移动到下一列；末道报工完成后批次状态变为 `COMPLETED` 并从 WIP 看板移除（`/api/mes/lots?status=COMPLETED` 可查）。
4. 接口方式（便于排查）：
   ```powershell
   $token = "<登录返回的 JWT>"
   curl.exe -X POST http://localhost:5000/api/mes/lots/1/report ^
     -H "Authorization: Bearer $token" -H "Content-Type: application/json" ^
     -d "{\"operator\":\"作业员-A\",\"equipmentCode\":\"LITH-01\",\"quantity\":25,\"goodQty\":24,\"recipeId\":\"RCP-LITH-STD\",\"recipeParams\":[{\"name\":\"exposureEnergy\",\"value\":\"28mJ/cm2\"}]}"
   ```
5. **规则说明**：
   - `stepCode` 省略时默认当前工序；显式传入且与 `currentStage` 不一致 → `409 报工工序不匹配…（禁止跳站）`；
   - `quantity` 省略默认批次 `waferCount`；`goodQty` 省略默认等于 `quantity`；校验 `0 ≤ goodQty ≤ quantity ≤ waferCount`，否则 400；
   - Recipe 参数快照写入 `RecipeParam`，`recipeId` 默认 `RCP-{当前工序}-STD`；
   - 不存在回退工序（如需返工，应通过停线/放行与工艺流程变更管理，不由本接口处理）。

---

## SOP-04 异常停线 / 放行

### 停线（Hold）

1. 对 `ACTIVE` 批次点击 **停线**，输入停线原因（如「CD 量测超上限」）。
2. **预期**：批次 `status=ON_HOLD`、`holdReason` 写入原因，写 `HOLD` 记录；WIP 看板批次卡片显示 `ON_HOLD`；停线期间报工一律返回 409。
3. **权限要求**：停线/放行/报废需 `ENGINEER` 或 `ADMIN` 角色；`OPERATOR` 调用返回 `403 权限不足：需要角色 ENGINEER / ADMIN，当前角色 OPERATOR`（页面会按角色隐藏按钮）。

### 放行（Release）

1. 对 `ON_HOLD` 批次点击 **放行**，输入放行说明（如「复测 OK，放行」）。
2. **预期**：批次 `status=ACTIVE`、`holdReason` 清空、`releasedBy` 记录放行人，写 `RELEASE` 记录；批次恢复可报工。

| 错误 | 原因 | 处置 |
|---|---|---|
| 409 `批次 XXX 已处于停线状态` | 重复停线 | 无需操作 |
| 409 `批次状态为 COMPLETED/SCRAPPED，不可停线` | 已完结批次 | 不可停线 |
| 409 `批次状态为 ACTIVE，无需放行` | 对未停线批次放行 | 无需操作 |

---

## SOP-05 报废（Scrap）

1. 对 `ACTIVE` 或 `ON_HOLD` 批次点击 **报废**，输入报废原因（如「整批良率不达标」）。
2. **预期**：批次 `status=SCRAPPED`，写 `SCRAP` 记录（quantity=waferCount、goodQty=0）；WIP 看板移除；后续报工 409。
3. 已 `COMPLETED` / `SCRAPPED` 的批次不可报废（409 `批次状态为 ...，不可报废`）。

---

## SOP-06 全链路追溯与 WIP 巡检

1. 在批次列表点击任意批次 **追溯**，下方展开「全链路追溯报表」：
   - 摘要卡：产品、状态/当前工序、停线次数/Recipe 参数数、Cycle Time（小时）；
   - 五道工序进度：`DONE / CURRENT / PENDING`，显示操作员、良品/投入片数、该工序 Recipe 参数；
   - 事件时间线：CREATE / REPORT / HOLD / RELEASE / SCRAP 全过程（时间、工序、操作员、设备、数量、备注）。
2. 接口查询：
   ```powershell
   curl.exe -s -H "Authorization: Bearer $token" http://localhost:5000/api/mes/lots/1/trace
   curl.exe -s -H "Authorization: Bearer $token" "http://localhost:5000/api/mes/lots/1/trace?format=csv" -o trace-LOT-1.csv
   curl.exe -s -H "Authorization: Bearer $token" http://localhost:5000/api/mes/lots/1/recipe-params
   curl.exe -s -H "Authorization: Bearer $token" http://localhost:5000/api/mes/wip
   curl.exe -s -H "Authorization: Bearer $token" "http://localhost:5000/api/mes/yield?productCode=CIS-5MP"
   ```
   **追溯摘要**新增良率字段：`reportedQty`、`reportedGoodQty`、`scrapQty`、`yieldPercent`；`?format=csv` 以附件返回 `trace-<lotNo>.csv`（含 `RECORD` 时间线与 `RECIPE_PARAM` 参数行，带 UTF-8 BOM 可直接被 Excel 打开）。
3. **WIP 巡检判据**（每班）：
   - 无 `isStuck=true` 批次（停留超过 `WIP_STUCK_HOURS`），若有则排查卡滞原因（设备/工艺/物料）；
   - 所有 `ON_HOLD` 批次有明确 `holdReason`，且已指定责任人跟进放行或报废；
   - 关注各工序在制批次数是否均衡，识别瓶颈工序（标准工时 60min 的 FILM 易堆积）；
   - 平均 Cycle Time 异常升高时，结合追溯时间线定位耗时最长工序。

---

## SOP-07 良率分析与角色权限（M6）

### 7.1 良率分析查询

```powershell
curl.exe -s -H "Authorization: Bearer $token" "http://localhost:5000/api/mes/yield?productCode=CIS-5MP&from=2026-12-01&to=2026-12-31"
```

**预期响应字段**：

| 字段 | 含义 |
|---|---|
| `summary.yieldPercent` | 总体良率 = Σ goodQty / Σ quantity × 100（仅 REPORT 记录） |
| `summary.scrapQty` | Σ(quantity - goodQty) |
| `summary.scrappedLots / scrappedWafers` | 状态为 SCRAPPED 的批次数与片数 |
| `byStep[]` | 各工序 `reportCount / inputQty / goodQty / scrapQty / yieldPercent` |
| `topLossStep` | 投入 > 0 的工序中良率最低者（无回报时为 `null`） |
| `byProduct[]` | 各产品批次/完工/报废/停线数与良率 |

**判据**：`from/to` 非法日期返回 400；`yieldPercent` 为 `null` 表示该维度暂无报工数据；`topLossStep` 与 `byStep` 中最低良率工序一致。

### 7.2 角色权限（RBAC）

| 角色 | 获取方式 | 可执行操作 |
|---|---|---|
| ADMIN | seed 的 `test@example.com` | 全部（含停线/放行/报废） |
| ENGINEER | seed 的 `engineer@example.com` 或管理员改库提升 | 查询、建批、报工、停线、放行、报废 |
| OPERATOR | 新注册用户默认角色 | 查询、建批、报工（停线/放行/报废 403） |

**处置步骤**：

1. 用 `operator@example.com` 登录后进入 `MesBoard`：标题旁显示「当前角色：产线作业员」，批次行的「停线 / 放行 / 报废」按钮隐藏，仅保留「报工 / 追溯」。
2. 直接调用越权接口验证：停线/放行/报废返回 403（见上图错误文案）。
3. 需要提升某用户权限：
   ```powershell
   cd e:\project\fab-suite\devinsight\backend
   npx prisma studio     # 在 User 表将 role 改为 ENGINEER / ADMIN，随后该用户需重新登录
   ```
   > 角色写入 JWT；修改角色后必须重新登录获取新令牌，否则旧令牌仍按旧角色校验。

### 7.3 常见异常

| 现象 | 原因 | 处置 |
|---|---|---|
| `403 权限不足：需要角色 ENGINEER / ADMIN` | 当前令牌角色为 OPERATOR | 使用工程师账号，或改库提升角色后重新登录 |
| 前端未显示停线按钮但接口可调用 | localStorage 里缓存了旧的用户信息（无 role 字段） | 退出重新登录刷新 user.role |
| `/api/mes/yield` 返回 400 `非法 from 日期` | 日期不是合法 ISO 字符串 | 使用 `2026-12-01` 或完整 ISO 时间 |
| 追溯 CSV 中文乱码 | 下载器未按 UTF-8 解析 | CSV 已带 BOM，使用 Excel 直接打开或显式指定 UTF-8 |

---

## SOP-08 值班检查清单与交接

- [ ] 登录与 WIP 看板加载正常，无接口报错；标题旁显示当前角色
- [ ] 所有 `ACTIVE` 批次当前工序正确，无跳站报工异常
- [ ] 所有 `ON_HOLD` 批次有停线原因与处置计划
- [ ] 无卡滞批次，或卡滞批次已登记原因与升级
- [ ] 完工批次可查追溯报表，Recipe 参数快照完整（含 `yieldPercent`）
- [ ] 本班良率分析已查看（`/api/mes/yield`），`topLossStep` 已与工艺确认
- [ ] 停线/放行/报废操作均由 ENGINEER/ADMIN 角色执行
- [ ] 本班新建/报工/停线/放行/报废操作均有记录可追溯

### 交接记录模板

```
日期/班次：        值班人：
WIP：总数    片数    停线    卡滞    平均CycleTime
异常批次：         （Lot号 / 当前工序 / 状态 / 原因 / 处置进展）
本班操作：         （报工/停线/放行/报废关键批次）
遗留事项与升级：
```
