# Agentboard · 工具架

> One manifest.json = one controllable tool. Dashboard for humans, API + MCP for agents.

Agentboard is a local tool control plane. Drop a `manifest.json` in the `tools/` directory and it auto-discovers the tool, detects port status, and provides one-click start/stop. Same registry serves both the browser dashboard and the MCP protocol AI agents use.

## What is this?

你机器上跑着十几个本地服务——ComfyUI、Ollama、Stable Diffusion、各种 Web UI。记不住端口号，不知道哪个在跑，想停一个找不到进程。Agentboard 解决这件事。

[技能管理与验收](docs/SKILL-SIMPLIFICATION.md) · 个人技能通过开关控制 AI 检索，点击垃圾桶预检、确认删除。「状态」可查看外部技能及隐藏项。飞书等快捷入口只用于跳转。工具的「移除登记」只删除 manifest.json，不备份。保留目录、程序与运行进程，可用原 ID 重新登记。

**一张卡片一个工具。** 每个工具一个 manifest.json 文件，仪表盘自动发现。绿色 = 运行中，灰色 = 已停止。点按钮启动/停止，点链接打开。刷新即更新，不需要重启。

**卡片 / 列表双视图。** 工具架、我的网站、经验日志、原则库右上角可切换：卡片看识别信息，列表一屏看更多行、按列比较状态与入口，并就地操作。两种视图共用筛选和动作，选择按页面记住；工具架和我的网站的列表首列带六点手柄，可直接拖拽排序。


**人也看，AI 也调。** 同一个工具注册表，浏览器里是可视仪表盘，API 和 MCP 协议给 AI agent 调用。人点按钮，AI 调接口——同一份真相，两个平面。

**文件即注册，无数据库。** 在 `tools/` 下建目录、放 manifest.json，工具就上架了。删掉目录就下架。没有中心配置，没有 YAML 编排。

想让你的 AI agent 帮你建一套？往下看。

## App / Data boundary

- **App root**：克隆/安装目录，装代码：`server.js`、`lib/`、`web/`、`docs/`、`examples/`、`scripts/`。
- **Data root**：默认 `~/.agentboard/data`（由 `agentboard.config.json` 指向，`AGENTBOARD_HOME` 可覆盖）：`tools/`、`apps/`、`tips/`、`principles/`、`state/`、`config/`、`_runtime/`、`archive/`、`skills/`。
- 个人卡片是数据，不是应用代码；`apps/`、`tips/`、`principles/` 的卡片默认不进 Git，只保留宪法/契约。
- 数据包搬迁：停 dashboard 后执行 `npm run data:move -- D:\AgentboardData`；脚本只复制 `data/`、切换 `agentboard.config.json` 指针，不删除旧数据，验证 `/api/boundary` 后再清理。
- `npm run init` 只补目录、三份宪法和 `examples/` 模板；已存在的数据不覆盖。
- 单用户、本地优先，不要求账号/登录；只监听 `127.0.0.1`。详见 [docs/DATA-BOUNDARY.md](docs/DATA-BOUNDARY.md) 与 [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)。
- 侧栏底部「应用与数据」只呈现两张文件夹（应用文件夹 / 个人数据文件夹）+ 未解耦/已解耦状态，只提供打开文件夹；工具架搜索旁的 `＋` 管理外部入口。

---

## Quick Start (告诉你的 AI agent 照着做)

### 1. Prerequisites

- **Node.js 18+** — verify: `node --version`
- **Git** — verify: `git --version`
- OS-level port detection works out of the box on all platforms — no extra dependencies

### 2. Clone

```bash
git clone https://github.com/wampeeHuang/agentboard.git ~/agentboard
```

Windows PowerShell: `~` works. Windows cmd: replace `~` with `%USERPROFILE%`.

数据默认在 `~/.agentboard/data`（`agentboard.config.json` 指向）；如果那里已有数据，`npm run init` 不会覆盖。

### 3. Install

```bash
cd ~/agentboard
npm install
```

Two dependencies: `express` (web server) and `@modelcontextprotocol/sdk` (MCP protocol). Installs in seconds.

### 4. Start

```bash
npm run init     # 只补目录、宪法和示例；已有数据不覆盖
npm start
```

Expected output: `Agentboard http://localhost:3099`

**Verify**: `curl http://localhost:3099/api/tools` returns JSON. If port 3099 is in use, set `PORT=3098 node server.js`.

The dashboard opens at `http://localhost:3099` with the data root's tools; on an empty data root `npm run init` copies two example manifests.

### 5. Register your first tool

Copy an example and customize, or create from scratch:

```bash
cp -r examples/hello-server ~/.agentboard/data/tools/my-server
# edit ~/.agentboard/data/tools/my-server/manifest.json with your paths and ports
```

Or create a directory and manifest manually:

```
~/.agentboard/
├── README.md              项目入口（人读，Quick Start / 治理入口）
├── LICENSE                许可
├── .gitignore             忽略规则
├── package.json           依赖（express + MCP SDK）
├── package-lock.json
├── AGENTS.md               治理宪法（架构 / 原则 / 边界）
├── CLAUDE.md              Claude 适配层（@AGENTS.md）
├── inspection.json        巡检检查项
├── agentboard.config.json 当前数据包指针（本机，gitignored）
├── agentboard.config.example.json 数据包指针示例
├── server.js              REST + Dashboard 装配（127.0.0.1:$PORT）
├── start.js               启动入口（kill-port → server.js）
├── lib/                   后端核心（双平面共享）
│   ├── routes.js          REST 路由（/api/*、7 页、挂载 /mcp）
│   ├── tool-registry.js   核心逻辑：scanTools / 启停 / 端口查重 / ${AGENTBOARD_DATA} 解析
│   ├── manifest-schema.js Manifest 契约唯一真相源
│   ├── mcp-http.js        MCP Streamable HTTP（POST /mcp）
│   └── __tests__/         冒烟测试（node:test）
├── web/                   Dashboard 前端
├── desktop/               已废弃的托盘宿主（只留源码作写法参考，不参与运行）
├── .claude/               Claude Code 项目级配置（不进版本库）
├── data/                  数据包根（可整体复制/搬迁；默认 ~/.agentboard/data）
│   ├── agentboard-data.json  数据包清单
│   ├── tools/             工具架卡
│   ├── apps/              我的网站卡
│   ├── tips/              经验日志卡
│   ├── principles/        原则库卡
│   ├── config/            外部入口 links.json
│   ├── state/             运行态快照 + migrations
│   ├── _runtime/          短期运行现场
│   ├── archive/           退场归档
│   ├── skills/            本地 skills
│   └── _knowledge_base/   本机调研投料与派生知识稿（gitignored）
├── examples/              tools 卡模板（copy 到 data/tools/）
├── docs/                  文档（不带 archive）
├── mechanisms/            系统机制说明
└── scripts/               初始化、清理、文档清单、data:move 一键搬迁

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
```

**Minimum viable manifest:**

```json
{
  "name": "My Server",
  "description": "A demo HTTP server",
  "capability": "Demo server",
  "owner": "自建",
  "icon": "🚀",
  "version": "1.0.0",
  "category": "设施",
  "port": 3456,
  "url": "http://localhost:3456",
  "projectPath": "/home/me/my-project",
  "startCommand": "cd /home/me/my-project && python server.py",
  "stopCommand": "npx kill-port 3456"
}
```

**Platform-specific `startCommand`:**

| Platform | Example |
|----------|---------|
| macOS / Linux | `cd /home/me/project && python server.py` |
| Windows (cmd) | `cd /d C:\Users\me\project && python server.py` |
| Windows cross-platform | `node C:/Users/me/project/server.js` (forward slashes work in Node) |

`stopCommand`: `npx kill-port <port>` works on all platforms. Requires internet on first run (to download the `kill-port` package). For offline, use platform-specific killers: `taskkill /F /IM python.exe` (Windows) or `pkill -f "python server.py"` (Linux/Mac).

**No restart needed.** The dashboard picks up new manifests on every page load / API request. `curl http://localhost:3099/api/tools` shows the new tool immediately.

### 6. (Optional) Keep it running

Agentboard stops when you close the terminal. To keep it alive:

| Platform | Method |
|----------|--------|
| Windows | Task Scheduler or `Start-Process -WindowStyle Hidden node server.js` |
| macOS | `launchctl` |
| Linux | `systemd --user` |

---

## Dual-plane Architecture

| Plane | Protocol | Entry | Consumer | Write rule |
|-------|----------|-------|----------|------------|
| **Human** | REST HTTP | `http://127.0.0.1:$PORT` | Browser dashboard | writes directly; requires a same-port browser origin |
| **AI Agent** | MCP JSON-RPC over Streamable HTTP | `lib/mcp-http.js` (POST `/mcp`) | Claude Code, Cursor, Windsurf, etc. | **write-through**: validated and applied immediately; errors returned, no human approval queue |

Both planes share one truth source: `tools/{id}/manifest.json`. All registry writes go through a single layer — `lib/registry-writes.js` (validate → build → atomic write) — so no channel can bypass schema. Port, allowed origins and MCP hosts come from `lib/runtime-config.js`; nothing hardcodes 3099.

> 当前作者机的默认部署是 `APP_ROOT = ~/.agentboard`，`DATA_ROOT = ~/.agentboard/data`。独立安装时应用代码在 `APP_ROOT`，个人数据在 `DATA_ROOT`（默认 `APP_ROOT/data`）；见 [docs/DATA-BOUNDARY.md](docs/DATA-BOUNDARY.md)。

```
~/.agentboard/
├── README.md              项目入口（人读，Quick Start / 治理入口）
├── LICENSE                许可
├── .gitignore             忽略规则
├── package.json           依赖（express + MCP SDK）
├── package-lock.json
├── AGENTS.md               治理宪法（架构 / 原则 / 边界）
├── CLAUDE.md              Claude 适配层（@AGENTS.md）
├── inspection.json        巡检检查项
├── server.js              REST + Dashboard 装配（127.0.0.1:$PORT）
├── start.js               启动入口（kill-port → server.js）
├── lib/                   后端核心（双平面共享）
│   ├── routes.js          REST 路由（/api/*、7 页、挂载 /mcp）→ /api/registry 从真源生成（AI 面）
│   ├── tool-registry.js   核心逻辑：scanTools 三段验证 / 启停 / 端口查重
│   ├── manifest-schema.js Manifest 契约唯一真相源（字段 / 分类 / 校验）
│   ├── mcp-http.js        MCP Streamable HTTP（POST /mcp，JSON-RPC 2.0）
│   ├── mcp-handlers.js    11 个 agentboard_* MCP 工具（只读/控制/直写）
│   ├── static.js / api-page.js / self-check.js / ops-log.js / crash-guard.js / tip-schema.js / apps-schema.js / principle-schema.js / brand-drift.js / card-drift.js / tree-drift.js / docs-fresh.js / schema-loader.js
│   ├── __tests__/         冒烟测试（node:test）
│   │   ├── helpers.js      测试工具
│   │   ├── fixtures.js     测试夹具
│   │   └── smoke.test.js   冒烟入口
├── web/                   Dashboard 前端
│   ├── index.html         7 页（工具架 / 技能库 / 我的网站 / 经验日志 / 原则库 / 治理审计 / 说明书）
│   ├── _tokens.css        品牌 token 唯一银行（换肤改这一个文件）
│   ├── _style.css         组件 + 页面级样式（引用 _tokens.css 变量）
│   ├── _script.js         渲染 / 交互
│   ├── shared/            tips 面板 + 图标资源（tips-panel.css · tips-panel.js · icon-lib.js · ds-icons.js · logos/）
│   └── logo.svg
├── tools/                 工具架卡（宪法 = AGENTS.md；形状 = lib/manifest-schema.js）
├── apps/                  我的网站卡（宪法 = apps/CONSTITUTION.md；形状 = lib/apps-schema.js）
├── examples/             tools 卡模板（copy 到 tools/）
├── tips/                  经验日志卡（宪法 = tips/CONSTITUTION.md；形状 = lib/tip-schema.js）
├── principles/            原则库卡（宪法 = principles/CONSTITUTION.md；形状内嵌宪法 §四）
├── docs/                  文档（不带 archive）
├── mechanisms/            系统机制说明
├── state/                 运行态（api-calls · commands 快照）
├── _runtime/              运行产物（pids / events.jsonl / logs; gitignored）
└── archive/               退场归档（可删的留存区，担心删早了先留；唯一一处）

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

---

## Governance（治理入口）

治理层一份真相，人 AI 各走一扇门，同源不漂移：

- **人** — 治理宪法在 [`AGENTS.md`](AGENTS.md)：架构 / 治理原则（第一性）/ 骨件边界 / 资产边界 / 工具调用协议。README 只做入口不抄内容，`AGENTS.md` 是唯一真相源，改文件即改文档。
- **AI** — `GET /api/registry` 从真源生成三篇：治理宪法（AGENTS.md）+ Manifest Schema（lib/manifest-schema.js 实时字段表）+ 真相源索引（指针直指各数据家）。

每条治理主题只有一个家：`AGENTS.md`（宪法）、`lib/manifest-schema.js`（契约）、`web/_tokens.css`（设计 token，品牌基因契约在 `vivi-design-system/brand-dna.md`）、`tips/CONSTITUTION.md`（日志格式）、`AGENTS.md` 的应用层与数据层边界（落盘规则）。要改规矩，改真源文件，视图自动变。

---

## MCP: Connecting AI Agents

After agentboard is running, tell your AI agent how to find it:

**Claude Code** (`~/.claude/settings.json`):

```json
{
  "mcpServers": {
    "agentboard": {
      "type": "streamableHttp",
      "url": "http://127.0.0.1:3099/mcp"
    }
  }
}
```

**Claude Desktop** (`%APPDATA%\Claude\claude_desktop_config.json` on Windows, `~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "agentboard": {
      "type": "streamableHttp",
      "url": "http://127.0.0.1:3099/mcp"
    }
  }
}
```

**Cursor** (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "agentboard": {
      "type": "streamableHttp",
      "url": "http://127.0.0.1:3099/mcp"
    }
  }
}
```

**Windsurf** (`~/.codeium/windsurf/mcp_config.json`) — same format as Cursor.

Restart your editor after adding the config. The agent gains 6 tools:

| MCP Tool | What it does |
|----------|-------------|
| `agentboard_find_skills` | Search skills using the current category catalog from capability-map |
| `agentboard_list_tools` | List all tools with running status, ports, conflicts |
| `agentboard_get_tool` | Get one tool's full details (conflicts, agent_notes) |
| `agentboard_start_tool` | Start a tool (checks port conflicts first) |
| `agentboard_stop_tool` | Stop a tool |
| `agentboard_create_tool` | Register a new tool (writes manifest with schema validation) |
| `agentboard_update_tool` | Update an existing tool's manifest fields |

**Agent workflow** — the agent should follow this sequence every time:

```
1. agentboard_list_tools → find target tool
2. Read conflicts → any running conflict? Stop it first or pick alternative
3. Read agent_notes → known pitfalls? Check before acting
4. tool is stopped → agentboard_start_tool
5. tool is running → call the tool directly
```

---

## Manifest Reference

### Required fields

| Field | Type | Description |
|-------|------|-------------|
| `name` | string | Display name |
| `description` | string | Tool description. Recommended format: 【用途】【何时用】【何时不用】【返回】 |
| `capability` | string | One-line task description (≤30 chars). Agents use this to decide which tool fits the task |
| `owner` | string | `自建` (self-hosted) / `外部` (external service) — 可选 |

### All fields

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `name` | string | — | Display name. `id` is auto-derived from the directory name |
| `description` | string | — | Tool description |
| `capability` | string | — | One-line task description (≤30 chars) |
| `owner` | string | — | 自建 / 外部（可选，旧字段不显示不筛选） |
| `icon` | string | `""` | Emoji icon |
| `version` | string | `""` | Version number |
| `category` | string | `""` | 模型 / Agent / 设施 / 获取 / 查阅 / 创作 / 职能 |
| `order` | number | `0` | Sort weight (lower = first) |
| `port` | number | — | Primary port |
| `ports` | number[] | — | Multiple ports (use instead of `port`) |
| `url` | string | — | Runtime URL |
| `projectPath` | string | — | Working directory for startCommand |
| `startCommand` | string | — | Shell command to start the tool |
| `stopCommand` | string | — | Shell command to stop the tool |
| `preStart` | string | — | Cleanup command run BEFORE each start (clear lock files, kill stale ports). Failures don't block startup |
| `type` | string | `"service"` | service / cli / folder / group / script |
| `conflicts` | string[] | `[]` | Tool IDs that can't run simultaneously. Manifest declares IDs — runtime auto-enriches with port conflict objects and displays them in the dashboard |
| `agent_notes` | string | `""` | Pitfall notes for AI agents. Written in natural language — the agent reads before acting |
| `trigger` | string | `""` | Trigger command (script type) |
| `children` | string[] | `[]` | Child tool IDs (group type) |
| `publicUrl` | string | — | Public-facing URL if deployed |
| `apiBase` | string | — | API base URL for model-type tools |
| `dashboard` | object | — | Embedded dashboard config |
| `disabled` | boolean | `false` | Disabled tools show dimmed, excluded from start/conflict detection |
| `runtime` | object | — | `{language, version, manager, note}` — runtime environment metadata |

### Virtual tools (link-only cards)

Omit `port` and `startCommand`. Fill `name`, `url`, `owner`, `capability`, `description`. The card becomes a clickable link — no process management.

---

## API

Base: `http://localhost:3099`

### Tool management

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api` | API discovery (all endpoints + manifest schema) |
| `GET` | `/api/tools` | List all tools with live running status |
| `GET` | `/api/tools/:id` | Single tool detail |
| `POST` | `/api/tools/start/:id` | Start a tool |
| `POST` | `/api/tools/stop/:id` | Stop a tool |
| `POST` | `/api/tools` | Create a tool `{id, name, port, ...}` |
| `PUT` | `/api/tools/:id` | Update a tool |
| `POST` | `/api/tools/reorder` | Reorder `{items: [{id, order}]}` |

### Health & stats

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health report (crashes, abnormal exits, uptime) |
| `GET` | `/api/stats` | API call stats (by caller/operation/tool) |

### Agent usage examples

```bash
# List all tools
curl http://localhost:3099/api/tools

# Start a tool
curl -X POST http://localhost:3099/api/tools/start/my-server

# Stop a tool
curl -X POST http://localhost:3099/api/tools/stop/my-server

# Verify startup (wait a few seconds for port to come up)
curl -s http://localhost:3099/api/tools | node -e "var d='';process.stdin.on('data',function(c){d+=c});process.stdin.on('end',function(){var t=JSON.parse(d);var m=t.tools.find(function(x){return x.id==='my-server'});console.log(m?m.running:'not found')})"
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3099` | Dashboard port. Fails loudly if occupied — no silent fallback |
| `AGENTBOARD_HOME` | `~/.agentboard` | Data root directory |
| `AGENTBOARD_TOOLS_DIR` | `~/.agentboard/data/tools` | Where manifest directories are scanned |

---

## Platform Support

| Platform | Port detection | Process launcher |
|----------|---------------|-----------------|
| Windows | `netstat -ano` | `cmd /c` |
| macOS | `lsof -i` | `sh -c` |
| Linux | `ss -tlnp` | `sh -c` |

Same codebase, all three platforms, zero native dependencies.

---


## 诚实边界

- **仅限 localhost。** 无认证、无 TLS、无用户隔离——信任边界是文件系统。任何能写 `~/.agentboard/data/tools/` 的人都能执行任意 shell 命令。不要暴露到公网，不要绑定 0.0.0.0
- **不做进程监控（Supervisor 的职责）。** agentboard 启动/停止工具，不保证它们活着。进程守护交给 [supervisor](https://github.com/wampeeHuang/supervisor)
- **不适合多用户。** 单用户设计，无权限系统、无多租户
- **Manifest 是唯一真相源。** 不运行时编辑 manifest 文件会立即生效——没有"提交"按钮，不需要重启。这也是陷阱：格式错误会静默降级，务必用 schema 验证
- **已注册工具需要手动配置。** agentboard 不扫描系统自动发现已有服务——每个工具必须手动创建 manifest。这是有意为之：自动发现 = 安全隐患

## 设计哲学 · Design Principles


- **Filesystem as registry** — No database. No YAML orchestrator. No schema migrations. Add file = register. Delete file = unregister.
- **OS-level truth** — Port status comes from the OS network stack, not HTTP ping. (Pingable ≠ healthy. Timeout ≠ port not listening.)
- **Shared core logic** — `lib/tool-registry.js` is the one source of truth. `server.js` (REST) and `lib/mcp-http.js` (MCP) are thin protocol adapters.
- **Agent-first** — All operations are HTTP calls. No SDK, no new tools to learn.
- **Fixed port** — Dashboard is always `:3099`. Port conflicts fail loudly — discoverability beats fault tolerance.

## Security

Agentboard is designed for **localhost only**. No auth, no TLS, no user isolation. The trust boundary is the filesystem — anyone who can write to `~/.agentboard/data/tools/` can already execute arbitrary shell commands. **Do not expose to the network.** Do not bind to `0.0.0.0`.

## License

MIT
