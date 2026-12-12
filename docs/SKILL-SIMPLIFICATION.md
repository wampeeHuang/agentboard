# 技能管理简化与复验 · 2026-12-12

## 现行规则

个人技能通过一只开关管理。开启后工具架的 AI 执行检索可返回，关闭后执行检索排除，盘点仍可见。AI 查到候选不代表会自动调用。系统原生技能列表、已经加载的上下文、外部应用各自独立。删除先显示影响，确认后移至同盘恢复区并撤下登记、排序及可管理的共享联接。预检不通过不执行，不用隐藏冒充删除。

旧的“有入口”表示宿主存在可发现路径，“仅入库”表示只能经工具架找到。两者都可能已开启。新版取消这两项卡片标签、库存检查面板以及手动接入步骤，日常只列个人技能。外部原件可从「状态 → 外部技能」查看。默认界面不再混入其他应用的安装目录。

## 清理与核验

独立宿主维护操作只处理清单内指向同一目标的目录联接。应用自身不写 Claude、Codex 宿主目录。清理前核验来源 ID、目标、联接类型与新 Codex 进程可见性，保存本机恢复清单。每次操作后通过保留的共享路径重算正文 SHA-256。在原路径无冲突、目标及哈希核对一致时，可用清单逐项重建联接。失效目标未恢复前不要重建失效链接。路径清单位于个人数据目录 archive/skill-entry-cleanup-20261212/restore.json，不提交。

- 48 个活跃同源双入口中，47 个来自个人库，1 个来自独立外部项目 video-talkcraft。保留共享联接，去除 48 个 Codex 专属重复联接和 47 个对应的 Claude 旧联接。desktop-delivery 原本无 Claude 联接。
- crystalize 的 Codex、Claude 和共享失效联接均已移除。共处理 98 个联接，全部原路径消失。新 Codex app-server 在操作前后各发现 138 项，按实际源路径与启用状态逐一对比无丢失。watch-video 的原生调用名为 watch。
- 普通扫描 250 个来源 ID 无增减，248 个登记全部匹配，另 2 个系统来源。仍有 4 处未形成有效正文的目录，不计入技能行，也不与下述 9 个格式问题混算。

## 洛水安装目录中的九项

仅检查现有文本和解析结果，不改动第三方应用文件。以下均未进入工具架的 AI 执行候选，不能据此判定洛水内部不可用。

| 技能 | 检查结果 |
|---|---|
| AI 小说长篇原创 | 开头有分隔符，缺结尾，名称写成 Markdown 二级标题 |
| dreamina-cli | 同上 |
| hf-novel-to-drama-script | 同上 |
| 情绪导演_skill_v21 | 直接从正文标题开始，缺 YAML 文件头 |
| screen-film-workflow | 名称写成标题，未解析到合法 name |
| 长短篇文风-建立知识库 | 中文 name 不符合当前导入规则 |
| zhihu-fiction-rewrite | 正文进入 YAML，约第 11 行解析失败 |
| InkOS 故事创作 AI | 正文进入 YAML，约第 9 行解析失败 |
| 小说性转 | 正文进入 YAML，约第 7 行解析失败 |

## 实测

两仓 npm test 39 + 79 项通过。浏览器实测 3099 内嵌、3110 独立，1440 与 390 宽度均无页面及卡片操作区横向溢出。首页 181 项，161 开启、20 关闭，外部只读 69 项。执行检索返回 193 个 ID，包含 32 个由宿主管理的可用来源，与服务端资格逐项一致。隔离两服务执行开关与删除，MCP 命中依次为 1、0、1，取消删除仍为 1，确认删除为 0，刷新后列表为 0。未试删真实技能。

## 尚未处理的引用

补充预检使用缓存关闭后的本机普通扫描快照，对 181 个个人来源调用删除计划，不确认、不改数据。111 项通过此范围预检，实际删除时还会复核包括插件在内的全部引用。69 项因清单外的宿主引用受保护，1 项「通用-去AI味重写」含 17 个嵌套技能文件，禁止整目录删除。原 48 组中的 47 个个人技能均通过此次预检，外部项目 video-talkcraft 保留原件。

69 项中有 56 个 Claude 旧引用、44 个只有 Codex 专属路径而无共享路径的来源，以及 6 个同时保留两条 Codex 路径的停用来源。集合重叠。停用项当前不被 AI 执行检索发现，重新启用前仍需收敛其路径。把 Codex 专属路径改成共享路径可能扩大可见范围，未授权不迁移。应用不向受保护宿主写入。

## 首批 48 组名单

下表对应原始库存复核中的 48 个稳定 ID，按名称排列，均已保留共享路径。

| 调用目录 | 来源 ID | 已解除联接 |
|---|---|---|
| alipay-aipay | 069b740ba35c7e00b1f0 | Codex、Claude |
| anatomy | 3a643c1486d2be80ff06 | Codex、Claude |
| anatomy-explainer-video | 453f23bfb4dc9ba6628e | Codex、Claude |
| ancient-painting-cinematic-realizer | 5bc3eb75884c8994ef78 | Codex、Claude |
| baoyu-cover-image | 96dc8129ef76bf2c0b11 | Codex、Claude |
| carl-idea-king | 0d751d579d6676e2e4ca | Codex、Claude |
| cross-domain-borrow | 01ffbf61e2061ffa6e64 | Codex、Claude |
| desktop-delivery | f9d73e6bf03726b61743 | Codex |
| drama-skills | 9f0b313974f623bc2e65 | Codex、Claude |
| dynasty-aesthetics | 92afd8aefe819a7a9bd5 | Codex、Claude |
| eli5 | fa23c8ea2977837ad7ec | Codex、Claude |
| expert-panel | 16bfd449b3105f77e66b | Codex、Claude |
| fact-check | b21381d7eb17abe3036a | Codex、Claude |
| first-principles | 560ad822245ff43807a2 | Codex、Claude |
| fontpick | 50e9cf85bc4eef413d61 | Codex、Claude |
| gathered-scenes-zine-skill | e48a01346fe96a7a967e | Codex、Claude |
| guizang-product-video-skill | 2981beedbf4ee99cee22 | Codex、Claude |
| handraw-style | 180a591dda14936be52c | Codex、Claude |
| hidden-talent | a0c99d8643b2a50ede23 | Codex、Claude |
| horizontal-vertical-analysis | e1626364915aa66f17a8 | Codex、Claude |
| ian-xiaohei-illustrations | c009f947a78332639eec | Codex、Claude |
| impeccable | 88b8a3fa1f01af551788 | Codex、Claude |
| inversion | 48d965b2704374be79e7 | Codex、Claude |
| johari-window | 4b561fddb05006c75b5d | Codex、Claude |
| kaz-leader | 7644f20d15425d25430f | Codex、Claude |
| kaz-neat-freak | 8e40417a415bf17c57fb | Codex、Claude |
| laoyeye | b258d0b04b57e256b719 | Codex、Claude |
| marketingskills | 0421c641c89652a158bb | Codex、Claude |
| matt-diagnosing-bugs | 32aa78079d8e9c32831b | Codex、Claude |
| matt-grill-me | 9defa2e1d0f7a0f26555 | Codex、Claude |
| matt-grilling | 4c64c31c63f5426d9876 | Codex、Claude |
| matt-teach | edc59ea6b6199e04e595 | Codex、Claude |
| memory-parable | adc93fbaa60f6cc08a49 | Codex、Claude |
| minimum-experiment | ca07495efbd4cd2f44ce | Codex、Claude |
| mono-color | 14fb841cd7bc03bb15d9 | Codex、Claude |
| no-fluff-output | 4f51aaecfd52b11612dc | Codex、Claude |
| novel-to-drama-pro | 762d809455475b6168cf | Codex、Claude |
| oil-ui | bb32a80d9f5eb4fba953 | Codex、Claude |
| parable | e1fce2294a3b22db3a38 | Codex、Claude |
| photo-riso-poster | 49fb8a7914ce81e036a2 | Codex、Claude |
| pm-master-skill | c5e0e7c05917b133db27 | Codex、Claude |
| reverse-teardown | b17c8aa0e1b375299fee | Codex、Claude |
| scroll-world | bdf39d230d18ad105308 | Codex、Claude |
| socratic-inquiry | 29c9e93117ad1f13257f | Codex、Claude |
| steelman-both-sides | 44079e9d11327b90b88f | Codex、Claude |
| two-layer-explain | 2c0a796d81061bba0418 | Codex、Claude |
| video-talkcraft | daa572075e130999335d | Codex、Claude |
| watch-video | ba11bd0fa4f134d0564c | Codex、Claude |
