// lib/manifest-schema.js — manifest 标准唯一真相源
// 被 tool-registry.js (写入校验) 和 lib/mcp-http.js (MCP 巡检) 共享

var path = require('path');
var fs = require('fs');
var child_process = require('child_process');
var paths = require('./paths');

var PLATFORM = process.platform;

// 系统运行目录——tools/ 下非工具的运行时产物（_runtime 写 checkpoint），扫描时跳过
var SYSTEM_DIRS = ['_runtime'];

// ── 字段定义 ──

var REQUIRED_ALL = ['name', 'description', 'capability', 'category', 'conflicts'];
var REQUIRED_SERVICE = ['startCommand', 'stopCommand'];
var OWNER_VALUES = ['自建', '外部'];
var TYPE_VALUES = ['service', 'cli', 'api', 'folder', 'group'];
var CATEGORY_VALUES = ['模型', 'Agent', '设施', '获取', '查阅', '创作', '职能'];

// ── 分类定义 (frontmatter — 校验门禁第一步: AI 必须先读此块再赋 category) ──
// 每项含: desc(一句话定义), scent(命中该类的关键词), anti(容易误归进来的反例)
var CATEGORY_DEFINITIONS = {
  '模型': {
    desc: 'AI 模型能力：本地推理或云端 API 的调用入口（本地/远程由 loc 字段区分）',
    scent: ['模型', 'LLM', '推理', '视觉', '语音', '生图', '模型服务', '模型端点', '模型聚合', '网关'],
    anti: '本地/远程用 loc 字段区分，不拆进分类。模型管理/聚合/中继网关归此类'
  },
  'Agent': {
    desc: '自主 Agent、多步任务执行、工具调用机器人',
    scent: ['自主Agent', '多步任务', '编排Agent', 'orchestrator', '自主决策', '任务编排', 'Agent协作'],
    anti: '不是所有自动化脚本。必须有自主决策+多步执行能力的 Agent'
  },
  '设施': {
    desc: '基础设施、服务器、数据库、存储、部署运维',
    scent: ['Docker', 'nginx', '部署运维', 'cron调度', '消息队列', '缓存服务', '组网', '代理服务'],
    anti: '不是工具运行需要的环境，而是管理基础设施的工具本身'
  },
  '获取': {
    desc: '数据抓取、爬虫、API 客户端、信息提取',
    scent: ['抓取', '爬虫', 'scraper', '数据提取', '数据采集', '拉取数据', '同步数据', '导入数据'],
    anti: '仅用于主动拉入数据的工具，不含只读浏览'
  },
  '查阅': {
    desc: '只读浏览、查看、目录、画廊、参考资料',
    scent: ['目录', '画廊', 'catalog', 'gallery', 'viewer', '查阅资料', '参考手册', '百科', '索引', '只读浏览', '总览', '策展', '信息源'],
    anti: '只读消费，不含编辑或创作工具'
  },
  '创作': {
    desc: '内容创作、生成、设计、编辑工具',
    scent: ['生成内容', '设计工具', '编辑工具', '写作', '绘图', '视频制作', '音频处理', '混音', '排版', '品牌设计', '图像编辑', '分镜', '图生视频', '剪映'],
    anti: '用于产出新内容，不含只读浏览'
  },
  '职能': {
    desc: '业务职能工具、领域专用（财务/人事/行政/运营）',
    scent: ['财务', '人事', '行政', '报销', '审批', '考勤', '税务', 'HR系统', '业务运营'],
    anti: '通用工具不归此类，必须是绑定特定业务职能的'
  }
};

var FIELD_RULES = {
  name:        { type: 'string', minLen: 1, label: '显示名称' },
  description: { type: 'string', minLen: 10, pattern: /【用途】[\s\S]*【何时用】|【何时用】[\s\S]*【用途】/, label: '描述(需含【用途】【何时用】)' },
  capability:  { type: 'string', minLen: 2, maxLen: 30, label: '一句话任务描述' },
  owner:       { type: 'enum', values: OWNER_VALUES, label: '所有者(可选)' },
  port:        { type: 'number', label: '端口' },
  ports:       { type: 'array', label: '多端口' },
  conflicts:   { type: 'array', label: '互斥工具 id（GPU 独占：comfyui/stable-diffusion/minicpm-v/ace-step；无冲突留空数组）' },
  rating:      { type: 'number', label: '评分(0-5，0=未评)' },
  startCommand:{ type: 'string', minLen: 1, label: '启动命令' },
  openCommand: { type: 'string', minLen: 1, label: '运行中再次打开命令' },
  stopCommand: { type: 'string', minLen: 1, label: '停止命令' },
  category:    { type: 'string', label: '分类' },
  categoryAck: { type: 'boolean', label: '分类已确认' },
  loc:         { type: 'enum', values: ['本地', '远程'], label: '运行位置' },
  url:         { type: 'string', label: '运行时URL' },
  publicUrl:   { type: 'string', label: '公网URL(双栖：本地进程 + 公网已部署)' },
  projectPath: { type: 'string', label: '项目路径' },
  processPath: { type: 'string', label: '桌面进程可执行路径' },
  apiKeyName:  { type: 'string', label: '密钥环境变量名' },
  trigger:     { type: 'string', label: '命令触发词' },
  agent_notes: { type: 'string', label: 'AI踩坑笔记' },
  type:        { type: 'enum', values: TYPE_VALUES, label: '卡片类型' },
  disabled:    { type: 'boolean', label: '已停用' },
  runtime:     { type: 'object', label: '运行时', props: {
    language: { type: 'enum', values: ['python','node','go','rust','cpp','csharp','ruby','java','shell','other'], label: '语言' },
    version:  { type: 'string', label: '版本号' },
    manager:  { type: 'enum', values: ['pip','npm','pnpm','yarn','cargo','go-mod','bundler','maven','none'], label: '包管理器' },
    note:     { type: 'string', label: '备注' }
  } }
};

// ── 辅助函数 ──

function expandEnvVars(p) {
  if (!p) return p;
  return String(p)
    .replace(/\$\{AGENTBOARD_DATA\}/g, paths.DATA_ROOT)
    .replace(/%AGENTBOARD_DATA%/gi, paths.DATA_ROOT)
    .replace(/\$env:AGENTBOARD_DATA/gi, paths.DATA_ROOT)
    .replace(/%([^%]+)%/g, function (_, name) {
      return process.env[name] || '%' + name + '%';
    });
}

function winPath(p) {
  if (!p) return p;
  p = expandEnvVars(p);
  var m = p.match(/^\/([a-zA-Z])\//);
  return m ? m[1].toUpperCase() + ':\\' + p.slice(3) : p;
}

var SHELL_BUILTINS = [
  'cd', 'chdir', 'dir', 'echo', 'set', 'rem', 'md', 'mkdir', 'rd', 'rmdir',
  'del', 'erase', 'copy', 'move', 'ren', 'rename', 'type', 'cls', 'exit',
  'pushd', 'popd', 'call', 'start', 'title', 'path', 'prompt', 'color',
  'date', 'time', 'verify', 'vol', 'label', 'subst', 'if', 'for', 'goto'
];
var PS_CMDLET_RE = /^[A-Z][a-zA-Z]+-[A-Z][a-zA-Z]+$/;

function isShellBuiltin(exe) {
  return SHELL_BUILTINS.indexOf(exe.toLowerCase()) >= 0 || PS_CMDLET_RE.test(exe);
}

function parseMainExe(cmd) {
  if (!cmd) return null;
  // 复合命令只取最后一段；管道的可执行文件是管道头，不是管道尾（Out-Null/taskkill 之类）
  var groups = cmd.split(/&&|\|\|/);
  var group = groups[groups.length - 1].trim();
  var first = group.split('|')[0].trim();
  var match = first.match(/^"([^"]+)"|^(\S+)/);
  if (!match) return null;
  var exe = match[1] || match[2];
  return (exe && !isShellBuiltin(exe)) ? exe : null;
}

function checkExeExists(exe, projectPathWin) {
  var exeExpanded = expandEnvVars(exe);
  if (fs.existsSync(exeExpanded)) return true;
  if (projectPathWin) {
    var absInProject = path.join(projectPathWin, exeExpanded);
    if (fs.existsSync(absInProject)) return true;
    if (!path.extname(exeExpanded) && fs.existsSync(absInProject + '.exe')) return true;
  }
  try {
    var whichCmd = PLATFORM === 'win32' ? 'where' : 'which';
    child_process.execSync(whichCmd + ' "' + exeExpanded.replace(/"/g, '\\"') + '"', {
      timeout: 3000, encoding: 'utf8', windowsHide: true
    });
    return true;
  } catch (_) { return false; }
}

// ── 校验单个 manifest ──

function validate(mf) {
  if (mf && mf.category) mf = {...mf, category:require('./category-catalog').resolve('category',mf.category)};
  var errors = [];
  var warnings = [];

  if (!mf || typeof mf !== 'object') return { ok: false, errors: ['manifest is not an object'], warnings: [] };

  REQUIRED_ALL.forEach(function (f) {
    if (!mf[f]) errors.push('缺少必填字段: ' + f + ' (' + FIELD_RULES[f].label + ')');
  });

  if (mf.apiKeyName !== undefined && (typeof mf.apiKeyName !== 'string' || (mf.apiKeyName && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(mf.apiKeyName)))) {
    errors.push('apiKeyName 只接受环境变量名，请勿填写密钥内容');
  }

  if (mf.owner && OWNER_VALUES.indexOf(mf.owner) === -1) {
    errors.push('owner 值无效: "' + mf.owner + '"，合法值: ' + OWNER_VALUES.join('|'));
  }

  if (mf.type && TYPE_VALUES.indexOf(mf.type) === -1) {
    errors.push('type 值无效: "' + mf.type + '"，合法值: ' + TYPE_VALUES.join('|') + '。选错=卡片无按钮');
  }

  if (mf.category && CATEGORY_VALUES.indexOf(mf.category) === -1) {
    errors.push('category 值无效: "' + mf.category + '"，合法值: ' + CATEGORY_VALUES.join('|'));
  }

  if (mf.loc && ['本地', '远程'].indexOf(mf.loc) === -1) {
    errors.push('loc 值无效: "' + mf.loc + '"，合法值: 本地|远程');
  }

  // 分类语义校验 (门禁第二步: keyword 交叉验证 — 检查描述词是否指向其他分类)
  if (mf.category && CATEGORY_VALUES.indexOf(mf.category) !== -1) {
    var catWarnings = crossValidateCategory(mf);
    warnings = warnings.concat(catWarnings);
  }

  if (mf.capability && mf.capability.length > 30) {
    warnings.push('capability 超长: ' + mf.capability.length + ' 字符 (建议≤30)');
  }

  // 描述三段式：用途+何时用 必填（何时不用/返回 为推荐）
  if (mf.description && !/【用途】[\s\S]*【何时用】|【何时用】[\s\S]*【用途】/.test(mf.description)) {
    errors.push('description 需同时含【用途】与【何时用】段');
  }

  // 描述不得重复槽位事实：端口只住 manifest port 字段，写两处必漂移
  if (mf.description && /【端口】/.test(mf.description)) {
    warnings.push('描述含【端口】与端口槽位重复——端口只写 manifest port 字段');
  }

  var hasPort = mf.port || (mf.ports && mf.ports.length > 0);
  if ((mf.type || 'service') === 'service' && hasPort) {
    REQUIRED_SERVICE.forEach(function (f) {
      if (!mf[f]) errors.push('service 类型缺少: ' + f + ' (' + FIELD_RULES[f].label + ')');
    });
  }

  if (mf.port && !/^\d+$/.test(String(mf.port))) errors.push('port 应为数字');
  if (mf.ports && !Array.isArray(mf.ports)) errors.push('ports 应为数组');

  // 评分槽位：0-5 整数，0 = 未评；卡片/表单都写这个值
  if (mf.rating !== undefined && mf.rating !== null && mf.rating !== '') {
    var ratingNum = Number(mf.rating);
    if (!/^\d+$/.test(String(mf.rating)) || ratingNum < 0 || ratingNum > 5) {
      errors.push('rating 应为 0-5 的整数（0=未评）');
    }
  }

  // conflicts 槽位统一：REQUIRED_ALL 已强制字段存在，此处校验格式
  if (mf.conflicts !== undefined && !Array.isArray(mf.conflicts)) {
    errors.push('conflicts 应为数组（互斥工具 id 列表，无冲突写空数组 []）');
  } else if (Array.isArray(mf.conflicts)) {
    mf.conflicts.forEach(function (c) {
      if (typeof c !== 'string') errors.push('conflicts 元素应为字符串（工具 id），发现: ' + JSON.stringify(c));
    });
  }

  if (!mf.agent_notes) warnings.push('建议填写 agent_notes（AI 踩坑笔记）');

  return { ok: errors.length === 0, errors: errors, warnings: warnings };
}

// ── schema 合规巡检 ──

function auditAll(dirs) {
  var searchDirs = (dirs && dirs.length > 0) ? dirs : [paths.TOOLS_DIR];

  var issues = [];
  var items = [];
  var total = 0;
  var totalErrors = 0;
  var totalWarnings = 0;

  searchDirs.forEach(function (dir) {
    if (!fs.existsSync(dir)) return;
    var entries = fs.readdirSync(dir, { withFileTypes: true });
    entries.forEach(function (e) {
      if (!e.isDirectory() || e.name.startsWith('.') || SYSTEM_DIRS.indexOf(e.name) >= 0) return;
      var mfPath = path.join(dir, e.name, 'manifest.json');
      if (!fs.existsSync(mfPath)) return;
      total++;
      var mf;
      try { mf = JSON.parse(fs.readFileSync(mfPath, 'utf8')); } catch (_) {
        var bad = { id: e.name, name: '', errors: ['manifest.json 不是合法 JSON'], warnings: [] };
        issues.push(bad);
        items.push(bad);
        totalErrors++;
        return;
      }
      var result = validate(mf);
      items.push({ id: e.name, name: mf.name || '', errors: result.errors, warnings: result.warnings });
      if (result.errors.length > 0 || result.warnings.length > 0) {
        issues.push({ id: e.name, name: mf.name || '', errors: result.errors, warnings: result.warnings });
        totalErrors += result.errors.length;
        totalWarnings += result.warnings.length;
      }
    });
  });

  issues.sort(function (a, b) { return b.errors.length - a.errors.length || b.warnings.length - a.warnings.length; });
  return { ok: totalErrors === 0, total: total, errors: totalErrors, warnings: totalWarnings, issues: issues, items: items };
}

// ── 运行时漂移检测 ──
// 检查 manifest 声明与文件系统/进程表的实际状态是否一致。
// 检查项是写死的——不加抽象的间接层。要加新检查直接加代码。

function auditRuntime(dirs, listeningPorts) {
  var searchDirs = (dirs && dirs.length > 0) ? dirs : [paths.TOOLS_DIR];

  var issues = [];
  var total = 0;
  var totalErrors = 0;
  var totalWarnings = 0;

  searchDirs.forEach(function (dir) {
    if (!fs.existsSync(dir)) return;
    var entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

    entries.forEach(function (e) {
      if (!e.isDirectory() || e.name.startsWith('.') || SYSTEM_DIRS.indexOf(e.name) >= 0) return;

      var mfPath = path.join(dir, e.name, 'manifest.json');

      // 孤儿目录
      if (!fs.existsSync(mfPath)) {
        issues.push({ id: e.name, name: e.name, errors: ['孤儿目录: 工具目录存在但无 manifest.json'], warnings: [] });
        totalErrors++;
        total++;
        return;
      }

      var mf;
      try { mf = JSON.parse(fs.readFileSync(mfPath, 'utf8')); } catch (_) { return; }

      // 停用工具不参与运行时漂移检查：disabled 的工具本就不该跑，
      // startCommand 可执行文件缺失是预期状态（对齐 supervisor.js 跳过 disabled）。
      if (mf.disabled) return;

      total++;

      var errors = [];
      var warnings = [];

      // projectPath 存在性
      if (mf.projectPath) {
        var ppWin = winPath(mf.projectPath);
        if (!fs.existsSync(ppWin)) errors.push('projectPath 不存在: ' + mf.projectPath);
      }

      // startCommand 可执行文件
      if (mf.startCommand) {
        var exe = parseMainExe(mf.startCommand);
        if (exe) {
          var ppWin = mf.projectPath ? winPath(mf.projectPath) : null;
          if (!checkExeExists(exe, ppWin))
            errors.push('startCommand 可执行文件缺失: ' + exe + ' (不在 PATH 也不在项目目录)');
        }
      }

      if (mf.processPath && !fs.existsSync(winPath(mf.processPath))) {
        errors.push('processPath 不存在: ' + mf.processPath);
      }

      // stopCommand 可执行文件
      if (mf.stopCommand) {
        var stopExe = parseMainExe(mf.stopCommand);
        if (stopExe && stopExe !== parseMainExe(mf.startCommand || '')) {
          var ppWin = mf.projectPath ? winPath(mf.projectPath) : null;
          if (!checkExeExists(stopExe, ppWin))
            warnings.push('stopCommand 可执行文件缺失: ' + stopExe);
        }
      }

      // 端口监听
      if (listeningPorts && listeningPorts.size > 0) {
        var allPorts = (mf.ports && mf.ports.length > 0) ? mf.ports : (mf.port ? [mf.port] : []);
        allPorts.forEach(function (p) {
          if (!listeningPorts.has(p))
            warnings.push('声明端口 ' + p + ' 未在监听 (工具可能已停止)');
        });
      }

      if (errors.length > 0 || warnings.length > 0) {
        issues.push({ id: e.name, name: mf.name || e.name, errors: errors, warnings: warnings });
        totalErrors += errors.length;
        totalWarnings += warnings.length;
      }
    });
  });

  issues.sort(function (a, b) { return b.errors.length - a.errors.length || b.warnings.length - a.warnings.length; });
  return { ok: totalErrors === 0, total: total, errors: totalErrors, warnings: totalWarnings, issues: issues };
}

// ── 分类语义交叉校验 (门禁第二步) ──
// 从 name + capability + description 提取关键词，与 CATEGORY_DEFINITIONS 做匹配打分。
// 如果最高分指向的分类 ≠ 声明分类，发出 WARNING 并引用定义原文，倒逼 AI 重读 frontmatter。

// 词边界匹配: 防止子串误命中 (如 "pullmd" 匹配 "llm")
// 规则: 关键词前后必须是非字母数字字符 (空格/标点/CJK/行首/行尾)
function matchTerm(text, keyword) {
  var idx = text.indexOf(keyword);
  if (idx === -1) return false;
  var before = idx === 0 ? ' ' : text.charAt(idx - 1);
  var after = idx + keyword.length >= text.length ? ' ' : text.charAt(idx + keyword.length);
  return !/[a-zA-Z0-9]/.test(before) && !/[a-zA-Z0-9]/.test(after);
}

function crossValidateCategory(mf) {
  // 分类已确认：声明该 category 是刻意选择（对照过 CATEGORY_DEFINITIONS），跳过关键词门禁提示
  if (mf && mf.categoryAck === true) return [];
  var textStr = ((mf.name || '') + ' ' + (mf.capability || '') + ' ' + (mf.description || '')).toLowerCase();
  var declared = mf.category;
  var scores = {};
  var totalHits = 0;

  Object.keys(CATEGORY_DEFINITIONS).forEach(function (cat) {
    var hits = 0;
    var def = CATEGORY_DEFINITIONS[cat];
    def.scent.forEach(function (kw) {
      if (matchTerm(textStr, kw.toLowerCase())) hits++;
    });
    scores[cat] = hits;
    totalHits += hits;
  });

  // 无关键词命中 → 无法判断，放行
  if (totalHits === 0) return [];

  // 找最高分分类
  var bestCat = null;
  var bestScore = -1;
  Object.keys(scores).forEach(function (cat) {
    if (scores[cat] > bestScore) {
      bestScore = scores[cat];
      bestCat = cat;
    }
  });

  // 声明分类得分最高 → 通过
  if (bestCat === declared) return [];

  // 声明分类得了 0 分，但其他分类有命中 → 强警告
  var declaredScore = scores[declared] || 0;
  var def = CATEGORY_DEFINITIONS[bestCat];
  var declaredDef = CATEGORY_DEFINITIONS[declared];

  var matchedWords = def.scent.filter(function (k) { return matchTerm(textStr, k.toLowerCase()); });

  if (declaredScore === 0 && bestScore > 0) {
    return [
      '【分类门禁】声明的 category="' + declared + '" (' + declaredDef.desc + ')，' +
      '但名称/描述中的关键词全部指向 category="' + bestCat + '" (' + def.desc + ')。' +
      '命中词: ' + matchedWords.join('、') + '。' +
      '请对照 CATEGORY_DEFINITIONS 重新选择分类，或确认这是否是误判。'
    ];
  }

  // 声明分类有命中但不是最高 → 弱警告
  if (declaredScore > 0 && bestScore > declaredScore) {
    return [
      '【分类门禁】声明的 category="' + declared + '" 得分 ' + declaredScore + '，' +
      '但 category="' + bestCat + '" 得分 ' + bestScore + ' (' + def.desc + ')。' +
      '命中词: ' + matchedWords.join('、') + '。' +
      '请确认是否选对了最贴切的分类。'
    ];
  }

  return [];
}

// ── 孤儿目录检测 ──
// 检查 tools/*/ 下每个目录是否都有 manifest.json
function auditOrphans(dirs) {
  var searchDirs = (dirs && dirs.length > 0) ? dirs : [paths.TOOLS_DIR];

  var orphans = [];
  var total = 0;

  searchDirs.forEach(function (dir) {
    if (!fs.existsSync(dir)) return;
    var entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    entries.forEach(function (e) {
      if (!e.isDirectory() || e.name.startsWith('.') || SYSTEM_DIRS.indexOf(e.name) >= 0) return;
      total++;
      var mfPath = path.join(dir, e.name, 'manifest.json');
      if (!fs.existsSync(mfPath)) {
        orphans.push({ id: e.name, name: e.name });
      }
    });
  });

  var errors = orphans.length;
  return { ok: errors === 0, total: total, errors: errors, orphans: orphans };
}

// ── 表单契约（唯一真相源：dashboard 工具表单从这里渲染，禁止前端手写字段副本） ──
// input id = f-*（填表/收集读同一 id）；section = 分区（自动编号 1..6）；
// cg = 类型门控容器（applyFormType 切显隐，id = cg-{cg}）；row = 同行分组（≥3→row3，2→row2）；
// formTypes = 该字段生效的卡片类型；newOnly = 仅新建显示输入框（编辑锁定为目录名）。

var FORM_TYPES = [
  { value: 'service', label: '服务 — 常驻后台', title: '常驻后台进程，可启动停止。含本地 API 服务。' },
  { value: 'cli',     label: '命令 — 用完就走', title: '按需使用的命令行工具，有触发词时可填写。' },
  { value: 'api',     label: 'API — 外部服务',  title: '外部供应商服务，本地无进程，只填 API 地址 + 密钥，不可启动停止。' },
  { value: 'folder',  label: '文件夹 — 项目目录', title: '项目目录，不可运行，点开直接看项目。' },
  { value: 'group',   label: '组 — 多工具编排',  title: '多个工具的编排。' }
];

// 分类 → 建议类型（suggestType 用：选完自动建议，可改）
var CAT_SUGGEST = {
  '模型': 'service', 'Agent': 'service', '创作': 'service',
  '获取': 'api', '职能': 'cli', '设施': 'service', '查阅': 'service'
};

var CATEGORY_OPTIONS = CATEGORY_VALUES.map(function (c) {
  return { value: c, label: c, title: (CATEGORY_DEFINITIONS[c] && CATEGORY_DEFINITIONS[c].desc) || '' };
});
var LOC_OPTIONS = [
  { value: '本地', label: '本地', title: '本机进程/目录，本地运行' },
  { value: '远程', label: '远程', title: '外部 API/站点，云端运行' }
];
var RUNTIME_OPTIONS = [{ value: '', label: '未指定' }].concat(FIELD_RULES.runtime.props.language.values);

var TOOL_FIELDS = [
  // ── 身份 ──
  { key: 'name', input: 'f-name', label: '名字', type: 'text', required: true, placeholder: '例：MiniCPM-V 4.6', tooltip: '必填，≥2 字', row: 'id', section: '身份' },
  { key: 'id', input: 'f-id', label: 'ID', type: 'text', newOnly: true, placeholder: '小写英文+连字符，例：minicpm-v', tooltip: '必填，agent 用它定位 tools/{id}/。只能小写英文 + 数字 + 连字符（a-z 0-9 -），字母开头。建议直接用工具名做 ID（如 comfyui、deepseek-api），中文/大写会难倒 agent。', row: 'id', section: '身份' },
  { key: 'version', input: 'f-version', label: '版本', type: 'display', displayHtml: '<div class="auto-val" id="f-version">—</div>', row: 'id', section: '身份' },
  { key: 'icon', input: 'f-icon', label: '图标', type: 'icon', placeholder: '例：🖼️（空 = 用名字首字）', tooltip: 'emoji 图标，卡片 Header 显示。空 = 用名字首字', section: '身份' },

  // ── 功能 ──
  { key: 'description', input: 'f-func', label: '功能一句话', type: 'textarea', rows: 2, required: true, placeholder: '例：本地视觉模型，理解图片内容（OCR / 描述 / 问答）。', tooltip: '必填，≥10 字', section: '功能' },
  { key: 'capability', input: 'f-cap', label: '能力（AI 路由用）', type: 'text', placeholder: '例：本地视觉模型理解图片', tooltip: '一句话能力，AI 判断这工具能不能干某活的信号。留空 = 保存时自动用「用途」前30字', section: '功能' },

  // ── 分类 ──
  { key: 'category', input: 'f-category', label: '功能分类', type: 'select', options: CATEGORY_OPTIONS, required: true, onchange: 'suggestType()', row: 'cls', section: '分类' },
  { key: 'categoryAck', input: 'f-category-ack', label: '分类已确认', type: 'checkbox', tooltip: '对照 CATEGORY_DEFINITIONS 确认分类正确后勾选，跳过关键词门禁提示。误报才勾，真存疑先去查分类定义', section: '分类' },
  { key: 'loc', input: 'f-loc', label: '运行位置', type: 'select', options: LOC_OPTIONS, required: true, onchange: 'suggestType()', row: 'cls', section: '分类' },
  { key: 'type', input: 'f-form', label: '类型', type: 'select', options: FORM_TYPES, required: true, onchange: 'applyFormType()', row: 'cls', section: '分类' },
  { key: 'dims', label: '派生展示（自动，从类型推导）', type: 'display', displayHtml: '<div class="auto-val" style="gap:16px;font-family:var(--font-body)"><span id="f-dims-acc"></span></div>', section: '分类' },

  // ── 调用方式（cg 门控） ──
  { key: 'port', input: 'f-port', label: '端口', type: 'text', placeholder: '例：8080', cg: 'service', formTypes: ['service'], row: 'srv1', section: '调用方式' },
  { key: 'url', input: 'f-url', label: '页面 URL', type: 'text', placeholder: '例：http://localhost:8080', cg: 'service', formTypes: ['service'], row: 'srv1', section: '调用方式' },
  { key: 'publicUrl', input: 'f-public-url', label: '公网 URL', type: 'text', placeholder: '例：https://forma.evopearl.com', tooltip: '双栖：本地有进程 + 公网已部署。填了卡片出「公网 ↗」', cg: 'service', formTypes: ['service'], section: '调用方式' },
  { key: 'apiBase', input: 'f-api', label: 'API 地址', type: 'text', placeholder: '例：…/v1/chat/completions', cg: 'service', formTypes: ['service'], row: 'srv1', section: '调用方式' },
  { key: 'startCommand', input: 'f-start', label: '启动命令', type: 'text', tooltip: '服务填写端口后必填', placeholder: '例：node server.js', cg: 'service', formTypes: ['service'], row: 'srv2', section: '调用方式' },
  { key: 'stopCommand', input: 'f-stop', label: '停止命令', type: 'text', tooltip: '服务填写端口后必填', placeholder: '例：node stop.js', cg: 'service', formTypes: ['service'], row: 'srv2', section: '调用方式' },
  { key: 'projectPath', input: 'f-path', label: '项目路径', type: 'text', placeholder: '例：D:\\tools\\minicpm-v', tooltip: '进程工作目录', cg: 'service', formTypes: ['service'], section: '调用方式' },

  { key: 'url', input: 'f-url-cli', label: '页面 URL', type: 'text', placeholder: '选填，填写后可从卡片打开', cg: 'cli', formTypes: ['cli'], section: '调用方式' },
  { key: 'trigger', input: 'f-trigger', label: '触发词', type: 'text', placeholder: '例：/clip（无触发词的 CLI 可留空）', cg: 'cli', formTypes: ['cli'], row: 'cli1', section: '调用方式' },
  { key: 'startCommand', input: 'f-start-cli', label: '启动命令', type: 'text', placeholder: '例：node run.js', cg: 'cli', formTypes: ['cli'], row: 'cli1', section: '调用方式' },
  { key: 'openCommand', input: 'f-open-cli', label: '再次打开命令', type: 'text', placeholder: '桌面程序运行后，用于唤回窗口；普通 CLI 留空', tooltip: '仅桌面 GUI 需要。卡片处于运行中时显示「打开」按钮，并执行此命令而不改写运行 PID', cg: 'cli', formTypes: ['cli'], section: '调用方式' },
  { key: 'processPath', input: 'f-process-path-cli', label: '进程路径', type: 'text', placeholder: '例：D:\\tools\\app\\pythonw.exe', tooltip: '桌面 GUI 使用共享运行时（如 pythonw.exe）时填写完整路径，工具架重启后仍能准确识别运行态', cg: 'cli', formTypes: ['cli'], section: '调用方式' },
  { key: 'projectPath', input: 'f-path-cli', label: '项目路径', type: 'text', placeholder: '例：D:\\tools\\some-cli', tooltip: '命令所在目录', cg: 'cli', formTypes: ['cli'], section: '调用方式' },

  { key: 'apiBase', input: 'f-api-api', label: 'API 地址', type: 'text', required: true, placeholder: '例：https://api.openai.com/v1/chat/completions', cg: 'api', formTypes: ['api'], row: 'api1', section: '调用方式' },
  { key: 'apiKeyName', input: 'f-keyname', label: '密钥环境变量名', type: 'text', placeholder: '只填变量名，如 OPENAI_API_KEY', cg: 'api', formTypes: ['api'], row: 'api1', section: '调用方式' },
  { key: 'url', input: 'f-url-api', label: '文档 URL', type: 'text', placeholder: '例：https://platform.openai.com/docs', cg: 'api', formTypes: ['api'], row: 'api1', section: '调用方式' },

  { key: 'projectPath', input: 'f-path-folder', label: '项目路径', type: 'text', required: true, placeholder: '例：D:\\workspace\\gallery', tooltip: '文件夹没有端口没有命令，项目路径就是它', cg: 'folder', formTypes: ['folder'], section: '调用方式' },

  { key: 'children', input: 'f-children', label: '子工具', type: 'textarea', rows: 3, required: true, placeholder: '📖 认知深读日报 —— cron-认知深读\n📡 AI信号日报 —— cron-AI信号', tooltip: '组 = 多个工具的编排。每行一个子工具，格式：名字 —— 触发词', cg: 'group', formTypes: ['group'], section: '调用方式' },

  // ── 何时调用 ──
  { key: 'whenUse', input: 'f-when', label: '何时用', type: 'textarea', required: true, rows: 2, placeholder: '例：需要理解图片内容时。', row: 'when', section: '何时调用' },
  { key: 'whenNot', input: 'f-whennot', label: '何时不用', type: 'textarea', rows: 2, placeholder: '例：生成图片 → 用 ComfyUI。', row: 'when', section: '何时调用' },
  { key: 'return', input: 'f-ret', label: '返回', type: 'textarea', rows: 2, placeholder: '例：导出 PDF 文件。无固定返回内容可留空', tooltip: '填写实际输出，留空则不生成返回段', section: '何时调用' },
  { key: 'extraNotes', input: 'f-extra-note', label: '附加备注', type: 'textarea', rows: 2, placeholder: '例：【延迟】<1s【显存】8GB。运行备注，可留空', tooltip: '运行备注（延迟/显存/限速等），AI 从经验填，可留空。建议沿用【标签】值格式', section: '何时调用' },

  // ── 运维 ──
  { key: 'runtime', input: 'f-runtime', label: '运行时', type: 'select', options: RUNTIME_OPTIONS, tooltip: '下拉防拼错', cg: 'ops-path', formTypes: ['service', 'cli'], section: '运维' },
  { type: 'note', note: 'API / 组 无本地进程：没有项目路径、没有运行时。', cg: 'ops-none', formTypes: ['api', 'group'], section: '运维' },
  { key: 'agent_notes', input: 'f-notes', label: 'Agent 操作笔记', type: 'textarea', rows: 2, placeholder: '例：截图任务会误判端口；启动前先看 conflicts。', tooltip: '选填，记录模型在此工具上易犯的错', section: '运维' },
  { key: 'conflicts', input: 'f-conflicts', label: '冲突工具', type: 'text', placeholder: '例：comfyui,stable-diffusion（GPU 显存互斥）。留空 = 无冲突（落盘空数组）', tooltip: '互斥工具 id，逗号分隔。AI 启动本工具前会检查这些工具是否在跑', section: '运维' },
  { key: 'trial', input: 'f-trial', label: '试用', type: 'checkbox', rowId: 'trial-row', tooltip: '体验中、未转正的标记：卡片名旁显示黄底「试用」徽章；认可后取消勾选即转正', section: '运维' },
  { key: 'autoStart', input: 'f-autostart', label: '开机自动启动（由 Supervisor 管理）', type: 'checkbox', rowId: 'autoStart-row', tooltip: '只读。请在进程守护服务中管理常驻状态。', section: '运维' },
  { key: 'disabled', input: 'f-disabled', label: '停用', type: 'checkbox', rowId: 'disabled-row', tooltip: '勾上后 AI 不可调用，同时强制取消开机自启', onchange: 'applyFormType()', section: '运维' },

  // ── 评价 ──
  { key: 'rating', input: 'f-rating', label: '评分', type: 'rating', tooltip: '0 = 未评；点星设 1–5 星，再点同星清除。标记喜欢 / 不好用但保留的工具。', section: '评价' }
];

module.exports = {
  REQUIRED_ALL: REQUIRED_ALL,
  REQUIRED_SERVICE: REQUIRED_SERVICE,
  OWNER_VALUES: OWNER_VALUES,
  TYPE_VALUES: TYPE_VALUES,
  CATEGORY_VALUES: CATEGORY_VALUES,
  CATEGORY_DEFINITIONS: CATEGORY_DEFINITIONS,
  FIELD_RULES: FIELD_RULES,
  FORM_TYPES: FORM_TYPES,
  CAT_SUGGEST: CAT_SUGGEST,
  TOOL_FIELDS: TOOL_FIELDS,
  validate: validate,
  crossValidateCategory: crossValidateCategory,
  auditAll: auditAll,
  auditRuntime: auditRuntime,
  auditOrphans: auditOrphans
};

require('./category-catalog').bind('category','功能',CATEGORY_VALUES.map(value => ({
  value,...CATEGORY_DEFINITIONS[value],suggest:CAT_SUGGEST[value]
})), items => {
  CATEGORY_VALUES.splice(0,Infinity,...items.map(c=>c.name));
  CATEGORY_OPTIONS.splice(0,Infinity,...items.map(c=>({value:c.name,label:c.name,title:c.desc||''})));
  for (const obj of [CATEGORY_DEFINITIONS,CAT_SUGGEST]) for (const key of Object.keys(obj)) delete obj[key];
  for (const c of items) {
    CATEGORY_DEFINITIONS[c.name]={desc:c.desc||'',scent:c.scent||[],anti:c.anti||''};
    if(c.suggest) CAT_SUGGEST[c.name]=c.suggest;
  }
});
