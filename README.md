# TaskManager - 任务管理系统

一个功能完整的全栈任务管理系统，采用现代化技术栈构建，适合个人和团队使用。

## 技术栈

### 后端
- **框架**: Node.js + Express 5.x
- **语言**: TypeScript
- **ORM**: Prisma 6.x
- **数据库**: SQLite
- **认证**: JWT + bcryptjs
- **验证**: Zod
- **测试**: Vitest + supertest

### 前端
- **框架**: React 19 + TypeScript
- **构建工具**: Vite 6.x
- **样式**: TailwindCSS 3.x
- **图标**: Lucide React
- **状态管理**: Context API
- **通知**: react-hot-toast

## 功能特性

### 用户认证
- ✅ 用户注册（邮箱、密码、用户名）
- ✅ 用户登录/退出
- ✅ JWT 令牌验证
- ✅ 密码加密存储

### 任务管理
- ✅ 创建、编辑、删除任务
- ✅ 任务状态管理（待处理/进行中/已完成）
- ✅ 任务优先级（低/中/高）
- ✅ 截止日期设置
- ✅ 任务完成状态切换
- ✅ 过期任务标识

### 搜索与排序
- ✅ 按标题/描述搜索任务
- ✅ 按创建时间排序
- ✅ 按截止日期排序
- ✅ 按优先级排序
- ✅ 按状态排序

### 标签管理
- ✅ 创建自定义标签
- ✅ 选择标签颜色
- ✅ 删除标签
- ✅ 任务关联标签
- ✅ 标签用户隔离（每个用户只能看到自己的标签）

### 数据统计
- ✅ 总任务数统计
- ✅ 各状态任务数量统计

### 筛选与分页
- ✅ 按状态筛选任务
- ✅ 分页展示任务列表

### 用户体验
- ✅ Toast 通知系统
- ✅ 自定义确认模态框
- ✅ 错误边界处理
- ✅ 加载骨架动画
- ✅ 响应式设计
- ✅ 深色模式切换

### 工程化
- ✅ Docker 容器化部署
- ✅ 后端集成测试
- ✅ 环境变量配置模板

## 项目结构

```
devinsight/
├── backend/                    # 后端服务
│   ├── src/
│   │   ├── middleware/         # 中间件
│   │   │   └── auth.ts         # 认证中间件
│   │   ├── routes/             # API 路由
│   │   │   ├── auth.ts         # 用户认证路由
│   │   │   ├── tasks.ts        # 任务管理路由
│   │   │   └── tags.ts         # 标签管理路由
│   │   ├── schemas/            # Zod 验证模式
│   │   │   └── index.ts
│   │   ├── tests/              # 测试文件
│   │   │   ├── auth.test.ts    # 认证测试
│   │   │   └── tasks.test.ts   # 任务测试
│   │   ├── server.ts           # 服务器入口
│   │   ├── seed.ts             # 测试数据种子
│   │   └── fix-password.ts     # 密码修复脚本
│   ├── prisma/                 # Prisma 配置
│   │   └── schema.prisma       # 数据库模型
│   ├── .env                    # 环境变量
│   ├── .env.example            # 环境变量模板
│   ├── Dockerfile              # Docker 配置
│   └── package.json
├── frontend/                   # 前端应用
│   ├── src/
│   │   ├── components/         # UI 组件
│   │   │   ├── Header.tsx      # 头部导航（含深色模式切换）
│   │   │   ├── TaskCard.tsx    # 任务卡片
│   │   │   ├── TaskForm.tsx    # 创建任务表单
│   │   │   ├── TagList.tsx     # 标签列表
│   │   │   ├── ConfirmModal.tsx # 确认模态框
│   │   │   └── ErrorBoundary.tsx # 错误边界
│   │   ├── context/            # 状态管理
│   │   │   ├── AuthContext.tsx # 认证上下文
│   │   │   └── ThemeContext.tsx # 主题上下文（深色模式）
│   │   ├── pages/              # 页面
│   │   │   ├── Login.tsx       # 登录页面
│   │   │   ├── Register.tsx    # 注册页面
│   │   │   └── Dashboard.tsx   # 仪表盘页面
│   │   ├── api/                # API 调用
│   │   │   └── index.ts
│   │   ├── types/              # TypeScript 类型
│   │   │   └── index.ts
│   │   └── App.tsx             # 应用入口
│   ├── postcss.config.js       # PostCSS 配置
│   ├── tailwind.config.js      # TailwindCSS 配置
│   ├── nginx.conf              # Nginx 配置（Docker）
│   ├── Dockerfile              # Docker 配置
│   └── package.json
├── docker-compose.yml          # Docker Compose 配置
└── README.md
```

## 快速开始

### 环境要求
- Node.js >= 20.x
- npm >= 10.x
- Docker（可选，用于容器化部署）

### 安装依赖

```bash
# 安装后端依赖
cd backend
npm install

# 安装前端依赖
cd ../frontend
npm install
```

### 数据库设置

```bash
# 生成 Prisma 客户端
cd backend
npx prisma generate

# 运行数据库迁移
npx prisma migrate dev --name init
```

### 添加测试数据

```bash
cd backend
npx tsx src/seed.ts
```

运行 seed.ts 添加测试数据后，使用默认测试账户登录（详见 seed.ts）

### 启动应用

#### 方法一：使用启动脚本（推荐）

双击运行 `start.bat` 或在 PowerShell 中运行：

```powershell
.\start.ps1
```

启动程序提供以下选项：
- [1] 开发模式（前后端同时启动）
- [2] 仅启动后端服务
- [3] 仅启动前端服务
- [4] Docker 容器化部署
- [5] 安装依赖
- [6] 运行测试

#### 方法二：手动启动

```bash
# 启动后端服务（端口 5000）
cd backend
npm run dev

# 启动前端应用（端口 5173）
cd ../frontend
npm run dev
```

访问 http://localhost:5173 即可使用应用。

#### 环境检查

运行 `check.bat` 检查环境是否满足要求：

```bash
.\check.bat
```

#### 一键安装

首次使用可运行 `install.bat` 一键安装所有依赖：

```bash
.\install.bat
```

## Docker 部署

### 启动 Docker 容器

```bash
# 在项目根目录运行
docker-compose up -d --build
```

- 前端访问：http://localhost:3000
- 后端 API：http://localhost:5000

### 停止容器

```bash
docker-compose down
```

## API 文档

### 认证接口

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/auth/register | 用户注册 |
| POST | /api/auth/login | 用户登录 |

### 任务接口

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/tasks | 获取任务列表（支持搜索、排序、分页） |
| GET | /api/tasks/:id | 获取单个任务 |
| POST | /api/tasks | 创建任务 |
| PUT | /api/tasks/:id | 更新任务 |
| DELETE | /api/tasks/:id | 删除任务 |

#### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| status | string | 按状态筛选（PENDING/IN_PROGRESS/COMPLETED） |
| priority | string | 按优先级筛选（LOW/MEDIUM/HIGH） |
| search | string | 搜索关键词（标题或描述） |
| sortBy | string | 排序字段（createdAt/dueDate/priority/status） |
| sortOrder | string | 排序方向（asc/desc） |
| page | number | 页码（默认 1） |
| limit | number | 每页数量（默认 10） |

### 标签接口

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/tags | 获取标签列表（当前用户） |
| POST | /api/tags | 创建标签 |
| PUT | /api/tags/:id | 更新标签 |
| DELETE | /api/tags/:id | 删除标签 |

## 环境变量

### 后端 `.env` 文件配置

```env
JWT_SECRET=your-strong-secret-key-here
```

### 前端环境变量

前端开发环境通过 Vite 代理配置连接后端，无需额外环境变量。生产环境可配置 `VITE_API_URL`。

### 创建环境变量模板

```bash
# 从模板创建
cp backend/.env.example backend/.env
```

## 运行测试

```bash
# 运行后端测试
cd backend
npm run test

# 运行测试并监听变化
npm run test:watch
```

## 构建生产版本

```bash
# 构建后端
cd backend
npm run build
npm start

# 构建前端
cd ../frontend
npm run build
```

## 项目亮点

1. **安全性**: JWT 认证、密码加密、输入验证、API 认证中间件、标签用户隔离
2. **用户体验**: Toast 通知、确认模态框、加载骨架、错误边界、深色模式
3. **搜索排序**: 支持多维度搜索和排序，提升任务查找效率
4. **代码质量**: TypeScript 类型安全、Zod 验证、模块化结构
5. **响应式设计**: 适配桌面和移动端
6. **Docker 支持**: 一键容器化部署
7. **测试覆盖**: 后端集成测试
8. **现代化技术**: 最新版本的 React、Express、Vite、TailwindCSS

## 许可证

MIT License
