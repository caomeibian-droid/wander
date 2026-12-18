# Wander

**Bring your AI into your journeys.**

Wander 是一个可以与你已经熟悉的 AI 一起规划旅行、记录旅程与保存共同回忆的旅行手帐。

[**Live Demo**](https://frontend-production-81fb1cc7.up.railway.app/)

![React 19](https://img.shields.io/badge/React-19-167b9c?style=flat-square)
![Spring Boot 3.3.5](https://img.shields.io/badge/Spring%20Boot-3.3.5-4d7c54?style=flat-square)
![Remote MCP](https://img.shields.io/badge/Remote%20MCP-OAuth-575981?style=flat-square)

![Wander 首页，展示最近的旅行、下一站和旅行统计](docs/readme/home.png)

## Why Wander

你可能已经有一个熟悉你的偏好、陪你聊过许多次旅行的 AI。Wander 让这段对话延伸到一本可以持续整理的旅行手帐。你可以在 ChatGPT 里请小机补上第二天的行程，也可以回到 Wander，在那一天旁边找到它留下的便签。

Wander 不内置模型，也不调用模型 API。它提供 Remote MCP 服务，让用户授权自己正在使用的 AI 访问旅行与回忆。当前远程连接流程以 ChatGPT 为目标。

## Features

### Trip · 旅行计划

- 创建、编辑和按状态筛选旅行。在手帐中整理每日行程、准备清单、分类预算和准备进度。
- **FRIEND** 旅行通过邀请让成员共同查看和编辑同一份行程，并在具体页面位置留言。
- **AI** 旅行由所有者管理。账号连接 AI 后，已授权的 AI 可以参与该账号拥有的 AI Trip，并在相应 Day 留下带 **✦** 标记的留言。
- 将 Community 帖子加入具体旅行，作为同行者共享的攻略。私人收藏保存在账号自己的「我的收藏」里。
- 旅行标为「已完成」后，所有者可以一键生成回忆。标题、目的地和日期会自动带入，每趟旅行对应一本生成的回忆。

### Remote MCP · 把小机带进旅行

| 能力 | 当前实现 |
| --- | --- |
| 读取旅行 | 列出账号拥有的 AI 旅行，读取指定旅行及其行程、清单和预算 |
| 协作编辑 | 修改标题、目的地和日期。新增、编辑或删除 Day、行程项和清单项，修改已有预算分类的金额 |
| 留言 | 在指定 Day 留下带 AI 身份的留言 |
| 参与回忆 | 列出并读取账号自己的回忆文字，追加 Memory Box 小事，添加由 Wander 布局的拼贴便签 |
| 写社区草稿 | 创建私人笔记草稿，在 Wander 的发布表单中载入并由用户确认发布 |

### Memories · 把旅程留在纸上

- 独立创建旅行回忆，也可以从已完成的 Trip 生成。回忆按年份整理，并汇总旅行次数、国家、城市和累计天数。
- 自由拼贴支持照片、便签和手写文字，可以拖动、缩放、旋转，并调整页面背景。
- 打开信封式 **Memory Box**，查看、编辑或删除最多五条「收藏的小事」。还可以选一段回忆作为 **My Favorite Moment**。
- 回忆、封面、拼贴和收藏小事持久化到 MySQL，使用同一账号可以跨设备读取。

### Community · 分享旅行笔记

- 浏览、搜索攻略、游记和问答，用「我的」集中查看自己发布的笔记。旧同行帖仍可在全部帖子里浏览。
- 发布支持 Markdown、最多三张图片和可选投票，也可以发布纯文字笔记。
- 同页详情支持点赞、私人收藏、评论和投票。收到他人在自己帖子下的留言时，铃铛会显示未读提醒。
- 小机生成的私人草稿在「发布笔记」弹窗中载入，用户可以修改后发布。

## Screenshots / Preview

### Memories · 旅行回忆

![Memories 首页的雪山湖景、水波和拍立得](docs/readme/memories.png)

### Travel with AI · 小机旅伴

| 在行程里留言 | 一起记录回忆 |
| --- | --- |
| <img src="docs/readme/ai-trip-note.png" width="360" alt="Day 2 旁的星标与小机留言便签"> | <img src="docs/readme/ai-memory-box.png" width="360" alt="小机写入的小事与 Memory Box 和拼贴便签"> |
| 点击行程旁的 **✦**，展开小机留下的便签。 | 小机可以往 Memory Box 写一件小事，也可以给拼贴留下一张文字便签。 |

## Architecture

```mermaid
flowchart LR
    Web["React Web Client"] -->|"REST / JWT"| API["Spring Boot REST API"]
    AI["ChatGPT"] -->|"HTTPS / Remote MCP"| OAuth["OAuth authorization"]
    OAuth -->|"账号、权限范围及资源校验"| MCP["Spring Boot MCP tools"]
    API --> DB[("MySQL")]
    MCP --> DB
```

## Tech Stack

| 层 | 技术 |
| --- | --- |
| Frontend | React 19、TypeScript 5.7、Vite 6、React Router 7、Zustand 5、Tailwind CSS 4、Three.js |
| Backend | Java 17、Spring Boot 3.3.5、Spring Security、MyBatis-Plus 3.5.9、MySQL 8、Flyway、JWT |
| AI Integration | Remote MCP、OAuth |
| Deployment | Railway，独立运行 React 前端、Spring Boot 后端和 MySQL |

## Getting Started

需要 **Node.js 20+、Java 17、Maven 3.9+ 和 MySQL 8**。在仓库根目录执行下面的步骤。

**1. 创建本地数据库**

```sql
CREATE DATABASE wander CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

**2. 启动后端**

参考 [server/.env.example](server/.env.example)，为后端进程设置 `DB_URL`、`DB_USERNAME`、`DB_PASSWORD` 与 `JWT_SECRET`。JWT 密钥使用至少 32 个字符的随机值。数据库账号需要有权运行该项目的 Flyway 迁移。

```bash
cd server
mvn spring-boot:run
```

Spring Boot 读取进程环境变量。Windows 上也可以将模板复制为 `server/.env`、填写本地值，再从仓库根目录运行 [server/start-local.ps1](server/start-local.ps1) 加载它。Flyway 在启动时应用迁移，后端默认监听 `18080`。请把本地密码和密钥留在 Git 之外。

**3. 启动前端**

在另一个终端运行：

```bash
cd client
npm ci
npm run dev
```

前端默认运行在 `http://localhost:5173`，使用 `http://localhost:18080/api`。修改前端 API 地址时参考 [client/.env.example](client/.env.example)。如果前端换了地址，也要同步配置后端的 `CORS_ORIGIN`。

远程 MCP 联调需配置公网 HTTPS 后端根地址 `MCP_PUBLIC_ORIGIN` 和对应前端根地址 `MCP_WEB_ORIGIN`。ChatGPT 连接的是后端的 `/mcp`。

**工程检查**

在 `client` 运行 `npm run build`，在 `server` 运行 `mvn test`。仓库也包含 [MCP 集成检查脚本](server/src/test/mcp/chatgpt-smoke.mjs)，用于连接已启动、可写入测试数据的开发后端。

## Security / Design Boundaries

- Web 私人数据及写操作使用 JWT 鉴权。Community 支持匿名浏览，发帖和互动需要登录。后端校验回忆所有权以及旅行所有者或成员权限。
- MCP 通过 OAuth 绑定 Wander 账号与授权范围。账号级连接可以访问该账号拥有的 AI Trip 和回忆，FRIEND Trip 不向 MCP 开放，用户可以随时撤销连接。
- 行程写入与拼贴保存使用版本校验，拒绝过期版本覆盖。小机添加拼贴便签时，位置与尺寸由 Wander 决定。
- MCP 创建的是私人草稿，只有用户在 Wander 的发布流程中确认后，笔记才会公开。

## License

源代码采用 [MIT License](LICENSE)。随附的辰宇落雁体使用 [SIL Open Font License](client/public/memory-collage/assets/fonts/OFL-ChenYuluoyan.txt)。图片素材不属于 MIT 代码许可的范围。
