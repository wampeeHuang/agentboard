// lib/tip-schema.js — tips frontmatter 标准唯一真相源
// 被 routes.js (/tips 页面渲染 + 标红) 共享。校验门禁防止 type 字段再次漂移。

var fs = require('fs');
var path = require('path');

// ── type 枚举 + 展示元数据 ──

var TIP_TYPE_VALUES = ['diagnosis', 'method', 'fact', 'capability', 'feedback'];

// ── 领域 / 作者 枚举（独立口 + 来源，防漂移）──
var DOMAIN_VALUES = ['general', 'dsh', 'cron'];
var AUTHOR_VALUES = ['人工', 'dsh-agent', 'claude', 'codex', 'cron', 'workbuddy', 'deepseek', '其他'];

var TIP_TYPE_META = {
  diagnosis:  { label: '诊断', code: 'DX', tip: '为什么X会这样？因果链路追踪' },
  method:     { label: '方法', code: 'MT', tip: '怎么做X？可执行的步骤序列' },
  fact:       { label: '事实', code: 'FT', tip: 'X在哪/是什么？路径、版本、架构等具体数据' },
  capability: { label: '能力', code: 'CP', tip: '我能用X在Y场景做什么' },
  feedback:   { label: '反馈', code: 'FB', tip: '用户给的行为反馈/纠正' }
};

var TYPE_LABELS = {};
TIP_TYPE_VALUES.forEach(function (t) { TYPE_LABELS[t] = TIP_TYPE_META[t].code; });

// capability 专用字段（无 source，用 tool/scenario/recipe）
var CAPABILITY_FIELDS = ['tool', 'scenario', 'recipe'];

// ── frontmatter 解析（兼容 YAML / 裸行 / **加粗** 三种历史格式） ──

function parseFrontmatter(md) {
  var fields = {};
  if (!md) return fields;
  var lines = md.split(/\r?\n/);

  if (lines[0] === '---') {
    for (var i = 1; i < lines.length; i++) {
      if (lines[i] === '---') break;
      var m = lines[i].match(/^([a-zA-Z_][a-zA-Z0-9_-]*):\s*(.*)$/);
      if (m) fields[m[1]] = m[2].trim();
    }
  } else {
    for (var j = 0; j < lines.length; j++) {
      if (/^##\s/.test(lines[j])) break;
      var n = lines[j].match(/^([a-zA-Z_][a-zA-Z0-9_-]*):\s*(.*)$/) ||
              lines[j].match(/^\*\*([a-zA-Z_][a-zA-Z0-9_-]*)\*\*:\s*(.*)$/);
      if (n) fields[n[1]] = n[2].trim();
    }
  }
  return fields;
}

// ── 单条校验 ──

function validateTip(md) {
  var errors = [];
  var warnings = [];
  var fields = parseFrontmatter(md);
  if(fields.type) fields.type=catalog.resolve('tipType',fields.type);
  if(fields.author) fields.author=catalog.resolve('author',fields.author);

  if (!fields.type) {
    errors.push('缺少必填字段 type');
  } else if (TIP_TYPE_VALUES.indexOf(fields.type) === -1) {
    errors.push('type 值无效: "' + fields.type + '"，合法值: ' + TIP_TYPE_VALUES.join('|'));
  }

  // domain/author：缺失用默认值（general/其他），非法值报错防漂移
  var domain = fields.domain || 'general';
  if (DOMAIN_VALUES.indexOf(require('./category-catalog').resolve('domain',domain)) === -1) {
    errors.push('domain 值无效: "' + domain + '"，合法值: ' + DOMAIN_VALUES.join('|'));
  }
  var author = fields.author || '其他';
  if (AUTHOR_VALUES.indexOf(author) === -1) {
    errors.push('author 值无效: "' + author + '"，合法值: ' + AUTHOR_VALUES.join('|'));
  }

  if (!fields.date) {
    errors.push('缺少必填字段 date');
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) {
    warnings.push('date 格式建议 YYYY-MM-DD: "' + fields.date + '"');
  }

  if (TIP_TYPE_META[fields.type]?.template === 'capability') {
    if (!fields.tool) warnings.push('capability 建议填 tool 字段');
    if (!fields.scenario) warnings.push('capability 建议填 scenario 字段');
  } else if (!fields.source) {
    warnings.push('建议填 source（触发写入的事件/任务简述）');
  }

  return { ok: errors.length === 0, errors: errors, warnings: warnings, fields: fields };
}

// ── 全量巡检（根目录 + 独立口子目录：dsh/、cron/）──

function auditTips(dir) {
  var issues = [];
  var total = 0;
  var totalErrors = 0;
  var totalWarnings = 0;
  var SKIP = ['CONSTITUTION.md', 'CHECKPOINT.md'];
  var DOMAIN_DIRS = ['dsh', 'cron'];

  if (!fs.existsSync(dir)) return { ok: true, total: 0, errors: 0, warnings: 0, issues: [] };

  var subdirs = DOMAIN_DIRS.filter(function (d) { return fs.existsSync(path.join(dir, d)); });

  function scan(base, prefix) {
    var files = fs.readdirSync(base).filter(function (f) {
      return f.endsWith('.md') && SKIP.indexOf(f) === -1;
    }).sort();
    files.forEach(function (f) {
      total++;
      var md;
      try { md = fs.readFileSync(path.join(base, f), 'utf8'); } catch (_) { return; }
      var r = validateTip(md);
      if (r.errors.length > 0 || r.warnings.length > 0) {
        issues.push({ file: (prefix ? prefix + '/' : '') + f, type: r.fields.type || '', errors: r.errors, warnings: r.warnings });
        totalErrors += r.errors.length;
        totalWarnings += r.warnings.length;
      }
    });
  }

  scan(dir, '');
  subdirs.forEach(function (d) { scan(path.join(dir, d), d); });

  issues.sort(function (a, b) { return b.errors.length - a.errors.length || b.warnings.length - a.warnings.length; });
  return { ok: totalErrors === 0, total: total, errors: totalErrors, warnings: totalWarnings, issues: issues };
}

module.exports = {
  TIP_TYPE_VALUES: TIP_TYPE_VALUES,
  TIP_TYPE_META: TIP_TYPE_META,
  TYPE_LABELS: TYPE_LABELS,
  CAPABILITY_FIELDS: CAPABILITY_FIELDS,
  parseFrontmatter: parseFrontmatter,
  validateTip: validateTip,
  auditTips: auditTips
};

require('./category-catalog').bind('domain','领域',DOMAIN_VALUES.map(value=>({
  value,label:({general:'通用',dsh:'DSH',cron:'Cron'})[value]
})),items=>DOMAIN_VALUES.splice(0,Infinity,...items.map(c=>c.id)));

const catalog=require('./category-catalog');
catalog.bind('author','作者',AUTHOR_VALUES.map(value=>({value,builtin:true})),
  rows=>AUTHOR_VALUES.splice(0,Infinity,...rows.map(r=>r.id)));
catalog.bind('tipType','类型',TIP_TYPE_VALUES.map(value=>({
  value, label:TIP_TYPE_META[value].label, desc:TIP_TYPE_META[value].tip, template:value, builtin:true
})),rows=>{
  TIP_TYPE_VALUES.splice(0,Infinity,...rows.map(r=>r.id));
  for(const row of rows){
    TIP_TYPE_META[row.id]={...TIP_TYPE_META[row.template],label:row.name,template:row.template};
    TYPE_LABELS[row.id]=TIP_TYPE_META[row.id].code;
  }
});
