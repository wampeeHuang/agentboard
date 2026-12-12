# 个人技能精简建议 · 2026-12-12

只读建议，未删除、停用或迁移。以当前项目的新 Codex 进程 skills/list、技能服务 /api/capabilities 和工具架 agentboard_find_skills 两种意图按 ID 对账，不包含未启用的插件缓存。星级是个人评价，未评分不能推断为低频。

## 目标与口径

- 普通扫描 250 个来源，个人 181 个（161 开启、20 关闭），外部 69 个。执行检索 193 个来源，按名称去重 174 个。Codex 原生启用 138 项。两者有交集，不能相加。
- 138 项包括 89 个个人主入口、31 个同样进入工具架执行检索的外部来源、17 个额外插件入口和 1 个嵌套重复。另有 1 个外部来源只在工具架可检索。按来源并集计，目前共 211 个入口记录。
- 假设外部来源不变且不建立额外入口，建议保留 49 个个人主技能。工具架执行侧预计 49 + 32 = 81，Codex 如统一发现全部个人主技能预计 49 + 31 + 17 = 97，跨两侧按来源合并预计 98。个人目录另有 20 个已关闭项，不计入启用数。扫描器原始总数不会随之降到 99。
- 收敛手段是减少独立技能，不新增可见性开关或另建分类。内部资料按需读取，避免新建嵌套 SKILL.md。目标是按真实发现结果复验，不将精简方案视为已达标。

## 先处理真正占用原生列表的项目

evidence-based-reviews 在主目录和 references/upstream/SKILL.md 被 Codex 列了两次。保留上游资料，改成普通参考文件时同步更新主入口引用。vivi-design-system、nuwa-skill、通用-去AI味重写的目录分别检测到 5、16、18 份同名文件（含主文件），统一发现之前需逐一验证。不要将整个根目录直接映射到宿主。

下列分组覆盖 112 个当前开启的个人技能。带 ★ 的目前也在 Codex 原生列表内，数字是星级。各组主入口替换方案均需验证，禁止按列表直接批删。

### 优先核对后删个人副本 · 19 项，原生 0 项

18 项飞书与系统 skill-creator 均有另一个启用的同名来源。逐项检查本地修改、依赖路径、版本及授权，保留唯一可工作的来源。若个人版有定制，先迁移差异。

- lark-base · 未评 · cd78f4734d0dec36a631
- lark-doc · 未评 · c3ceaac072c33d82ae43
- lark-whiteboard · 未评 · 382b173dfe331d69be2c
- lark-markdown · 未评 · 1382cd0d3a9e613d141e
- lark-sheets · 未评 · ea5030f347cdbfc88f8d
- lark-slides · 未评 · f649154f421b0ed65b7f
- lark-drive · 未评 · 963e5dc626107570c74b
- lark-wiki · 未评 · d27afb2f35a0f15cb657
- lark-skill-maker · 未评 · fc84e223afd94238faf2
- lark-openapi-explorer · 未评 · 67695d916a47b05e288f
- lark-shared · 未评 · fc984eaf7afe64149e6a
- lark-event · 未评 · f9ce47c78754bd4bda6e
- lark-approval · 未评 · d57b407fd33b1da1bdf0
- lark-task · 未评 · ade342f74e027b040e93
- lark-calendar · 未评 · 7fa2877856fdb8c20bc4
- lark-workflow-standup-report · 未评 · d8ee11928b7f517590fa
- lark-contact · 未评 · a315482a42cc3897ef02
- lark-im · 未评 · 584b727554366b844d1f
- skill-creator · 4 · 99be6027e44b272413b9

### 旧版替换试验 · 3 项，原生 2 项

B5 与 B7、V8 30s 与 V9 30s、极简纸刊与外部 v0.3 各用相同输入对比。只有新版完整覆盖旧输出合同才能删。

- ★ luoshui-novel-to-drama-b5 · 3 · 8b8b83d6bd33ebc27e73
- ★ luoshui-storyboard-v8-30s · 未评 · 377101cad9024a4ab70b
- gc-minimal-zine-poster · 未评 · 74a2d65b20ba28308f66

### 思考方法归入 laoyeye · 24 项，原生 24 项

同一上游。主入口当前会调用子技能，先改成按需读普通资料，验证用户点名调用限制及退路。life-design 已关闭，保留关闭语义。

- ★ eli5 · 2 · fa23c8ea2977837ad7ec
- ★ carl-idea-king · 2 · 0d751d579d6676e2e4ca
- ★ cross-domain-borrow · 2 · 01ffbf61e2061ffa6e64
- ★ expert-panel · 2 · 16bfd449b3105f77e66b
- ★ fact-check · 2 · b21381d7eb17abe3036a
- ★ first-principles · 2 · 560ad822245ff43807a2
- ★ hidden-talent · 2 · a0c99d8643b2a50ede23
- ★ horizontal-vertical-analysis · 2 · e1626364915aa66f17a8
- ★ inversion · 2 · 48d965b2704374be79e7
- ★ kaz-neat-freak · 2 · 8e40417a415bf17c57fb
- ★ johari-window · 2 · 4b561fddb05006c75b5d
- ★ kaz-leader · 2 · 7644f20d15425d25430f
- ★ matt-diagnosing-bugs · 2 · 32aa78079d8e9c32831b
- ★ matt-grill-me · 2 · 9defa2e1d0f7a0f26555
- ★ matt-grilling · 2 · 4c64c31c63f5426d9876
- ★ matt-teach · 2 · edc59ea6b6199e04e595
- ★ memory-parable · 2 · adc93fbaa60f6cc08a49
- ★ minimum-experiment · 2 · ca07495efbd4cd2f44ce
- ★ no-fluff-output · 2 · 4f51aaecfd52b11612dc
- ★ parable · 2 · e1fce2294a3b22db3a38
- ★ reverse-teardown · 2 · b17c8aa0e1b375299fee
- ★ socratic-inquiry · 2 · 29c9e93117ad1f13257f
- ★ steelman-both-sides · 2 · 44079e9d11327b90b88f
- ★ two-layer-explain · 2 · 2c0a796d81061bba0418

### 网文工具箱归入 story · 12 项，原生 0 项

主入口明确使用 /story-* 及 /browser-cdp。先把依赖改成内部流程，保留脚本、工作目录与授权边界。浏览器能力还有其他调用方时另保留。

- story-cover · 未评 · b36f6fd60115099d1ee9
- story-deslop · 未评 · cf38bfe1f5b35eb91cff
- story-import · 未评 · d3a57b78ae49c7effbd6
- story-long-analyze · 未评 · 57fae959adaa2cb485ef
- story-long-scan · 未评 · 309f6765e2fcb891efaa
- story-long-write · 未评 · aa57527e4eebb080b8bf
- story-review · 未评 · e65899784482fe08eaf1
- story-setup · 未评 · d1c2c54a14b09bd022ab
- story-short-analyze · 未评 · ebe0ee9ba299a4b0002e
- story-short-scan · 未评 · 4ac8f692de3babc97c27
- story-short-write · 未评 · f4d6b474927b7fc37507
- browser-cdp · 未评 · 04afb4c043b1bfab2e36

### 写作编辑与去味 · 8 项，原生 0 项

将写作链并入 story，去味规则归入通用-去AI味重写。先核对相互引用。humanizer 与内置规则需比对，不能直接移除。

- 通用-作者风格进化 · 未评 · de075c38a18f9fdfa8ee
- 通用-多平台小说适配 · 未评 · 848432bc52904093bf3d
- 通用-多平台输出编排 · 未评 · 287ab1d54200ee0e8003
- 通用-大纲审阅优化闭环 · 未评 · ec8573d097f0496ca514
- 通用-审阅章节正文 · 未评 · 918c343639d7e635ae8d
- 通用-提纯多平台母稿 · 未评 · 1144675a800a0560ed5f
- 通用-正文润色 · 未评 · 917e2f2befaf89e6e40c
- humanizer · 未评 · 9261ba419f848d02fc76

### 小说改编五步 · 5 项，原生 0 项

归入 novel-to-drama-pro 或 drama-skills，保留各步骤的文件格式和专用校验脚本。不是简单重复。

- novel-outline · 未评 · ff2596e2e1b47aed0299
- novel-script · 未评 · 452af2374b944c11e5d7
- novel-storyboard · 未评 · 88ca0ef24412b0388ad3
- novel-art · 未评 · 716bb53a13a243864850
- novel-characters · 未评 · 63feeffb360d96c6ce7a

### 图表和架构图 · 3 项，原生 2 项

以 archify 统一入口，保留 SVG、Obsidian 和规则校验等差异功能。

- ★ diagram-design · 未评 · 0110ff125612f6a379e1
- svg-arch · 未评 · 344bad3c0c96014c2d18
- ★ arch-diagram · 2 · 902f1e486869674d2cc0

### 相邻工作流 · 9 项，原生 2 项

截图归 local-vision，项目初始化归 workspace-governor，写作归 evolution-cat-article，字幕归视频流程，打包归 desktop-delivery，审稿归 B7，30 秒分镜作为 V9 参数，分享卡归图文流程。先验独有输出。

- screenshot-vision · 未评 · 419d3cc77da147f24be0
- project-init · 2 · ef5d7555065baacd7097
- evolution-cat-writer · 未评 · d4739dea8cb7e02bad7d
- ★ persona-article · 未评 · afb2059663e3c9e20378
- video-subtitle-burn · 未评 · 68b326086b6b891dd55d
- xhs-minitool-packager · 未评 · 53cb0471c19504f95160
- screenwriter-skill · 未评 · c75d3383389c2f4a065c
- ★ luoshui-storyboard-v9-30s · 未评 · 8b8ca0bfa948a2942309
- share-card-kit · 未评 · b6bed9bbe56a54aaa0e7

### 视觉风格与模板 · 11 项，原生 7 项

按输出类型收为图文和海报工具的普通模板与参考资料。保留原作者、授权及范例。独立风格不代表重复。

- ★ dynasty-aesthetics · 3 · 92afd8aefe819a7a9bd5
- ★ ian-xiaohei-illustrations · 4 · c009f947a78332639eec
- ★ photo-riso-poster · 3 · 49fb8a7914ce81e036a2
- ★ gathered-scenes-zine-skill · 3 · e48a01346fe96a7a967e
- make-tape-collage · 未评 · fcddc8b95dec064ce6bc
- travel-memory-sticker-card · 未评 · 28ee21d939045423997f
- y2k-pop-poster · 未评 · 6324f6923884d98d080f
- ★ baoyu-cover-image · 未评 · 96dc8129ef76bf2c0b11
- make-photo-stamp-archive · 未评 · 677ac44597102cd7d759
- ★ handraw-style · 未评 · 180a591dda14936be52c
- ★ ancient-painting-cinematic-realizer · 2 · 5bc3eb75884c8994ef78

### 专项取舍 · 18 项，原生 10 项

这些用途有独立价值，不能因未打星判为没用。优先作为既有设计、写作、视频、采集或交付流程的专项步骤。没有可用替代时与保留名单一换一。anatomy 与讲解视频有依赖，必须一起处理。

- ★ huashu-design · 未评 · 1d0be856f0990115866d
- netease-music-upload-prep · 未评 · 5857ef06ae91daff5faf
- ★ snowflake-novel-writer · 未评 · 54c144aab686bd064062
- canvas-ia · 未评 · 58f918fef9929b122a83
- code-review · 未评 · 927a9467044cb7b08825
- ★ affine-ce-graph-workbench · 未评 · 62b07f10385106a62381
- ★ layout-factory · 未评 · aa14657b6b9bc2809ae3
- ★ guizang-product-video-skill · 未评 · 2981beedbf4ee99cee22
- ★ alipay-aipay · 未评 · 069b740ba35c7e00b1f0
- douyin-feishu-collect · 未评 · c2142799e0b816df18c2
- ★ anatomy-explainer-video · 未评 · 453f23bfb4dc9ba6628e
- gemini-tts · 未评 · 4dd26b56b6e8fbe43183
- short-drama-remake · 未评 · 7993b10ee124a105761d
- product-launch-video · 未评 · 9aca6b1be15d36310195
- ★ wechat-channels-download · 未评 · c1a9853fb727c0595a9a
- luoshui-prompt-vault · 未评 · 5f0f979014f7c7bf91d1
- ★ anatomy · 3 · 3a643c1486d2be80ff06
- ★ scroll-world · 未评 · bdf39d230d18ad105308

## 建议保留的 49 个主技能

优先保留已验证的核心工作流、个人原创、重要项目依赖与专门设备工作流。相机导入按功能独特性保留。此清单是取舍建议。

- vivi-design-system · 视觉与设计
- evidence-based-reviews · 调研与决策
- web-design-standards · 视觉与设计
- evolution-cat-infographic · 写作与文档
- marketingskills · 运营与分发
- evolution-cat-article · 写作与文档
- local-vision · 开发与工具
- oil-ui · 视觉与设计
- impeccable · 视觉与设计
- camera-import · 开发与工具
- evolution-cat-video · 视频与短片
- perspective-router · 调研与决策
- wechat-article-reader · 写作与文档
- nuwa-skill · 调研与决策
- smart-search · 开发与工具
- neat-freak · 写作与文档
- playwright · 开发与工具
- vercel-deploy · 开发与工具
- video-transcript · 写作与文档
- xhs-content-ingest · 运营与分发
- github-mgmt · 开发与工具
- xhs-knowledge-video · 视频与短片
- archify · 视觉与设计
- workspace-governor · 技能与工作区治理
- workspace-keeper · 技能与工作区治理
- drama-skills · AI 短剧与漫剧
- screenplay-writer · AI 短剧与漫剧
- social-image-publisher · 运营与分发
- xhs-skill-publisher · 运营与分发
- video-catwave · 视频与短片
- mono-color · 视觉与设计
- novel-to-drama-pro · AI 短剧与漫剧
- story · 写作与文档
- watch-video · 视频与短片
- 通用-去AI味重写 · 写作与文档
- solution-design · 调研与决策
- ux-decision-review · 调研与决策
- huashu-research · 调研与决策
- laoyeye · 调研与决策
- desktop-delivery · 开发与工具
- asset-review · 技能与工作区治理
- brand-building-skills · 调研与决策
- drama-storyboard-json · AI 短剧与漫剧
- fontpick · 视觉与设计
- kin-director · AI 短剧与漫剧
- luoshui-novel-to-drama-b7 · AI 短剧与漫剧
- luoshui-screenplay-doctor-b7 · AI 短剧与漫剧
- luoshui-storyboard-v9-15s · AI 短剧与漫剧
- pm-master-skill · 调研与决策

## 已关闭的 20 项

删除这些不会降低当前启用数量，不作为本次达标手段。

short-drama-director、life-design、matrix-image-publisher、skill-craftsmanship-framework、lark-apps、lark-attendance、lark-mail、lark-minutes、lark-note、lark-okr、lark-vc、lark-vc-agent、lark-workflow-meeting-summary、publish-kit、agentboard-service-recovery、hermes-jev-skills、minitool-zip-builder、remove-ai-watermarks、windows-desktop-app-to-agentboard、xiaohongshu-ai-workbench

## 验收

每批核对受影响入口与依赖，试跑有代表性的无副作用任务，保留可以恢复的原件。用新 Codex 进程和 MCP 复查数量、同名项和关键技能。任何必要能力消失均先恢复，再调整保留名单。
