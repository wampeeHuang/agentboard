# Agentboard 宪法

## 开发与发行单一来源

- 业务代码只维护本仓库 `lib/`、`web/`；技能模块只维护 `D:/workspace/capability-map`。端口运行与桌面发行消费同一模块源，不另建 PC 业务副本。
- `desktop-app/` 只负责桌面生命周期、系统窗口/菜单、授权、安装与构建适配。通用功能修改回业务源；平台差异显式放适配层。
- `desktop-app/runtime/`、`library.js`、`dist/` 都是生成物，禁止手工修改，禁止作为后续开发起点。`npm start` 和 `npm run dist` 均先执行 stage；发行包记录 `runtime/build-source.json` 的源文件与输出哈希。
- 网站分类唯一契约为 `lib/apps-schema.js` 中标记 `filter` 的字段；表单、筛选维度和 MCP 枚举由它派生。`purpose/hosting/domainType` 是可选单选；旧 `host` 描述保留兼容，不推测迁移。用户资料独立于应用源，不能随包发行。

## 架构

```
~/.agentboard/
├── README.md             项目入口（人读，Quick Start / 治理入口）
├── LICENSE               许可
├── .gitignore            忽略规则
├── package.json          依赖（express + MCP SDK）
├── package-lock.json
├── AGENTS.md              治理宪法（本文件）
├── CLAUDE.md             Claude 适配层（@AGENTS.md）
├── inspection.json       巡检检查项
├── agentboard.config.json 当前数据包指针（本机，gitignored）
├── agentboard.config.example.json 数据包指针示例
├── server.js             REST + Dashboard 装配（127.0.0.1:$PORT）
├── start.js              启动入口（kill-port → server.js）
├── lib/                  后端核心（双平面共享）
│   ├── routes.js         REST 路由（/api/*、7 页、挂载 /mcp）→ /api/registry 从真源生成（AI 面）
│   ├── tool-registry.js  核心逻辑：scanTools 三段验证 / 启停 / 端口查重 / ${AGENTBOARD_DATA} 解析
│   ├── manifest-schema.js Manifest 契约唯一真相源（字段 / 分类 / 校验）
│   ├── mcp-http.js       MCP Streamable HTTP（POST /mcp，JSON-RPC 2.0）
│   ├── mcp-handlers.js   11 个 agentboard_* MCP 工具（只读/控制/直写）
│   ├── registry-writes.js ★ 唯一写入层：校验→构造→原子落盘（REST/MCP 共用）
│   ├── runtime-config.js 端口/来源/主机唯一真相源
│   ├── static.js / api-page.js / self-check.js / ops-log.js / crash-guard.js / tip-schema.js / apps-schema.js / principle-schema.js / brand-drift.js / card-drift.js / tree-drift.js / docs-fresh.js / schema-loader.js
│   ├── __tests__/        冒烟测试（node:test）
│   │   ├── helpers.js     测试工具
│   │   ├── fixtures.js    测试夹具
│   │   └── smoke.test.js  冒烟入口
├── web/                  Dashboard 前端
├── desktop/               已废弃的托盘宿主（只留源码作写法参考，不参与运行）
│   ├── index.html        7 页（工具架 / 技能库 / 我的网站 / 经验日志 / 原则库 / 治理审计 / 说明书）
│   ├── _tokens.css       品牌 token 唯一银行（换肤改这一个文件）
│   ├── _style.css        组件 + 页面级样式（引用 _tokens.css 变量）
│   ├── _script.js        渲染 / 交互
│   ├── shared/           tips 面板 + 图标（设计系统注册表 ds-icons.js）+ 工具岛（tips-panel.* · action-island.js · ds-icons.js · icon-lib.js · logos/）
│   └── logo.svg
├── .claude/              Claude Code 项目级配置（settings.local.json，仅权限放行，不进版本库）
├── data/                 ← 数据包根：可整体复制/搬迁；默认 ~/.agentboard/data
│   ├── agentboard-data.json  数据包清单（id / schema / 内容 / 计数）
│   ├── tools/            工具架卡（宪法 = AGENTS.md；形状 = lib/manifest-schema.js）
│   ├── apps/             我的网站卡（宪法 = apps/CONSTITUTION.md；形状 = lib/apps-schema.js）
│   ├── tips/             经验日志卡（宪法 = tips/CONSTITUTION.md；形状 = lib/tip-schema.js）
│   ├── principles/       原则库卡（宪法 = principles/CONSTITUTION.md；形状内嵌宪法 §四）
│   ├── config/           外部入口 links.json；凭据走环境变量
│   ├── state/            运行态快照（api-calls · commands · migrations）
│   ├── _runtime/         短期运行现场（logs / crash / inputs / work / pids / events / CHECKPOINT）
│   ├── archive/          退场归档（可删的留存区；唯一一处）
│   ├── skills/           本地 skills
│   └── _knowledge_base/  本机调研投料与派生知识稿（gitignored）
├── examples/             tools 卡模板（copy 到 data/tools/）
├── docs/                 文档（不带 archive）
├── mechanisms/           系统机制说明
└── scripts/              初始化、清理、文档清单、data:move 一键搬迁

[generated-inventory:start]
磁盘文件清单（运行 node scripts/sync-doc-inventory.js 更新）
  lib/__tests__/apps-filters.test.js
  lib/__tests__/category-catalog.test.js
  lib/__tests__/desktop-library.test.js
  lib/__tests__/desktop-observation.test.js
  lib/__tests__/ds-icons.test.js
  lib/__tests__/fixtures.js
  lib/__tests__/helpers.js
  lib/__tests__/library-presence.test.js
  lib/__tests__/link-icons.test.js
  lib/__tests__/skill-routing-client.test.js
  lib/__tests__/skill-routing-reconnect.test.js
  lib/__tests__/smoke.test.js
  lib/__tests__/standard-writes.test.js
  lib/__tests__/tips-filename.test.js
  lib/__tests__/tips-semantic-filename.test.js
  lib/__tests__/tool-unregister.test.js
  lib/__tests__/unregister.test.js
  lib/api-page.js
  lib/apps-schema.js
  lib/brand-drift.js
  lib/card-drift.js
  lib/category-catalog.js
  lib/crash-guard.js
  lib/desktop-auth.js
  lib/desktop-library.js
  lib/docs-fresh.js
  lib/library-presence.js
  lib/link-icons.js
  lib/links.js
  lib/manifest-schema.js
  lib/mcp-handlers.js
  lib/mcp-http.js
  lib/migrations.js
  lib/ops-log.js
  lib/paths.js
  lib/principle-schema.js
  lib/registry-writes.js
  lib/routes.js
  lib/runtime-config.js
  lib/schema-loader.js
  lib/self-check.js
  lib/skill-routing-client.js
  lib/static.js
  lib/tip-schema.js
  lib/tool-registry.js
  lib/tree-drift.js
  web/_script.js
  web/_style.css
  web/_tokens.css
  web/board.css
  web/categories.js
  web/desktop-controls.js
  web/fonts/fonts.css
  web/fonts/InstrumentSans-Bold.woff2
  web/fonts/InstrumentSans-Regular.woff2
  web/fonts/NotoSansSC-VF.woff2
  web/fonts/NotoSerifSC-VF.woff2
  web/fonts/OFL.txt
  web/index.html
  web/link-controls.js
  web/logo.ico
  web/logo.svg
  web/section-polish.css
  web/shared/action-island.js
  web/shared/back-to-top.css
  web/shared/back-to-top.js
  web/shared/card-actions.css
  web/shared/category-editor.css
  web/shared/category-editor.js
  web/shared/ds-icons.js
  web/shared/empty-state.css
  web/shared/empty-state.js
  web/shared/external-links.css
  web/shared/external-links.js
  web/shared/filter-island.js
  web/shared/icon-lib.js
  web/shared/logos/capability-map.svg
  web/shared/logos/dashboard.svg
  web/shared/logos/drama-workbench.svg
  web/shared/logos/evolution-cat-editor.svg
  web/shared/logos/excel.svg
  web/shared/logos/font-shoppe.svg
  web/shared/logos/inspiration-wall.svg
  web/shared/logos/microsoft.svg
  web/shared/logos/powerpoint.svg
  web/shared/logos/script-editor.svg
  web/shared/logos/vivi-design-system.svg
  web/shared/logos/word.svg
  web/shared/modal-drag.css
  web/shared/modal-drag.js
  web/shared/tips-panel.css
  web/shared/tips-panel.js
  web/shared/tool-dimensions.js
[generated-inventory:end]

（省略 .git/、node_modules/、coverage/ 等非架构目录。全局 skills 是外部只读资源，不在本目录树内。）
```

### 应用层 / 数据层边界

- `APP_ROOT`：代码、`web/`、`docs/`、`examples/`、`scripts/`（仓库/安装目录）。
- `DATA_ROOT`：数据包根，默认 `APP_ROOT/data`（`~/.agentboard/data`），由 `agentboard.config.json` 的 `dataRoot` 指向；`AGENTBOARD_HOME` / `AGENTBOARD_DATA_DIR` 可覆盖。含 `tools/ apps/ tips/ principles/ state/ config/ _runtime/ archive/ skills/ _knowledge_base/`。
- **数据层 = `data/` 一个目录**；`data/agentboard-data.json` 是包清单；应用壳可单独交付，`data/` 可整体复制/搬迁。`agentboard.config.json` 是当前数据包指针。
- `lib/paths.js` 是唯一路径真相源；默认 `APP_ROOT/data`，不再把数据放在应用根。
- 工具命令/脚本不写死数据路径：manifest 用 `${AGENTBOARD_DATA}`，脚本从 `AGENTBOARD_DATA` 环境变量取；应用执行前解析。
- `npm run data:move -- <目标目录>`：停服后复制数据包并切换指针；旧数据保留，验证后再清理。
- 个人卡片是数据，不进 Git；`data/` 整体 gitignored。`npm run init` 只补目录/宪法/示例，不覆盖已有数据。
- 数据迁移是启动时数据层职责：`lib/migrations.js` + `data/state/migrations/` 标记；旧链接卡片由 `links-v1` 写入 `data/config/links.json`，前端不感知旧格式，旧文件只做备份。
- 单用户、本地、无账号/登录；只监听 `127.0.0.1`。远程/团队另做认证层，不把登录塞进单机面板。
- 外部入口（密钥中心、GitHub 仓库管理）走 `DATA_ROOT/config/links.json` + `GET /api/links`；同步类走 connector 配置/环境变量，不把 URL、Token、App Secret 写进源码或前端。
- 侧栏底部「应用与数据」走 `/api/boundary`，只呈现应用文件夹 / 个人数据文件夹两张行 + 未解耦/已解耦状态；只提供打开（`/api/reveal`），不显示计数；工具架 `＋` 通过 `POST/DELETE /api/links` 写同一份 links.json。
- 详见 [docs/DATA-BOUNDARY.md](docs/DATA-BOUNDARY.md) 与 [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)。

**双平面架构**: MCP (AI plane) + REST (human plane)，共享同一真相源 `data/tools/*/manifest.json`。

| 平面 | 协议 | 传输 | 消费者 | 写入规则 |
|------|------|------|--------|----------|
| 工具面 (MCP) | JSON-RPC 2.0 over Streamable HTTP | `lib/mcp-http.js` (POST /mcp) | AI agent (Claude Code, Cursor 等) | **校验通过即直写**；不通过回 code + 原因，不设人工审批 |
| 管理面 (REST) | HTTP | `server.js` (`127.0.0.1:$PORT`) | 人（dashboard） | 直接写，但必须带本机同端口浏览器来源；curl/脚本 403 `WRITE_VIA_MCP_ONLY` |

**唯一写入层**：所有注册表写入只能经 `lib/registry-writes.js`（校验 → 构造 → 原子落盘）。REST 与 MCP 共用它，禁止在路由或 MCP handler 里再写一份校验。
**端口真相源**：`lib/runtime-config.js`（`PORT` 环境变量 > `agentboard.config.json:port` > 3099），门禁来源与 MCP Host 白名单都由它派生，禁止再写死端口。

MCP 工具（11 个）：读 `agentboard_list_tools` / `get_tool` / `find_skills`；控制 `start_tool` / `stop_tool`；直写 `create_tool` / `update_tool` / `create_app` / `create_tip` / `create_principle` / `manage_link`。写入统一过 `registry-writes.apply()`，失败即报错、不落盘。注册在 `~/.claude/settings.json` → `mcpServers.agentboard`。

工具卡片来源：
- **manifest.json** — `~/.agentboard/data/tools/*/manifest.json`，一个目录一个工具
- **cron-scheduler** — manifest 注册，`type: "group"`。日报状态来自 `/api/cron/state`（代理到 localhost:3100 调度器）

### 进程身份层

工具运行状态不只看端口，有三段验证（`lib/tool-registry.js` → `scanTools`）：

```
端口活跃？→ 读 data/_runtime/pids/{id}.pid → process.kill(pid,0) 存活？→ running=true
                                  ↘ PID 死 → 清过期文件 → 进程名兜底验证
```

端口活跃 ≠ 工具在运行。PID 文件是 agentboard 启动工具时写入的身份凭证。无 PID 文件的工具（外部启动）退回到进程名检测。

**启动**：`spawn` → 写 `data/_runtime/pids/{id}.pid` → 轮询端口 + PID 存活双重确认（15s）→ 清 scan 缓存
**停止**：读 PID 文件 → `taskkill /PID {pid} /T /F` 精确杀进程树 → 失败回退 `stopCommand` → 清 PID 文件 + 缓存
**端口查重**：`createTool` / `updateTool` 写入前强制绕过缓存扫描，端口被占当场拦截（`checkPortUnique`）

### 运行数据边界（data/state/ vs data/_runtime/）

两个 gitignored 运行数据目录，职责与保留期不同，禁止混用：

| 目录 | 内容 | 保留契约 | 清理器 |
|---|---|---|---|
| `data/state/` | 可查询的运行快照：`api-calls/*.jsonl`（月度 API 调用日志）、`commands.json`、`skill-order.json` | `data/state/api-calls/` **30 天**；`commands*` / `skill-order` 为当前状态快照，保留 | `scripts/cleanup-runtime.ps1`（state 段） |
| `data/_runtime/` | 短期过程现场：`work/`（中间草稿）、`logs/`、`crash/`、`pids/`、`inputs/`（参考材料）、`events.jsonl` | `work/` **3 天**；`inputs/` 参考材料永不自动清；`logs/` 自轮转 | `scripts/cleanup-runtime.ps1`（work 段） |

边界规则：**可查询的快照进 `data/state/`，一次性过程现场进 `data/_runtime/`**。二者都不可当作永久归档（永久归档进 `data/archive/`，且有备份语义）。清理只由 `scripts/cleanup-runtime.ps1` 执行，禁止 agent 随手删运行数据。

## 工具调用协议

AI agent 通过 **MCP** 调工具（`lib/mcp-http.js`，Streamable HTTP，`POST /mcp`），标准 JSON-RPC 协议。
人通过 **Dashboard**（`http://localhost:3099/`）观察和控制，保持可见性。

**每次操作工具前必须查 `/api/tools`**（或 MCP `agentboard_get_tool`），不只是看 `running` 状态，还要读两个字段：

### conflicts（互斥冲突）

当前工具和其他工具的冲突关系。两种来源：
- **manifest 声明**（手动维护）：GPU 显存互斥（ComfyUI↔SD↔MiniCPM↔ACE）、语义互斥（langgraph-agent↔langgraph-rag）
- **端口冲突**（运行时自动检测）：两个工具抢同一个端口时会自动追加

操作前检查：要启动的工具的 `conflicts` 列出的工具如果有 `running: true`，先停掉再启动，或告知用户选一个。

### agent_notes（模型行为踩坑笔记）

针对 DeepSeek 等模型容易在这个工具上犯的错。每条 notes 记录了：
- 模型会误判什么场景
- 模型的认知盲区（如"不理解异步两阶段"）
- 操作前必须确认的前置条件

**调用流程（不可跳过）**：

```
1. GET /api/tools → 找到目标工具
2. 读 conflicts → 有 running 的冲突工具→先停或换方案
3. 读 agent_notes → 对照自己的操作计划，有没有踩中已知盲区
4. running: false → 启动工具
5. running: true → 直接调
```

缺失字段 ≠ 失败——`conflicts: []` 和 `agent_notes: ""` 表示暂无已知冲突/盲区。

### 模型路由

代码/编程/Agent/截图→前端等任务，**先查工具架再选模型，不许直接走默认模型**。

**路由规则**：
1. `agentboard_list_tools` → 先用 `catalog:true` 按稳定 ID `模型` 或历史别名找到当前名称，再用该名称筛选
2. 按当前任务意图匹配 `capability` + `models[].type` + `models[].features`
3. 命中 → 读该工具的 `apiBase` + `apiKeyName` + `agent_notes`（含 key） → 调 API
4. 未命中 → 走 Claude Code 默认模型

**路由信息来源**（都在 manifest 里，不改第二处）：
- `category` — 筛出模型类工具
- `capability` — 一句话判断工具能干什么
- `models[].type` — 文本/图片/视频，匹配任务模态
- `models[].features` — 具体场景关键词（"Coding""截图→代码""长程Agent"）

工具架 manifest 是唯一真相源。新增模型只改 manifest，路由自动生效。

### 新工具注册（不可跳过）

**安装或配置任何本地工具后，第一件事是写 manifest：**

```
1. 确认工具已安装、配置完成、可正常工作
2. 在 ~/.agentboard/data/tools/{id}/ 下建 manifest.json
3. curl localhost:3099/api/tools 确认可见
4. 之后才考虑是否在 memory 留指针（不是工具定义本身）
```

工具定义不进 memory。架子是唯一真相源。

## 治理原则

**第一性**（一切设计决策的判据）：
- **Agent-first** — 功能先有 API 端点，UI 是 API 的渲染
- **File-first** — 文件系统是数据库。manifest.json 是注册表。不引入 SQLite/MongoDB
- **Local-first** — 不依赖云服务。不要求登录。不连外网
- **Protocol over implementation** — 先定义 schema 再写代码，字段变更先改 schema 再改实践

**本机定位**：工具架 ≤500 工具、单用户。不设技术禁用清单——出现真实硬需求就引入，重大技术决策写进 AGENTS.md。

**图标标准**：动作图标只从 `web/shared/ds-icons.js` 取（`<i data-icon="search">` 或 `vviIcon('search')`），不手写 `<svg>`。注册表由 `npm run icons:sync` 从 Vivi 设计系统 `media/icons` 生成，逐文件校验 sha256；要加新图标改 `scripts/sync-ds-icons.js` 的 `WANTED` 再重跑。侧栏品牌插画与卡片 emoji 不在其列。

## 骨件边界

agentboard 是骨件，不是全部。兄弟骨件各管一段，本骨件只代理/只读，不越界：

| 边界 | 归属 | agentboard 的动作 |
|------|------|------------------|
| 定时任务 | `~/.scheduler` 骨件（:3100） | 只读 scheduler-state.json 做面板展示；不存 SQLite、不写 jobs.json |
| 进程守护 | `~/.supervisor` 骨件（:3097） | 不守护自己。agentboard 唯一守护 = supervisor |
| 模型/密钥 | `data/tools/*/manifest.json` | 只读 apiKeyName 指向的环境变量，不存密钥副本 |

## 资产边界

### 桌面空应用分发（2026-12-03）

- `desktop-app/` 是独立桌面构建入口，不复活旧 `desktop/` 托盘，不接管本机 Supervisor 的 3099/3110。
- 安装包只含代码和运行时，新用户资料库为空；严禁打包作者 data、技能正文、state、集成配置或账号。
- 桌面用户主动导入的技能完整保存于其 DATA_ROOT/skills，由 `desktop-app/skill-packages.js` 唯一写入；外部宿主目录继续只读，不自动安装发现链接。
- 桌面首版不做整库迁移或远程链接抓取；分享仅导出用户所选技能包。收纳不等于 Agent 已安装或已验证运行。
- 桌面会话注入独立路径、内部端口和访问凭据；发行验证使用独立测试资料，不修改作者现有库。

- 应用资产在 `APP_ROOT`；用户数据在 `DATA_ROOT`（默认 `~/.agentboard/data`，`agentboard.config.json` 可指向别处）。代码不写数据根，数据根不提交。
- `~/.claude/` 只保留 Claude Code 原生文件（宪法、skills、memory）。Agentboard 可以读、展示、索引，但不写入、不修改、不复制
- Skills 对 Agentboard 是只读索引；`~/.claude/`、`~/.codex/`、`~/.dsh/` 里的指令文件一律不写、不比对、不派生

## 红线

- **禁止删除 `data/tools/` 下的任何 manifest 目录**，除非用户逐文件确认
- 用户说"删卡片"≠授权删文件。先问：隐藏还是删除？如果要删，列清单等确认
- 改动前先 `curl localhost:3099/api/tools` 看现状
- **会话 cwd 不得落在 `data/_runtime/` 内**——否则 checkpoint hook 会写出嵌套的 `data/_runtime/_runtime/CHECKPOINT.md`。跨目录操作用绝对路径

## 操作日志

- 写入路径：`DATA_ROOT/tips/*.md`（默认 `~/.agentboard/data/tips/*.md`）
- **不要写到 `~/.claude/tips/`** — agentboard 不读那个目录
- **写入前必须先读 `data/tips/CONSTITUTION.md`** — 格式、分类、准入五问的唯一真相源

## 运行生命周期

- **草稿有归属**：用户投喂参考（截图/资料）丢 `data/_runtime/inputs/`（**永不自动清**——投料是输入，清掉丢用户的输入）；AI 会话草稿（临时文件/验证脚本）丢 `data/_runtime/work/`。勿丢根层——清理器只认白名单子目录，散落文件没人管会积成垃圾
- 清理：`scripts/cleanup-runtime.ps1` 读 `scripts/cleanup-runtime.config.json`（阈值单源）。`work/` 按顶层草稿包的最新后代修改时间判定超 3 天，移至 `data/archive/runtime-work/批次/`，保存逐文件 SHA-256 清单并回验；不自动删除归档。含 `.keep` / `.active` 或链接的包跳过。恢复时先核对批次 `manifest.json` 与原位置无冲突，再移回对应 `source`。`-DryRun` 先演练；`-WorkOnly` 仅处理草稿，不执行 state 日志保留策略。**不清理 `inputs/`、`pids/`、`logs/`**（仅追加 cleanup.log）。Task Scheduler `AgentboardCleanup` **登录触发**，沿用既有任务。
- `data/_runtime/CHECKPOINT.md` 由 checkpoint hook 写入，有实时消费者，勿删勿移

## 服务器

- 端口 3099，进程 `dashboard`
- 进程守护由 Supervisor 管理，详见 `~/.agentboard/data/tools/supervisor/manifest.json`
- manifest 改动无需重启，每次请求都会重新扫描

## 巡检

巡检标准: `~/.inspector/projects-registry.json` — 本项目受 Inspector 巡检，检查项定义在 `inspection.json`


### 标准桌面资料库（2026-12-03）

桌面只保留同一应用，不增加复现专用运行模式。其技能只扫描当前资料库 skills，正文/资源/登记/图片/排序都在库内；包内稳定身份或库内相对路径用于技能 ID，不能用绝对路径。运行中失联须撤下内容并拒绝写入，放回自动恢复，换位置通过标准打开资料库入口。验收使用同一 EXE 移走/放回隔离资料，禁止用特殊来源配置替代。历史资料转换允许按用户本次授权复制技能完整资源，原宿主文件保持不变；这不授权以后自动扫描或复制宿主指令。

### 技能分类路由

`agentboard_find_skills` 按 capability-map 工具登记端口读取 `/api/skill-routing`；分类目录由技能模块 `state/skill-categories.json` 唯一维护。MCP 不复制分类枚举，不写宿主技能指令。返回稳定分类 ID、当前名称、目录 revision 和技能源路径，调用前读取原文件。标准服务无飞书或 GitHub 后台同步。技能库的通用书签独立保存在技能数据目录 shortcuts/links.json。个人盘点不参与本地路由，验收见 docs/SKILL-LIFECYCLE-SPEC.md P1-B。

### 分类维护与验收

工具功能和使用方式、网站三个 filter 字段、经验类型、领域、作者和原则类型由各自 schema 或 web/shared/tool-dimensions.js 提供初始值。工具状态只读，使用方式只改名排序，表单与扫描共用接入及状态判定。首次修改后以 DATA_ROOT/state/categories/{key}.json 为准。通过 /api/categories/:key 读取或保存，写入走 registry-writes，历史值按目录别名解析。AI 使用 agentboard_list_tools({catalog:true}) 读取版本、稳定 ID 和当前写入值。技能分类独立走 agentboard_find_skills。操作与验收见 docs/CATEGORY-MANAGEMENT-SPEC.md。

分类对话框、操作岛、外部入口和图标的共享源在 web/shared、web/link-controls.js 和 lib/links.js、lib/link-icons.js。技能库快捷入口存于技能模块 STATE_DIR/shortcuts/links.json，与连接器解耦。更新后运行 node scripts/sync-category-ui.js D:/workspace/capability-map 并追加 --check 复核。
