# Wander

Wander 是一个旅行规划与旅行手帐 Web 产品。本仓库采用前后端分离结构：`client` 是 React 前端，`server` 是 Spring Boot 后端。

## 环境要求

- Node.js 20 或更高版本
- Java 17
- Maven 3.9 或更高版本
- MySQL 8

## 本地启动

1. 在 MySQL 中创建数据库：`CREATE DATABASE wander CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. 参考 `server/.env.example` 设置后端环境变量。Spring Boot 直接读取系统环境变量，**不会自动加载 `.env` 文件**。`JWT_SECRET` 至少 32 个字符，并应使用随机值。PowerShell 示例：

   ```powershell
   $env:DB_URL = 'jdbc:mysql://localhost:3306/wander?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC'
   $env:DB_USERNAME = '你的数据库用户名'
   $env:DB_PASSWORD = '你的数据库密码'
   $env:JWT_SECRET = '替换为至少32字符的随机密钥'
   ```

3. 在 `server` 目录运行 `mvn spring-boot:run`。首次启动时，Flyway 会自动创建数据表。
4. 在 `client` 目录运行 `npm install` 和 `npm run dev`。后端默认使用 18080 端口，前端默认通过 `http://localhost:18080/api` 访问；需要更改时，分别设置 `SERVER_PORT` 和 `VITE_API_URL`。

不要把真实密码或密钥提交到仓库。

## 已实现功能

- 注册、登录、JWT 认证
- 创建、查看、编辑、删除自己的旅行；按状态筛选旅行
- 首页、旅行列表、旅行详情，以及 Explore 占位页
- Memories 回忆首页及独立详情：按年分组、真实统计、回忆增删改查、封面与喜欢的瞬间
- 统一的请求封装、错误返回结构和前端认证状态

## API

统一返回格式：`{ "success": true/false, "data": 数据或null, "error": 错误信息或null }`。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/api/auth/register` | 注册并返回 JWT |
| POST | `/api/auth/login` | 登录并返回 JWT |
| GET | `/api/trips` | 查询当前用户的旅行 |
| POST | `/api/trips` | 创建旅行 |
| GET | `/api/trips/{id}` | 查看自己的旅行 |
| PATCH | `/api/trips/{id}` | 更新旅行字段 |
| DELETE | `/api/trips/{id}` | 删除旅行及其行程数据 |

访问旅行接口时，需要发送请求头 `Authorization: Bearer <token>`。访问不存在或不属于自己的旅行时返回 404。

旅行回忆接口为 `/api/memories`，同样使用现有 JWT 并隔离用户数据。完整范围、字段、统计方式和接口见 [Memories 模块说明](docs/Memories模块.md)。

## 目录说明

- `client/src/pages`：页面
- `client/src/components`：可复用组件
- `client/src/api`、`client/src/services`：请求封装和业务接口
- `client/src/store`：登录状态
- `server/src/main/java/com/wander/controller`：HTTP 接口
- `server/src/main/java/com/wander/service`：业务规则
- `server/src/main/java/com/wander/mapper`：数据库访问
- `server/src/main/java/com/wander/security`：JWT 认证
- `server/src/main/resources/db/migration`：数据库迁移

数据库关系：`users` 一对多 `trips`，`trips` 一对多 `itinerary_days`，`itinerary_days` 一对多 `itinerary_items`。删除旅行时，外键会级联删除关联行程。

## 工程检查

前端：`npm run build`、`npm run lint`。后端：`mvn test`。

## 许可证

Wander 源代码使用 [MIT 许可证](LICENSE)。随附的辰宇落雁体字库保留其 [SIL Open Font License](client/public/memory-collage/assets/fonts/OFL-ChenYuluoyan.txt)。图片素材随仓库分发，MIT 代码许可不涵盖这些素材。
