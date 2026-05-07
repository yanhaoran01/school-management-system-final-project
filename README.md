# 高校综合管理系统说明文档

## 1. 项目简介

高校综合管理系统是一套面向高校教务管理、学生管理、教师教学、学生自助与家长查询场景的综合业务平台。系统围绕学生全生命周期管理建设，覆盖学生档案、教师课程、选课、成绩、考勤、通知公告、数据分析、毕业离校、权限审计等核心业务。

项目采用前后端分离架构：前端使用 React、Vite、TypeScript 构建页面与交互，后端使用 NestJS、Prisma、PostgreSQL 提供业务接口和数据持久化能力。系统通过 JWT 登录认证、RBAC 角色权限、数据范围控制、敏感字段脱敏和审计日志，保证不同角色只能访问自己职责范围内的数据。

## 2. 项目价值

- 统一管理学生、教师、课程、成绩、考勤、通知、毕业等高校核心业务数据。
- 减少 Excel、纸质表单和人工统计带来的重复录入、数据口径不一致和流程不可追踪问题。
- 支持学生结构、成绩分布、考勤异常、毕业资格风险等数据统计分析。
- 通过角色权限、字段权限、数据范围和审计日志保护敏感信息。
- 支持本地开发、生产构建、服务器部署和 Nginx 反向代理。

## 3. 技术栈

### 3.1 前端技术

| 技术 | 作用 |
| --- | --- |
| React | 构建页面组件与交互逻辑 |
| Vite | 前端开发服务器与生产构建工具 |
| TypeScript | 提供类型检查，降低接口字段误用 |
| React Router | 实现页面路由与模块跳转 |
| Tailwind CSS | 页面样式与响应式布局 |
| Radix UI | 弹窗、下拉框、标签页等基础交互组件 |
| Recharts | 数据分析图表展示 |
| Sonner | 页面消息提示 |

### 3.2 后端技术

| 技术 | 作用 |
| --- | --- |
| NestJS | 后端模块化框架，组织控制器、服务层和业务模块 |
| Prisma | ORM 数据访问层，维护数据库模型和迁移 |
| PostgreSQL | 关系型数据库，保存系统核心业务数据 |
| JWT | 登录认证和接口身份识别 |
| Passport | 认证策略集成 |
| class-validator | 请求参数校验 |
| Helmet / Compression | 基础安全响应头和压缩优化 |
| nestjs-pino | 结构化日志记录 |
| Swagger | 自动生成接口文档 |

## 4. 核心功能

### 4.1 登录认证

- 支持账号密码登录。
- 支持登录挑战、Access Token、Refresh Token。
- 登录后返回用户角色、权限码和数据范围。
- 未登录访问受保护页面时自动跳转登录页。

### 4.2 首页工作台

- 展示学生数量、课程数量、成绩状态、考勤异常、毕业风险等关键指标。
- 为教务、学院、教师、辅导员等角色提供业务入口。
- 帮助管理人员快速掌握系统运行状态。

### 4.3 学生档案

- 支持学生列表、搜索、筛选和详情查看。
- 维护学生学号、姓名、院系、专业、班级、学籍状态、联系方式、监护人等信息。
- 学生详情聚合成绩、考勤、风险标签、奖惩、审计记录等数据。
- 支持按角色和数据范围控制学生数据可见性。

### 4.4 敏感信息保护

- 身份证号、手机号、家庭住址等字段默认脱敏。
- 只有具备 `students.sensitive.read` 权限的用户才能查看完整敏感信息。
- 用户点击查看敏感信息后，后端记录审计日志。
- 防止普通用户越权查看隐私数据。

### 4.5 教师管理

- 维护教师工号、姓名、院系、职称、联系方式等信息。
- 支持教师与课程、班级、辅导关系关联。
- 为课程管理、成绩录入、考勤管理提供基础数据。

### 4.6 课程管理

- 维护课程代码、课程名称、课程类型、学分、学时、容量、状态。
- 支持课程课表、授课教师、面向班级等关联信息。
- 为选课管理、成绩管理和考勤管理提供课程基础。

### 4.7 选课管理

- 支持选课批次、选课规则、课程容量、退课期限等配置。
- 学生选课时校验容量、课程状态、时间冲突和重复选课。
- 支持学生课表和选课结果管理。

### 4.8 成绩管理

- 支持成绩构成配置，如平时成绩、期中成绩、期末成绩、总评成绩。
- 支持教师录入、批量保存、提交审核。
- 支持教务或学院进行成绩审核、退回、发布。
- 学生端可查看已发布成绩。

### 4.9 考勤请假

- 支持课程场次创建。
- 支持动态二维码考勤。
- 支持学生签到、迟到、请假、缺勤等状态记录。
- 支持请假申请、审批和手工校正。
- 支持考勤异常统计和导出。

### 4.10 通知公告

- 支持通知创建、草稿、发布、撤回。
- 支持按范围投递通知。
- 支持阅读标记和阅读记录导出。
- 便于学校、学院、教师向不同对象发布消息。

### 4.11 数据分析

- 支持学生结构统计。
- 支持成绩分布分析。
- 支持考勤异常分析。
- 支持毕业资格风险分析。
- 将日常业务数据转化为管理决策参考。

### 4.12 毕业离校

- 支持毕业批次管理。
- 支持学分、绩点、费用、宿舍、图书、实习等检查项。
- 支持毕业资格复核、阻断项提示和离校流程节点管理。
- 帮助提前发现毕业风险。

### 4.13 权限与审计

- 支持用户管理、角色管理、权限分配。
- 支持 RBAC 角色权限模型。
- 支持数据范围控制，如全校、教务、院系、班级、教师本人、学生本人、家长绑定学生。
- 支持登录日志和关键操作审计日志。

## 5. 系统角色

| 角色 | 说明 | 典型权限 |
| --- | --- | --- |
| 超级管理员 | 系统最高权限用户 | 用户、角色、权限、所有业务数据 |
| 教务管理员 | 面向教务处的管理角色 | 课程、成绩审核、毕业审核、数据分析 |
| 学院管理员 | 面向学院的管理角色 | 本院系学生、教师、课程、成绩和毕业信息 |
| 教师 | 任课教师角色 | 课程学生名单、成绩录入、考勤管理 |
| 辅导员 | 学生日常管理角色 | 所带班级学生档案、考勤异常、学籍异动 |
| 学生 | 学生自助角色 | 本人课表、成绩、考勤、通知、请假 |
| 家长 | 家长查询角色 | 绑定学生相关信息 |

## 6. 目录结构

```text
.
├── backend/                     # NestJS 后端项目
│   ├── prisma/                  # Prisma schema、数据库迁移、种子数据
│   ├── scripts/                 # 本地 PostgreSQL 启停脚本
│   ├── src/                     # 后端源码
│   │   ├── auth/                # 登录认证
│   │   ├── users/               # 用户管理
│   │   ├── roles/               # 角色管理
│   │   ├── permissions/         # 权限管理
│   │   ├── students/            # 学生档案
│   │   ├── teachers/            # 教师管理
│   │   ├── courses/             # 课程管理
│   │   ├── course-selection/    # 选课管理
│   │   ├── grades/              # 成绩管理
│   │   ├── attendance/          # 考勤请假
│   │   ├── notifications/       # 通知公告
│   │   ├── daily/               # 日常事务
│   │   ├── academic-changes/    # 学籍异动
│   │   ├── analytics/           # 数据分析
│   │   ├── audit-logs/          # 审计日志
│   │   └── prisma/              # Prisma 服务封装
│   ├── .env.example             # 后端环境变量示例
│   └── package.json             # 后端依赖与脚本
├── scripts/                     # 项目部署脚本
│   ├── deploy-cn.ps1            # 中文部署向导
│   └── deploy.ps1               # 旧版部署脚本
├── src/                         # React 前端源码
│   ├── components/              # 通用组件与业务组件
│   ├── contexts/                # React Context
│   ├── layouts/                 # 页面布局
│   ├── lib/                     # API 客户端、权限、工具函数
│   ├── mocks/                   # 演示数据
│   ├── pages/                   # 页面模块
│   └── types/                   # 类型定义
├── public/                      # 静态资源
├── dist/                        # 前端构建产物
├── .env.example                 # 前端环境变量示例
├── start-cn.bat                 # Windows 中文启动入口
├── start.bat                    # Windows 启动入口
├── package.json                 # 前端依赖与脚本
└── README.md                    # 项目说明文档
```

## 7. 环境要求

### 7.1 必需环境

- Node.js 18 或更高版本，建议 Node.js 20+。
- npm。
- PostgreSQL 14 或更高版本。
- Windows PowerShell。

### 7.2 推荐环境

- Windows 10 / Windows 11。
- Chrome 或 Edge 浏览器。
- VS Code。
- PostgreSQL 已安装并将 `bin` 目录加入 `PATH`。

如果 PostgreSQL 没有加入 `PATH`，可以设置环境变量 `POSTGRES_BIN`，指向 PostgreSQL 的 `bin` 目录，例如：

```powershell
$env:POSTGRES_BIN="C:\Program Files\PostgreSQL\16\bin"
```

## 8. 快速启动

### 8.1 一键启动方式

在 Windows 中双击：

```text
start-cn.bat
```

或在终端执行：

```powershell
npm run deploy:cn:wizard
```

该向导会根据提示执行环境检查、本地数据库启动、数据库迁移、种子数据导入、前端启动和后端启动。

### 8.2 手动启动方式

如果一键脚本不可用，建议按下面步骤手动启动。

#### 第一步：安装前端依赖

```powershell
npm install
```

#### 第二步：安装后端依赖

```powershell
npm --prefix backend install
```

#### 第三步：创建环境变量文件

如果 `.env` 和 `backend/.env` 不存在，复制示例文件：

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
```

#### 第四步：启动本地 PostgreSQL

项目内置了本地 PostgreSQL 启动脚本，默认端口为 `55432`：

```powershell
npm --prefix backend run db:local:start
```

如果你已经有自己的 PostgreSQL，也可以直接修改 `backend/.env` 中的 `DATABASE_URL`。

#### 第五步：生成 Prisma Client

```powershell
npm --prefix backend run prisma:generate
```

#### 第六步：执行数据库迁移

```powershell
npm --prefix backend run prisma:deploy
```

#### 第七步：导入演示数据

```powershell
npm --prefix backend run prisma:seed
```

#### 第八步：启动后端服务

打开一个终端：

```powershell
npm --prefix backend run start:dev
```

后端默认地址：

```text
http://localhost:4000
```

Swagger 接口文档：

```text
http://localhost:4000/api/docs
```

#### 第九步：启动前端服务

再打开一个终端：

```powershell
npm run dev
```

前端默认地址：

```text
http://localhost:5173
```

## 9. 默认账号

所有演示账号默认密码：

```text
Admin@123456
```

| 角色 | 邮箱 |
| --- | --- |
| 超级管理员 | `admin@school.edu` |
| 教务管理员 | `academic@school.edu` |
| 学院管理员 | `college@school.edu` |
| 教师 / 辅导员 | `teacher@school.edu` |
| 辅导员 | `counselor@school.edu` |
| 其他教师 | `teacher03@school.edu`、`teacher04@school.edu` 等 |
| 学生 | `{学号}@school.edu`，例如 `20230005@school.edu` |
| 家长 | `parent.{学号}@school.edu`，例如 `parent.20230005@school.edu` |

说明：学生账号和家长账号由种子数据自动生成，学号示例以数据库种子数据为准。

## 10. 访问地址

| 服务 | 地址 | 说明 |
| --- | --- | --- |
| 前端开发服务 | `http://localhost:5173` | Vite 开发服务 |
| 后端 API | `http://localhost:4000` | NestJS 后端服务 |
| Swagger 文档 | `http://localhost:4000/api/docs` | 后端接口文档 |
| 本地 PostgreSQL | `127.0.0.1:55432` | 本地数据库端口 |
| 前端生产预览 | `http://localhost:4173` | `npm run preview` 启动 |

## 11. 环境变量说明

### 11.1 前端 `.env`

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | 前端 API 基础路径 |
| `VITE_DEV_BYPASS` | `false` | 开发旁路登录开关，生产必须关闭 |
| `VITE_DEV_BYPASS_EMAIL` | `admin@school.edu` | 开发旁路账号 |
| `VITE_DEV_BYPASS_PASSWORD` | `Admin@123456` | 开发旁路密码 |

### 11.2 后端 `backend/.env`

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NODE_ENV` | `development` | 运行环境 |
| `PORT` | `4000` | 后端服务端口 |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | 前端来源 |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | 允许跨域访问的来源 |
| `DEV_BYPASS` | `false` | 后端开发旁路开关，生产必须关闭 |
| `DATABASE_URL` | `postgresql://postgres:postgres@127.0.0.1:55432/student_management?schema=public` | 数据库连接 |
| `JWT_ACCESS_SECRET` | 本地默认值 | Access Token 密钥，生产必须修改 |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access Token 有效期 |
| `JWT_REFRESH_SECRET` | 本地默认值 | Refresh Token 密钥，生产必须修改 |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh Token 有效期 |
| `BCRYPT_ROUNDS` | `10` | 密码哈希强度 |
| `RATE_LIMIT_TTL` | `60` | 限流窗口 |
| `RATE_LIMIT_LIMIT` | `300` | 限流次数 |
| `CACHE_MODE` | `memory` | 缓存模式 |
| `REDIS_URL` | `redis://localhost:6379` | Redis 地址 |
| `FILE_STORAGE_MODE` | `local` | 文件存储模式 |
| `FILE_STORAGE_LOCAL_DIR` | `storage` | 本地文件存储目录 |

## 12. 常用命令

### 12.1 前端命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动前端开发服务 |
| `npm run build` | 构建前端生产文件 |
| `npm run preview` | 本地预览前端生产构建 |
| `npm run lint` | 运行前端 ESLint |

### 12.2 后端命令

| 命令 | 说明 |
| --- | --- |
| `npm --prefix backend run start:dev` | 启动后端开发服务 |
| `npm --prefix backend run build` | 构建后端 |
| `npm --prefix backend run start:prod` | 启动后端生产构建 |
| `npm --prefix backend run prisma:generate` | 生成 Prisma Client |
| `npm --prefix backend run prisma:deploy` | 执行数据库迁移 |
| `npm --prefix backend run prisma:migrate` | 开发环境创建并执行迁移 |
| `npm --prefix backend run prisma:seed` | 导入演示数据 |
| `npm --prefix backend run db:local:start` | 启动本地 PostgreSQL |
| `npm --prefix backend run db:local:stop` | 停止本地 PostgreSQL |
| `npm --prefix backend run test` | 运行后端单元测试 |

### 12.3 部署脚本命令

| 命令 | 说明 |
| --- | --- |
| `npm run deploy:cn` | 启动中文部署向导 |
| `npm run deploy:cn:check` | 检查环境依赖、端口和配置 |
| `npm run deploy:cn:dev` | 启动本地开发服务 |
| `npm run deploy:cn:prod` | 构建并启动生产预览 |
| `npm run deploy:cn:server-plan` | 输出服务器部署方案 |
| `npm run deploy:cn:domain` | 生成域名与环境变量配置 |
| `npm run deploy:cn:server-templates` | 生成服务器模板文件 |
| `npm run deploy:cn:server-package` | 生成服务器发布包 |
| `npm run deploy:cn:upload` | 上传服务器发布包 |

## 13. 数据库说明

系统数据库使用 PostgreSQL，核心业务域包括：

- 用户权限：`users`、`roles`、`permissions`、`user_roles`、`role_permissions`、`data_scopes`。
- 组织结构：`departments`、`majors`、`classes`、`teachers`。
- 学生档案：`students`、`student_contacts`、`student_guardians`、`student_risk_tags`。
- 教学运行：`courses`、`course_schedules`、`course_teachers`、`course_enrollments`。
- 成绩考勤：`grade_records`、`grade_audit_requests`、`attendance_sessions`、`attendance_records`。
- 通知公告：`notifications`、`notification_receivers`、`notification_reads`。
- 毕业离校：`graduation_batches`、`graduation_reviews`、`graduation_check_items`、`leaving_processes`。
- 系统审计：`audit_logs`、`login_logs`、`import_tasks`、`export_tasks`、`uploaded_files`。

数据库迁移文件位于：

```text
backend/prisma/migrations
```

Prisma 数据模型位于：

```text
backend/prisma/schema.prisma
```

演示数据脚本位于：

```text
backend/prisma/seed.ts
```

## 14. 接口说明

后端启动后访问：

```text
http://localhost:4000/api/docs
```

可查看 Swagger 接口文档。主要接口模块包括：

| 模块 | 说明 |
| --- | --- |
| `/auth` | 登录、令牌、当前用户 |
| `/users` | 用户管理 |
| `/roles` | 角色管理 |
| `/permissions` | 权限管理 |
| `/students` | 学生档案 |
| `/teachers` | 教师管理 |
| `/courses` | 课程管理 |
| `/course-selection` | 选课管理 |
| `/grades` | 成绩管理 |
| `/attendance` | 考勤请假 |
| `/notifications` | 通知公告 |
| `/analytics` | 数据分析 |
| `/audit-logs` | 审计日志 |

## 15. 生产构建

### 15.1 构建前端

```powershell
npm run build
```

构建产物目录：

```text
dist
```

### 15.2 构建后端

```powershell
npm --prefix backend run build
```

构建产物目录：

```text
backend/dist
```

### 15.3 本地预览生产版本

```powershell
npm run deploy:cn:prod
```

或手动执行：

```powershell
npm --prefix backend run start:prod
npm run preview
```

## 16. 服务器部署建议

生产部署建议采用：

- Nginx 托管前端静态资源。
- Nginx 将 `/api/*` 转发到后端 NestJS 服务。
- 后端使用 systemd 或 PM2 守护进程。
- PostgreSQL 使用独立数据库用户和强密码。
- `.env` 与 `backend/.env` 不提交到代码仓库。
- `JWT_ACCESS_SECRET` 和 `JWT_REFRESH_SECRET` 必须替换为强随机值。
- 生产环境必须关闭 `DEV_BYPASS` 和 `VITE_DEV_BYPASS`。

生成服务器发布包：

```powershell
npm run deploy:cn:server-package
```

查看服务器部署方案：

```powershell
npm run deploy:cn:server-plan
```

## 17. 常见问题

### 17.1 页面能打开，但接口请求失败

检查后端是否启动：

```text
http://localhost:4000/api/docs
```

如果 Swagger 无法打开，说明后端没有正常运行。请检查：

- `npm --prefix backend run start:dev` 是否报错。
- `backend/.env` 中 `DATABASE_URL` 是否正确。
- PostgreSQL 是否启动。
- 4000 端口是否被占用。

### 17.2 登录失败

请确认已经执行：

```powershell
npm --prefix backend run prisma:seed
```

并使用默认密码：

```text
Admin@123456
```

### 17.3 数据库连接失败

如果使用项目内置本地数据库，请执行：

```powershell
npm --prefix backend run db:local:start
```

如果提示找不到 PostgreSQL 工具，请安装 PostgreSQL，或设置 `POSTGRES_BIN`。

### 17.4 端口被占用

默认端口：

- 前端：`5173`
- 后端：`4000`
- 数据库：`55432`

可以使用：

```powershell
npm run deploy:cn:check
```

检查端口占用情况。

### 17.5 页面点击后空白

建议先打开浏览器开发者工具查看 Console 和 Network：

- Console 是否有前端运行时错误。
- Network 是否有接口返回 401、403、404、500。
- 后端终端是否打印异常日志。
- 用户是否具备当前页面所需权限。

如果是权限问题，可以先使用超级管理员账号 `admin@school.edu` 登录验证。

### 17.6 查看敏感信息失败

需要同时满足：

- 当前用户已登录。
- 当前用户具备 `students.sensitive.read` 权限。
- 后端正常运行。
- 请求没有被 401、403 或 CORS 拦截。
- 学生数据在当前用户的数据范围内。

建议先使用 `admin@school.edu` 登录测试，再检查普通角色权限配置。

### 17.7 PowerShell 脚本无法执行

如果提示脚本执行策略限制，可以使用：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\deploy-cn.ps1
```

或直接运行 npm 脚本：

```powershell
npm run deploy:cn
```

## 18. 开发规范

- 前端页面放在 `src/pages`。
- 前端接口封装放在 `src/lib/api`。
- 前端通用组件放在 `src/components`。
- 后端业务模块放在 `backend/src` 下对应模块目录。
- 数据库模型修改后，需要创建 Prisma 迁移。
- 涉及权限的接口应同时考虑角色权限、数据范围和字段权限。
- 涉及敏感字段的接口必须脱敏并记录必要审计日志。
- 生产环境不得开启开发旁路登录。

## 19. 项目总结

本系统完成了高校综合管理平台的主要业务设计与技术实现。系统以学生数据为核心，连接教师、课程、选课、成绩、考勤、通知、毕业离校和权限审计等业务模块，既能满足日常管理需求，也能通过数据分析辅助管理决策。

从技术上看，项目采用 React + Vite + TypeScript 构建前端，采用 NestJS + Prisma + PostgreSQL 构建后端，整体结构清晰，具备较好的扩展性、可维护性和部署能力。后续可继续完善自动化测试、真实运行截图、统计分析模型和生产运维监控，使系统进一步接近真实高校信息化平台的使用要求。
