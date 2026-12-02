# Agentboard 离线书架 · 标准化 PRD

> 版本 **V1.4** · 状态：**改造已落地、验收 25/25 通过，待你签字**（V1.0 的"已生效"标记在 V1.1 撤销）
> 修订日期 2026-12-02 · 上一版 V1.3（图标收口）；本版撤销人工确认、工具条合并为单一操作岛、修外部入口图标迟出
> 审查记录：`docs/PRD-对抗性审查报告-2026-12-02.md`

---

## 0. V1.4 改了什么（只列结构性变更）

V1.1 引入的「待审队列」把两类完全不同的事塞进了同一个篮子：机器能判的错（非法枚举、端口冲突、字段拼错）也排队等人点「通过」。结果是——**机器该当场拒绝的事，变成了人的待办**；队列常年为空，胶囊却钉在每个页面右上角。

| 根因 | V1.3 状态 | V1.4 结构 |
|---|---|---|
| 用人工审批兜住校验漏洞 | MCP 提交先入 `data/_pending/`，批准时才跑 schema（错到点「通过」才暴露） | **写入即校验**：`writes.apply()` 当场跑 schema，不通过返回 `code + 原因`、不落盘。`pending-store` / 审批端点 / 待审面板全部删除 |
| 全站常驻待办入口 | `position:fixed` 胶囊钉在每页右上，队列为 0 时仍占位 | 删除。全站不再有跨页待办；质量靠治理审计的事后巡检 |
| 待定内容无归属 | 所有类型的草稿都进同一个全局队列 | 草稿若有，只能归属到它自己的页面（经验日志的草稿在经验日志里），**不存在全站口子**。当前不实现草稿，B 类由定期 agent 整理兜底 |
| 视图切换独立成键 | 工具栏尾部一个 32px 圆钮，与左侧岛相隔 800px | 并入操作岛末段：`搜索 │ 新增 │ 视图`，一页只有一条工具条 |
| 外部入口图标迟出 | 整条入口等 `/api/links` 返回才插入 DOM，图标无宽高、22KB 大图缩到 20px | localStorage 先画一份 → 再取真值；`width/height/decoding=async`；图标下采样 168→48px（22.8KB→3.2KB） |

**A / B 两类，分别归谁**：A 类（schema、端口、枚举、路径、重复 id）= 机器 100% 拒绝，落进队列就是 bug；B 类（这条经验值不值得收录、描述是否属实）= 不做实时人工确认，交给定期 agent 巡检整理，人只看巡检结论。

## 0.1 V1.3 改了什么（只列结构性变更）

V1.2 的图标还是手画的：视图切换是两个图形叠透明度，工具条的放大镜是描边、卡片里的加号是文字 `＋`。同一类东西有几种画法，就是非标。V1.3 把**动作图标收进设计系统一条管道**，视图切换换成设计系统的图标按钮：

| 根因 | V1.2 状态 | V1.3 结构 |
|---|---|---|
| 图标各画各的 | 视图切换 1 套、工具条描边 1 套、菜单里 `＋`/`↗` 文字符号、卡片 127 个 emoji | `scripts/sync-ds-icons.js` 从 Vivi 设计系统 `media/icons` 生成 `web/shared/ds-icons.js`（逐文件 sha256 校验），页面只写语义名；14 个动作图标统一为 Heroicons Solid 20px |
| 切换按钮靠透明度暗示 | 双图形，当前模式染色、另一个 25% | 设计系统图标按钮：单个图标 = 目标视图（`view-list` ↔ `view-grid`），点击换形；`aria-pressed` + 站内 `data-tip` 气泡说明去处 |
| 提示气泡两套 | 站内已有 `.tip-bubble`（白底、自动避让视口） | 不再新增深色气泡，直接用站内唯一实现 |

## 0.1 V1.2 改了什么（只列结构性变更）

V1.1 留了一句"搜索同一范式、容器有意不同"。V1.2 把这句让步删掉了——**让步本身就是非标**：

| 根因 | V1.1 状态 | V1.2 结构 |
|---|---|---|
| 搜索按页各写一套 | 工具架用深色岛（`link-controls.js` 手写开关），经验日志/原则库用白色搜索岛（`search-island.js`），能力地图再复制一份 | 新增 `web/shared/action-island.js` **唯一工具条组件**（深色岛 = 搜索 + 新增同组），事件委托到 document，工具条被 `innerHTML` 重建也不用重新绑定；4 个页面 + 能力地图全部改用它，`search-island.js` 两仓库均删除 |
| 新增按钮两套外观 | 绿方块 `.btn-add`（96px 固定宽）与岛内文字按钮并存 | 新增动作一律进岛，`.btn-add` CSS 与引用清零 |
| 视图切换图标看不清 | 26×16 双图形、两种模式都同色，只能靠 25% 透明度区分 | 当前模式画品牌绿，另一种降到 25%，点一下即互换 |

## 0.2 V1.1 改了什么（只列结构性变更）

V1.0 的问题不是写错几个数字，而是**承诺靠"记得这么做"维持**：校验在 REST 和 MCP 各写一份、端口在三个文件各写死一次、"人确认"只存在于文案里。V1.1 把这三件事都变成了**没有第二条路可走的结构**：

| 根因 | V1.0 状态 | V1.1 结构 |
|---|---|---|
| 校验靠复制 | REST 写 tips 漏接 `validateTip`，非法 type 落盘 | 新增 `lib/registry-writes.js` **唯一写入层**，REST / MCP / 审批全部只经它；不存在第二份校验 |
| 端口靠记忆 | `3099` 写死在 server 门禁与 MCP Host 白名单，换端口读写全废 | 新增 `lib/runtime-config.js`，来源/Host 全部由实际 PORT 派生 |
| 确认靠文案 | MCP 直接落盘，"人确认"无实现 | 新增 `lib/pending-store.js` **待审队列**（V1.4 已撤销：队列把机器可判的错也推给人，见 §0） |

---

## 1. 项目背景

### 1.1 一句话定位

**书架，不是书。** Agentboard 是一个可分发的**离线本地应用骨架**：提供四类标准注册表（工具 / 网站 / 经验 / 原则）、一份外部入口表，以及一套 MCP 协议。agent 负责把本机能力"上架"（校验通过即生效），人只做事后巡检。数据永远在本机文件夹，不联网、不上传、不需要账号。

### 1.2 为什么做这次标准化

封装成桌面应用前，必须先把"混乱"从骨架里清掉，否则会被一起打包分发：

| 非标项 | 改造前 | 处置 |
|---|---|---|
| **写入通道混乱** | 24 个 REST 写路由无身份校验；agent 名义走 MCP，实际 curl 可改一切；写错不报错 | 门禁 + 唯一写入层 + 写入即校验（见 §2.2–2.6） |
| **组件不统一** | 搜索 4 种形态、图标 6 套来源、死代码资产 | 工具条统一为一个 `action-island.js`（搜 + 新增同组，5 个页面 + 能力地图），删死资产，视图切换单图标（见 §3.5） |
| **非书架功能混入** | 能力地图有「记忆」「全局宪法」tab 与飞书/GitHub 同步按钮 | UI 已剥离，能力地图只留"技能"（见 §3.4）；不可达视图的渲染代码仍在，列入清退批次 |

### 1.3 趋势依据（2026）

- MCP 已是 agent 连接工具的事实标准；A2A 管 agent 协作；Agent Skills 管流程知识。三者正是书架该提供的。
- 记忆已独立为 agent 基础设施（Mem0 / MCP memory protocol），不属于工具注册表。
- 安全从加分项变准入项：权限最小化、审计、写入即校验。对应到书架 = **唯一写入通道 + 校验即拒 + 写错报错**。

### 1.4 不做的事（Out of Scope）

- **不做公网部署 / 认证 / TLS**：绑定 `127.0.0.1`，信任边界是本机（与 Obsidian 同形态）。
- **不内置 LLM**：agent 外接（Codex / Claude / WorkBuddy），书架不绑模型、不存 key。
- **不做实时人工审批**：写入不再排队等人点通过（V1.4 撤销）；agent 写错由校验当场拒绝，语义质量靠事后巡检。
- **不批量重写历史图标**：127 个工具卡保留 emoji，SVG 迁移列入后续（见 §5）。

### 1.5 现状数字（2026-12-02 实测）

| 项 | 数值 |
|---|---|
| 工具注册表 | 127 个 `manifest.json` |
| 经验日志 | 582 条（根目录 569 + dsh 9 + cron 4） |
| 原则库 | 23 条 |
| 网站注册表 | 12 个 |
| 代码骨架 | 23MB（不含依赖）／57MB（含 `node_modules`） |
| 数据包 | 729MB（不随安装包分发） |
| REST 写路由 | 22 个（注册表写入 16 + 控制面 4 + 只读型 POST 2） |
| MCP 工具 | 10 个（只读 2 + 控制 2 + 直写 6） |

> V1.0 曾写"108 个工具 / 573 条 tips / 约 20MB"，均为旧数或估算，本版以命令输出为准。

---

## 2. 技术

### 2.1 架构（V1.1）

```
用户本机 · 全程离线
├─ 书架安装包（源码 23MB；含依赖 57MB；不含 data/）
│  ├─ server.js              Express，绑 127.0.0.1:<PORT>
│  ├─ lib/runtime-config.js   端口 / 允许来源 / 允许主机的唯一真相源
│  ├─ lib/routes.js           REST（读 + 人写入）
│  ├─ lib/mcp-http.js         MCP（agent 只读 + 控制 + 直写）
│  ├─ lib/mcp-handlers.js     10 个工具：读 2 / 控制 2 / 直写 6
│  ├─ lib/registry-writes.js  ★ 唯一写入层（校验 → 构造 → 原子落盘）
│  ├─ lib/*-schema.js         四类注册表的校验契约
│  └─ web/                    看板（原生 JS，无框架）
└─ data/（用户自己的书，可整体搬迁）
   ├─ tools/*/manifest.json   工具注册表   ← manifest-schema
   ├─ apps/*.json             网站注册表   ← validateApp
   ├─ tips/*.md               经验日志     ← validateTip
   ├─ principles/*.md         原则库       ← validatePrinciple
   └─ config/links.json       外部入口     ← validateLinkInput
```

### 2.2 三条写入路径（V1.4 定论）

| 路径 | 服务对象 | 行为 | 门禁 |
|---|---|---|---|
| **REST** `/api/*` | 人（本机看板） | 直接写，立即生效 | 必须带本机**同端口**浏览器来源，否则 403 `WRITE_VIA_MCP_ONLY` |
| **MCP** `/mcp` | agent | **直写**：`writes.apply()` 校验通过即落盘，失败回 `code + 原因` | Host/Origin 白名单由配置派生 |
| **CLI** | 脚本 | 暂不开放 | 列入后续 |

**关键规则（无例外）**：控制面（工具启停/打开）同样受门禁。V1.0 曾给 `/api/tools/(start|stop|open)` 开后门，agent 用 curl 就能启停你的进程；V1.1 已取消——agent 走 MCP 的 `start_tool` / `stop_tool`。

**威胁模型**：本机同用户下 Origin 可伪造，本层防的是"手滑、误用、agent 不理解规矩"，不防恶意；防恶意需操作系统级隔离（列入后续）。

### 2.3 唯一写入层（结构性保证）

`lib/registry-writes.js` 是 tips / principles / apps / links / tools 唯一的写入口：

- **一处校验**：每个 `createX/updateX` 内部先跑 schema，失败返回 `{ok:false, code:'VALIDATION', error}`，绝不落盘。
- **一处构造**：文件名规则、frontmatter 拼装、三态字段语义（保留/删除/更新）只实现一次。
- **一处错误映射**：`VALIDATION→400 / NOT_FOUND→404 / PROTECTED→403 / CONFLICT→409 / WRITE→500`，由 `routes.js` 的 `sendWrite()` 统一映射。
- **通道同路**：REST 与 MCP 都调用 `apply(kind, action, payload)` → 同一个 `createX`。不存在"某个通道走另一套逻辑"。

> 为什么这条最重要：V1.0 的 tips 故障不是"忘了写校验"，而是"允许存在第二份写入实现"。只要第二份存在，漏接就会再发生。

### 2.4 Schema 契约（五类，两条通道共用）

| 注册表 | 契约文件 | 校验函数 | 硬错误示例 |
|---|---|---|---|
| tools | `lib/manifest-schema.js` | `validate`（经 `prepareCreate/Update`） | 缺 description【用途】/ capability 超 30 字 / 端口冲突 |
| apps | `lib/apps-schema.js` | `validateApp` | 缺 name/address/description/host；status 非 live\|down |
| tips | `lib/tip-schema.js` | `validateTip` | type 不在五类枚举；domain/author 非法 |
| principles | `lib/principle-schema.js` | `validatePrinciple` | 缺 type/title/what/how；type 非法 |
| links | `lib/links.js` | `validateLinkInput` | label 缺失；url 非 http(s)；icon 文件名非法 |

**存量迁移**：schema 收紧后，582 条 tips 中 4 条历史值（`lesson`/`pitfall`/`domain:frontend`）会被拒编辑。已提供 `scripts/repair-legacy-data.js`（默认 dry-run，`--apply` 前自动备份），本次已执行，复检**硬错误 0**；原 `domain` 值保留在 `legacy_domain`。

### 2.5 端口与来源：配置真相源

`lib/runtime-config.js` 是唯一来源，优先级 `env PORT` > `agentboard.config.json:port` > `3099`：

- `LOCAL_ORIGINS = http://127.0.0.1:<PORT>, http://localhost:<PORT>`（不再包含无端口的裸 origin——那等于给 80 端口的任意本机页面开写权限）
- `ALLOWED_HOSTS = 127.0.0.1[:PORT], localhost[:PORT]`
- `server.js` 的门禁与 `mcp-http.js` 的 Host 白名单都从这里取值；`server.js` 不再有第二个 `PORT` 变量，也不再有 `PREFERRED_PORT` 死代码。

**为什么必须做**：打包后 3099 被占用是常态，V1.0 会表现为"页面能看、写入 403、MCP 报 Invalid Host header"，即应用半死。

### 2.6 写入即校验（V1.4 取消人确认）

```
agent 调 MCP 写工具
  → registry-writes.apply(kind, action, payload)
  → 跑 schema / 查冲突 / 派生 id
      ├─ 通过 → 原子落盘 → 返回「已写入 + 实际位置」
      └─ 失败 → 返回 isError + {code, error}，注册表不动

人  → 治理审计页「开始巡检」→ 看报告，不逐条放行
```

**为什么取消**：队列里的条目 90% 是机器可判定的错（非法枚举、缺字段、端口冲突、路径越界）。让机器判不了的事去问人是对的；让机器判得了的事去问人，等于把自己的 bug 变成人的待办。V1.4 的选择是：**能判的当场拒，判不了的交给事后巡检**，而不是把两者一起堆在右上角。

**语义质量（B 类）怎么办**：不设实时审批。规则是定期让 agent 巡检整理——查重复、查失效端口、查描述与事实不符——产出报告供人一次性处理。不做「草稿」，也不做「全站待办口子」；将来若某类内容确实需要草稿，只能挂在它自己的页面下。

**代价（写明）**：agent 写错语义（schema 允许但内容胡说）时会先进书架；防这条靠巡检频率与报告质量，不靠拦截。这是有意的取舍，不是遗漏。

---

## 3. 页面与功能

### 3.1 工具架（核心页）

| 功能 | 状态 | 说明 |
|---|---|---|
| 工具卡（启停 / 打开 / 编辑 / 排序） | 保留 | 127 张卡，manifest 唯一真相源 |
| 三维筛选（功能分类 / 接入形态 / 状态） | 保留 | 分类取值从 schema 派生 |
| 搜索 | 保留（形态见 §3.5） | 工具岛内按钮点开，筛选中按钮亮黄点 |
| 卡片 / 列表切换 | 改造 | 单 SVG 图标，当前模式画品牌绿，无文字按钮 |
| 外部入口 / 新增工具 | 保留 | links.json 走 schema 校验；入口 chips 与工具岛同排，不混入岛内 |

### 3.2 我的网站

| 功能 | 状态 | 说明 |
|---|---|---|
| 网站卡（打开 / 编辑 / 删除 / 排序） | 保留 | `apps/*.json` |
| 卡片 / 列表切换 | 保留 | 同工具架单图标 |
| 搜索 | 无 | 页面本来没有；新增按钮已并入工具岛，保持同一条工具栏节奏 |

### 3.3 经验日志 / 原则库

| 功能 | 状态 | 说明 |
|---|---|---|
| 卡片 CRUD + 筛选 | 保留 | tips / principles，全部经唯一写入层 |
| 搜索 | 改造 | 点击展开，与工具架同一组件（`action-island.js`） |
| 卡片 / 列表切换 | 保留 | 单 SVG 图标 |

### 3.4 能力地图（iframe 内嵌的独立服务）

| 功能 | 状态 | 说明 |
|---|---|---|
| 技能库存（搜索 / 排序 / 筛选） | 保留 | 书架唯一保留的能力地图视图 |
| 搜索 | 改造 | 点击展开，与工具架同一组件（`action-island.js`） |
| 「全局宪法」tab | 已剥离 | 属 agent 配置文件，不是书架管理对象 |
| 「记忆」tab | 已剥离 | 属 agent 记忆系统；`lib/memory.js` 保留但修正了 tips 路径漂移 |
| 同步飞书 / 同步仓库 / GitHub 仓库管理 | 已剥离 | 属外部服务集成，UI 不再暴露 |

### 3.5 统一组件（V1.2：容器差异已消除）

| 组件 | 现状 |
|---|---|
| 工具条（唯一） | `web/shared/action-island.js` + `.action-island`：深色胶囊，`搜索`（放大镜 + 文字 + 黄点）与 `新增` 同组、中间一条分隔线；两段都是"按钮 → 面板"，搜索面板统一 340px 宽 / 36px 高输入框，点外、Esc、焦点移出即收起。事件全部委托到 `document`，工具条被 `innerHTML` 重建也不用重绑（能力地图每次渲染都重建工具栏，靠的就是这条）。工具架 / 我的网站 / 经验日志 / 原则库 / 治理审计 / 能力地图**同一条** |
| 视图切换 | 4 页统一：设计系统图标按钮（32×32 圆形，`vv-icon-button` 形态）。**只画一个图标 = 点一下要去的地方**（卡片态显示 `view-list`，列表态显示 `view-grid`），点击即换形，`aria-pressed` 随状态；说明气泡复用站内唯一的 `data-tip → .tip-bubble`，不另造一套 |
| 图标 | 动作类图标统一从 Vivi 设计系统目录生成：`scripts/sync-ds-icons.js` 读 `media/icons/icons.json`，逐文件校验 sha256 后写成 `web/shared/ds-icons.js`，页面只用 `<i data-icon="search">` / `vviIcon('view-list')`。当前登记 14 个：search add view-list view-grid start-task menu more drag open external edit delete back refresh。新增图标只改脚本里的 `WANTED` 再 `npm run icons:sync` |
| 待审入口 | **已删除**（V1.4）：全站不再有跨页待办；写入由校验当场裁决 |

---

## 4. 验收标准与结果

> 执行时间 2026-12-02。方法：`npm test`（22 项自动化）、curl 实测、Playwright 真实浏览器。

### 4.1 写入通道与唯一写入层

| # | 验收项 | 方法 | 结果 |
|---|---|---|---|
| A1 | 无 Origin 写 `/api/*` → 403 + `WRITE_VIA_MCP_ONLY` | curl | 通过 |
| A2 | 本端口浏览器来源写 → 进入 schema；非法 tip type → 400 且**不落盘** | 自动化 + curl | 通过 |
| A3 | 控制面无 Origin（`/api/tools/stop/:id`）→ 403 | curl + 自动化 | 通过 |
| A4 | GET 读端点不受门禁影响 → 200 | curl | 通过 |
| A5 | `DELETE /api/tips/:file` 受同一门禁 | 自动化（删除路径） | 通过 |

### 4.2 端口去硬编码

| # | 验收项 | 方法 | 结果 |
|---|---|---|---|
| B1 | `PORT=3098` 下，本端口浏览器写 tips → 200 | 隔离实例 curl | 通过 |
| B2 | `PORT=3098` 下，MCP `tools/list` → 200、10 个工具 | 隔离实例 curl | 通过 |
| B3 | MCP 提交非法 tip → `isError` 且不落盘；提交合法 tip → 立即落盘 | 集成用例 | 通过 |
| B4 | 自动化用例强制断言 `port !== 3099` 仍全通 | `standard-writes.test.js` | 通过 |

### 4.3 写入即校验（V1.4）

| # | 验收项 | 方法 | 结果 |
|---|---|---|---|
| C1 | MCP 合法 tip → 立即落盘，`/api/tips` 可读到 | 集成用例 | 通过 |
| C2 | MCP 非法 tip → `isError`、返回原因、无文件落盘 | 集成用例 | 通过 |
| C3 | `/api/pending` → 404；工具清单 10 个且不含 pending/approve | 集成用例 | 通过 |
| C4 | REST 与 MCP 同走 `registry-writes.apply()`（无第二套校验） | 代码审阅 | 通过 |
| C5 | 无 Origin 的写与控制面 → 403 | 集成用例 | 通过 |
| C6 | 全站无待审胶囊；每页只有一条工具岛（含视图切换） | Playwright | 通过 |

### 4.4 Schema 与存量

| # | 验收项 | 方法 | 结果 |
|---|---|---|---|
| D1 | tips / principles / apps / links / tools 写错当场报错 | 自动化 + handler 直调 | 通过 |
| D2 | 存量 582 条 tips 硬错误 = 0 | `tip-schema.auditTips` | 通过（修复前 4 条） |
| D3 | 修复脚本默认 dry-run、`--apply` 前备份 | 实跑 | 通过 |

### 4.5 前端与架构红线

| # | 验收项 | 方法 | 结果 |
|---|---|---|---|
| E1 | 127 张工具卡渲染；切列表 127 行；零页面错误 | Playwright | 通过 |
| E2 | 四页视图切换：data-mode/data-view 翻转、localStorage、刷新保持 | Playwright | 通过 |
| E3 | 搜索：点击展开、焦点入框、筛选生效、点外关闭 | Playwright | 通过 |
| E4 | 能力地图只剩「技能」tab、同步按钮消失、搜索可用 | Playwright | 通过 |
| E5 | 全程离线：只绑 `127.0.0.1`；无账号、无上传、无 LLM 调用 | 代码审阅 + netstat | 通过 |
| E6 | 数据可整体搬迁：`data/` gitignored，`dataRoot` 可配置 | 既有设计 | 通过 |
| E7 | 图标只从设计系统注册表出：页面无手写 `<svg>` 动作图标，未登记的名字会被测试拦下 | `ds-icons.test.js`（4 条）+ `npm run icons:sync` | 通过 |
| E8 | 视图切换：单图标=目标视图，点击换形，`aria-pressed` 与 localStorage 同步 | Playwright 4 页实测 | 通过 |

---

## 5. 后续（本次不做）

1. **上架协议 SKILL.md**：告诉接手新机器的 agent 如何盘点、提交、等待确认。优先于 Electron。
2. **Electron 封装**：端口已去硬编码，封装不会因端口冲突半死；打包需把 `node_modules` 一并带入（离线不可现场安装）。
3. **CLI 通道**：与 REST/MCP 共用唯一写入层。
4. **工具清退**：按「无端口 / 无入口 / 长期未打开 / 已被替代」出候选清单，人工确认后下线卡片（下一步）。
5. **图标渐进统一**：127 个 manifest 的 emoji → SVG。
6. **更强身份校验**：为 REST 引入本机进程级凭证，堵住伪造 Origin（防恶意场景）。

---

## 6. 修订记录

| 版本 | 日期 | 修改内容 |
|---|---|---|
| V1.0 | 2026-12-02 | 初版：写入通道唯一化、REST 门禁、schema 全覆盖、搜索/视图/图标统一、能力地图剥离 |
| **V1.4** | 2026-12-02 | 撤销人工确认：删除待审队列/审批端点/全站胶囊，MCP 改为校验后直写；视图切换并入操作岛；外部入口先画缓存、图标下采样 |
| **V1.1** | 2026-12-02 | 对抗性审查后重构：①唯一写入层（修 REST tips 绕过 schema）②端口配置真相源（修换端口读写全废）③待审队列（落实人确认）④取消控制面门禁豁免⑤校正全部数字与口径⑥状态由"已生效"改"待签字" |
| **V1.3** | 2026-12-02 | 图标收口：`sync-ds-icons.js` 从设计系统生成图标表（sha256 校验），动作图标统一 Heroicons Solid；视图切换改设计系统图标按钮（单图标=目标视图，点击换形）；新增 4 条图标守卫用例 |
| **V1.2** | 2026-12-02 | 工具条统一：`action-island.js` 唯一组件（搜索 + 新增同组），4 页 + 能力地图全部换装；`search-island.js` 两仓库删除；`.btn-add` 清零；视图切换当前模式画品牌绿 |

---

## 附录 A · 审查问题闭环表

| 审查项 | 等级 | 处置 | 证据 |
|---|---|---|---|
| §2.3 "三条通道共用 schema" 不成立（REST tips 绕过） | P0 | 唯一写入层；REST tips 改为 `writes.createTip/updateTip` | 用例 A2；实测非法 type → 400 且无文件 |
| 端口写死 3099（REST 403 / MCP Invalid Host） | P0 | `runtime-config.js` 派生来源与 Host | 用例 B1–B4；3098 全通道实测 |
| "人确认"无实现 | P0 | V1.1 用待审队列补；V1.4 判定该方案把机器可判的错推给人，撤销，改为写入即校验 | 用例 C1–C6 |
| 搜索"全站一种形态"不成立 | P0 | 彻底统一：`action-island.js` 唯一组件，工具架/我的网站/经验日志/原则库/治理审计/能力地图同款；`search-island.js` 两仓库删除 | §3.5；Playwright 实测 5 个入口开合、黄点、筛选 |
| 108 / 573 / 20MB / 14 端点 数字错误 | P1 | 全部以实测数字替换 | §1.5 |
| 控制面豁免未披露 | P1 | 取消豁免并写入规则 | 用例 A3 |
| "表单全部 schema 派生"不准确 | P1 | 修订为 apps/principles 已派生，tools 表单仍手写 | §2.4 注 |
| 缺 MCP 接口契约表 | P2 | 见 §2.2 与 `mcp-handlers.js` 的 10 个工具定义 | — |
| 缺存量数据体检 | P2 | 修复脚本 + 复检 0 错误 | 用例 D2/D3 |
| 门禁未测 DELETE | P2 | 补用例 A5 | 自动化 |
| `openFolder` 重复定义 / `PREFERRED_PORT` 死代码 | P3 | 已删除 | 代码审阅 |
| "已生效"无评审 | P2 | 状态改"待你签字" | 本页页眉 |

## 附录 B · 已知差异（不假装统一）

1. **共享组件的两份副本**：`web/shared/action-island.js` 与 `web/shared/ds-icons.js` 在本仓与能力地图仓库各一份（能力地图是独立服务，跨 origin 无法共用）。均可用脚本重建（`npm run icons:sync` 可指定 `--out`），但**无自动同步机制**；改一处必须改另一处，校验命令见附录 C。
2. **两类图标仍没进注册表**：侧栏 7 个绿底方块是品牌插画（设计系统目录无对应语义），未替换；卡片 127 个 emoji 与 `shared/logos/` SVG 覆盖层并存，属工具卡数据层，迁移列入后续。
3. **语义质量无实时拦截**：schema 允许但内容不实的条目会先进书架；靠定期巡检发现，不靠审批拦截（见 §2.6 代价）。
4. **Origin 门禁强度**：仅防手滑；同用户进程可伪造。真正的隔离需 OS 级方案。
5. **能力地图的不可达视图**：宪法 / 记忆 / 巡检的渲染函数与 `.search-box` 样式仍在源码中（UI 无可达入口）。不影响使用，但属于"已断链未清尸"，随工具清退一并处理。

## 附录 C · 共享组件一致性校验

```bash
sha256sum C:/Users/Administrator/.agentboard/web/shared/action-island.js \
          D:/workspace/capability-map/web/shared/action-island.js
sha256sum C:/Users/Administrator/.agentboard/web/shared/ds-icons.js \
          D:/workspace/capability-map/web/shared/ds-icons.js
```
同组两行哈希一致即未漂移。若后续要根治，把该文件抽成私有包或让能力地图从书架读取（需处理跨 origin）。
