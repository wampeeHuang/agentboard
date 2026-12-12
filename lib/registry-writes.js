// lib/registry-writes.js — 注册表「唯一写入层」
//
// 这是本次标准化手术的结构性核心：tips / principles / apps / links / tools 的
// 所有写入（构造文件名、拼 frontmatter、跑 schema、原子落盘）只在这里实现一次。
// REST 与 MCP 全部调用同一份函数——
// 任何通道都无法再"复制一份校验"或"忘了接校验"，因为根本没有第二条写路径。
//
// 返回约定：成功 { ok:true, ... }；失败 { ok:false, code, error }
// code ∈ VALIDATION | CONFLICT | NOT_FOUND | PROTECTED | WRITE
// HTTP 状态码映射在 routes.js；MCP 直接把 code 与 error 回给 agent。

var fs = require('fs');
var path = require('path');
var paths = require('./paths');
var tipSchema = require('./tip-schema');
var appSchema = require('./apps-schema');
var principleSchema = require('./principle-schema');
var links = require('./links');
var registry = require('./tool-registry');

var KEBAB_MD = /^[a-z0-9]+(-[a-z0-9]+)*\.md$/;
var SAFE_MD = /^[a-zA-Z0-9._-]+\.md$/;
var PROTECTED = { 'CONSTITUTION.md': 1, 'CHECKPOINT.md': 1 };

function fail(code, message) { return { ok: false, code: code, error: message }; }
function p2(n) { return (n < 10 ? '0' : '') + n; }
function localDate(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function stampNow(d) { return '' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()); }

function atomicWrite(file, content) {
  var tmp = file + '.tmp';
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, file);
}

// 根目录仅文件名；独立口子目录只允许 dsh/、cron/ 一层（防路径穿越）
function safeTipName(fname) {
  if (!fname || !/\.md$/.test(fname)) return null;
  var parts = String(fname).split('/');
  if (parts.length === 1) {
    if (path.basename(fname) !== fname) return null;
    if (!SAFE_MD.test(fname)) return null;
    return fname;
  }
  if (parts.length === 2) {
    if (parts[0] !== 'dsh' && parts[0] !== 'cron') return null;
    if (!SAFE_MD.test(parts[1])) return null;
    return fname;
  }
  return null;
}

function absTipPath(fname) {
  var parts = String(fname).split('/');
  return parts.length === 2 ? path.join(paths.TIPS_DIR, parts[0], parts[1]) : path.join(paths.TIPS_DIR, fname);
}

function nextFileName(dir, prefix, stamp, ext) {
  var candidate = prefix + stamp + ext;
  for (var n = 2; fs.existsSync(path.join(dir, candidate)); n++) {
    candidate = prefix + stamp + '-' + String(n).padStart(3, '0') + ext;
  }
  return candidate;
}

function pickFile(dir, wanted, prefix, stamp, ext) {
  if (wanted) {
    if (!KEBAB_MD.test(wanted)) {
      return fail('VALIDATION', 'file 必须是 kebab-case 文件名（小写英文/数字/连字符 + .md），例：grid-ruler-not-found.md，收到: ' + wanted);
    }
    if (fs.existsSync(path.join(dir, wanted))) {
      return fail('CONFLICT', '同名条目已存在，拒绝覆盖: ' + wanted + '（换名字，或编辑既有条目）');
    }
    return { ok: true, file: wanted };
  }
  return { ok: true, file: nextFileName(dir, prefix, stamp, ext) };
}

// ── tips ────────────────────────────────────────────────────────────

function tipMarkdown(f) {
  var lines = ['type: ' + f.type, 'date: ' + f.date];
  if (f.domain) lines.push('domain: ' + f.domain);
  if (f.author) lines.push('author: ' + f.author);
  if (f.source) lines.push('source: ' + f.source);
  if (f.tool) lines.push('tool: ' + f.tool);
  if (f.scenario) lines.push('scenario: ' + f.scenario);
  return '---\n' + lines.join('\n') + '\n---\n\n# ' + f.title + '\n\n' + f.desc + '\n';
}

function tipFields(input, now) {
  var b = input || {};
  return {
    type: require('./category-catalog').resolve('tipType',String(b.type || '').trim()),
    title: String(b.title || '').trim(),
    desc: String(b.desc || '').trim(),
    date: String(b.date || '').trim() || localDate(now || new Date()),
    source: String(b.source || '').trim(),
    tool: String(b.tool || '').trim(),
    scenario: String(b.scenario || '').trim(),
    domain: require('./category-catalog').resolve('domain',String(b.domain || 'general').trim()),
    author: require('./category-catalog').resolve('author',String(b.author || '其他').trim())
  };
}

function createTip(input) {
  var f = tipFields(input);
  if (!f.title) return fail('VALIDATION', '缺少必填字段 title');
  if (!f.type) return fail('VALIDATION', '缺少必填字段 type');
  var md = tipMarkdown(f);
  var check = tipSchema.validateTip(md);
  if (!check.ok) return fail('VALIDATION', check.errors.join('；'));

  var dir = (f.domain === 'dsh' || f.domain === 'cron') ? path.join(paths.TIPS_DIR, f.domain) : paths.TIPS_DIR;
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  var picked = pickFile(dir, input && input.file, 'tip-', stampNow(new Date()), '.md');
  if (!picked.ok) return picked;
  var abs = path.join(dir, picked.file);
  try { atomicWrite(abs, md); }
  catch (e) { return fail('WRITE', 'write failed: ' + e.message); }
  return {
    ok: true,
    file: dir === paths.TIPS_DIR ? picked.file : f.domain + '/' + picked.file,
    abs: abs,
    warnings: check.warnings
  };
}

// 三态语义：undefined = 保留原值；'' = 删除；非空 = 更新
function mergeFrontmatter(existing, updates) {
  var lines = [];
  var fm = String(existing || '').match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) lines = fm[1].split('\n');
  var seen = {};
  var kept = lines.filter(function (line) {
    var m = line.match(/^([a-zA-Z_][a-zA-Z0-9_-]*):/);
    if (!m) return true;
    var key = m[1];
    if (!Object.prototype.hasOwnProperty.call(updates, key)) return true;
    seen[key] = true;
    var v = updates[key];
    if (v === undefined || v === null || String(v).trim() === '') return false;
    return true;
  }).map(function (line) {
    var m = line.match(/^([a-zA-Z_][a-zA-Z0-9_-]*):/);
    if (!m) return line;
    var key = m[1];
    if (!Object.prototype.hasOwnProperty.call(updates, key)) return line;
    return key + ': ' + String(updates[key]).trim();
  });
  Object.keys(updates).forEach(function (key) {
    if (seen[key]) return;
    var v = updates[key];
    if (v === undefined || v === null || String(v).trim() === '') return;
    kept.push(key + ': ' + String(v).trim());
  });
  return kept;
}

function updateTip(fname, input) {
  var name = safeTipName(fname);
  if (!name) return fail('VALIDATION', 'invalid file name');
  if (PROTECTED[name.split('/').pop()]) return fail('PROTECTED', 'protected: ' + name);
  var abs = absTipPath(name);
  if (!fs.existsSync(abs)) return fail('NOT_FOUND', 'tip not found: ' + name);

  var b = input || {};
  var title = String(b.title || '').trim();
  var type = String(b.type || '').trim();
  if (!title) return fail('VALIDATION', '缺少必填字段 title');
  if (!type) return fail('VALIDATION', '缺少必填字段 type');

  var existing = '';
  try { existing = fs.readFileSync(abs, 'utf8'); } catch (_) {}
  var updates = { type: require('./category-catalog').resolve('tipType',type) };
  ['source', 'tool', 'scenario', 'domain', 'author', 'date'].forEach(function (k) {
    if (b[k] !== undefined) updates[k] = String(b[k]).trim();
  });
  if (updates.author) updates.author = require('./category-catalog').resolve('author',updates.author);
  if (updates.domain) updates.domain = require('./category-catalog').resolve('domain',updates.domain);
  var merged = mergeFrontmatter(existing, updates);
  var content = '---\n' + merged.join('\n') + '\n---\n\n# ' + title + '\n\n' + String(b.desc || '').trim() + '\n';

  var check = tipSchema.validateTip(content);
  if (!check.ok) return fail('VALIDATION', check.errors.join('；'));
  try { atomicWrite(abs, content); }
  catch (e) { return fail('WRITE', 'write failed: ' + e.message); }
  return { ok: true, file: name, warnings: check.warnings };
}

function deleteTip(fname) {
  var name = safeTipName(fname);
  if (!name) return fail('VALIDATION', 'invalid file name');
  if (PROTECTED[name.split('/').pop()]) return fail('PROTECTED', 'protected: ' + name);
  var abs = absTipPath(name);
  if (!fs.existsSync(abs)) return fail('NOT_FOUND', 'tip not found: ' + name);
  try { fs.unlinkSync(abs); }
  catch (e) { return fail('WRITE', 'delete failed: ' + e.message); }
  return { ok: true, removed: name };
}

// ── principles ──────────────────────────────────────────────────────

var PRINC_SECTIONS = [['what', '是什么'], ['how', '怎么用'], ['case', '案例'], ['edge', '边界']];

function principleBody(title, sec) {
  var body = '# ' + title + '\n';
  PRINC_SECTIONS.forEach(function (p) {
    var v = String(sec[p[0]] || '').trim();
    if (v) body += '\n## ' + p[1] + '\n\n' + v + '\n';
  });
  return body;
}

function principleFields(input) {
  var b = input || {};
  return {
    type: require('./category-catalog').resolve('principle',String(b.type || '').trim()),
    title: String(b.title || '').trim(),
    what: String(b.what || '').trim(),
    how: String(b.how || '').trim(),
    case: String(b.case || '').trim(),
    edge: String(b.edge || '').trim(),
    date: String(b.date || '').trim(),
    source: String(b.source || '').trim()
  };
}

function createPrinciple(input) {
  var f = principleFields(input);
  var check = principleSchema.validatePrinciple(f);
  if (!check.ok) return fail('VALIDATION', check.errors.join('；'));

  var dir = paths.PRINCIPLES_DIR;
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  var picked = pickFile(dir, input && input.file, 'principle-', stampNow(new Date()), '.md');
  if (!picked.ok) return picked;

  var lines = [];
  if (f.type) lines.push('type: ' + f.type);
  if (f.date) lines.push('date: ' + f.date);
  if (f.source) lines.push('source: ' + f.source);
  var content = '---\n' + lines.join('\n') + '\n---\n\n' + principleBody(f.title, f);
  try { atomicWrite(path.join(dir, picked.file), content); }
  catch (e) { return fail('WRITE', 'write failed: ' + e.message); }
  return { ok: true, file: picked.file, warnings: check.warnings };
}

function updatePrinciple(fname, input) {
  var name = safeTipName(fname);
  if (!name) return fail('VALIDATION', 'invalid file name');
  if (name === 'CONSTITUTION.md') return fail('PROTECTED', 'protected: ' + name);
  var abs = path.join(paths.PRINCIPLES_DIR, name);
  if (!fs.existsSync(abs)) return fail('NOT_FOUND', 'principle not found: ' + name);

  var f = principleFields(input);
  var check = principleSchema.validatePrinciple(f);
  if (!check.ok) return fail('VALIDATION', check.errors.join('；'));

  var existing = '';
  try { existing = fs.readFileSync(abs, 'utf8'); } catch (_) {}
  var merged = mergeFrontmatter(existing, { type: f.type, date: f.date, source: f.source });
  var content = '---\n' + merged.join('\n') + '\n---\n\n' + principleBody(f.title, f);
  try { atomicWrite(abs, content); }
  catch (e) { return fail('WRITE', 'write failed: ' + e.message); }
  return { ok: true, file: name, warnings: check.warnings };
}

function deletePrinciple(fname) {
  var name = safeTipName(fname);
  if (!name) return fail('VALIDATION', 'invalid file name');
  if (name === 'CONSTITUTION.md') return fail('PROTECTED', 'protected: ' + name);
  var abs = path.join(paths.PRINCIPLES_DIR, name);
  if (!fs.existsSync(abs)) return fail('NOT_FOUND', 'principle not found: ' + name);
  try { fs.unlinkSync(abs); }
  catch (e) { return fail('WRITE', 'delete failed: ' + e.message); }
  return { ok: true, removed: name };
}

// ── apps ────────────────────────────────────────────────────────────

function normalizeAppAddress(raw) {
  var value = String(raw || '').trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
  try {
    var u = new URL(value);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch (_) { return null; }
}

function appIdFromAddress(address) {
  var u = new URL(address);
  var pathPart = u.pathname.replace(/^\/+|\/+$/g, '');
  if (!pathPart && !u.search) return u.host.toLowerCase();
  var suffix = (pathPart + (u.search ? '-' + u.search.slice(1) : ''))
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72);
  return u.host.toLowerCase() + '--' + (suffix || 'page');
}

function appPath(id) { return path.join(paths.APPS_DIR, id + '.json'); }

function readAllApps() {
  try {
    return fs.readdirSync(paths.APPS_DIR)
      .filter(function (f) { return f.endsWith('.json'); })
      .map(function (f) {
        try { return JSON.parse(fs.readFileSync(path.join(paths.APPS_DIR, f), 'utf8')); } catch (_) { return null; }
      })
      .filter(Boolean);
  } catch (_) { return []; }
}

function createApp(input) {
  var b = input || {};
  var name = String(b.name || '').trim();
  if (!name) return fail('VALIDATION', '缺少必填字段 name');
  var address = normalizeAppAddress(b.address || b.domain);
  if (!address) return fail('VALIDATION', 'valid public address required（http/https 地址）');

  var id = appIdFromAddress(address);
  var host = b.host === '__custom__' ? String(b.hostCustom || '').trim() : String(b.host || '').trim();
  var app = { id: id, name: name, url: address, description: String(b.description || '').trim(), status: 'live', host: host };
  ['purpose', 'hosting', 'domainType'].forEach(function(k) { if (b[k] !== undefined) app[k] = b[k]; });
  ['purpose', 'hosting', 'domainType', 'localDev', 'devTool', 'endpoints', 'agentNote', 'logo'].forEach(function (k) {
    if (b[k] !== undefined && b[k] !== null && String(b[k]).trim() !== '') app[k] = b[k];
  });

  for (const f of appSchema.APP_FIELDS) if (f.filter && app[f.key]) app[f.key]=require('./category-catalog').resolve(f.key,app[f.key]);
  var check = appSchema.validateApp(app);
  if (!check.ok) return fail('VALIDATION', 'schema: ' + check.errors.join('; '));

  try {
    if (fs.existsSync(appPath(id))) return fail('CONFLICT', 'app exists: ' + id);
    var all = readAllApps();
    var maxOrder = all.length ? Math.max.apply(null, all.map(function (a) { return a.order === undefined ? -1 : a.order; })) : -1;
    app.order = (b.order !== undefined && b.order !== '') ? Number(b.order) : (maxOrder + 1);
    fs.mkdirSync(paths.APPS_DIR, { recursive: true });
    registry.writeManifestAtomic(appPath(id), app);
  } catch (e) { return fail('WRITE', 'write failed: ' + e.message); }
  return { ok: true, app: app };
}

function updateApp(id, patch) {
  var b = patch || {};
  var file = appPath(id);
  if (!fs.existsSync(file)) return fail('NOT_FOUND', 'app not found: ' + id);
  var app;
  try { app = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { return fail('READ', 'app 读取失败: ' + e.message); }

  for (const key of ['purpose','hosting','domainType']) if(app[key]) app[key]=require('./category-catalog').resolve(key,app[key]);
  if (b.name !== undefined) app.name = String(b.name);
  if (b.description !== undefined) app.description = String(b.description);
  ['purpose', 'hosting', 'domainType'].forEach(function(k) { if (b[k] !== undefined) app[k] = b[k]; });
  if (b.host !== undefined) app.host = String(b.host);
  if (b.localDev !== undefined) app.localDev = String(b.localDev);
  if (b.devTool !== undefined) app.devTool = String(b.devTool);
  if (b.endpoints !== undefined) app.endpoints = b.endpoints;
  if (b.agentNote !== undefined) app.agentNote = String(b.agentNote);
  if (b.logo !== undefined) app.logo = String(b.logo);
  if (b.order !== undefined && b.order !== '') app.order = Number(b.order);

  for (const f of appSchema.APP_FIELDS) if (f.filter && app[f.key]) app[f.key]=require('./category-catalog').resolve(f.key,app[f.key]);
  var check = appSchema.validateApp(app);
  if (!check.ok) return fail('VALIDATION', 'schema: ' + check.errors.join('; '));

  try {
    if (b.address !== undefined || b.domain !== undefined) {
      var address = normalizeAppAddress(b.address || b.domain);
      if (!address) return fail('VALIDATION', 'valid public address required');
      var nextId = appIdFromAddress(address);
      if (nextId !== app.id && fs.existsSync(appPath(nextId))) return fail('CONFLICT', 'app exists: ' + nextId);
      app.url = address;
      if (nextId !== app.id) {
        app.id = nextId;
        registry.writeManifestAtomic(appPath(nextId), app);
        fs.unlinkSync(file);
        return { ok: true, app: app, renamedFrom: id };
      }
    }
    registry.writeManifestAtomic(file, app);
  } catch (e) { return fail('WRITE', 'write failed: ' + e.message); }
  return { ok: true, app: app };
}

function deleteApp(id) {
  var file = appPath(id);
  if (!fs.existsSync(file)) return fail('NOT_FOUND', 'app not found: ' + id);
  try { fs.unlinkSync(file); }
  catch (e) { return fail('WRITE', 'delete failed: ' + e.message); }
  return { ok: true, removed: id };
}

// ── tools / links：委托给各自的既有唯一实现（它们已内置校验）───────

// Retire exactly one manifest in place. Its directory may contain user programs.
function removeToolRegistration(id, confirmed, revision) {
  if (!registry.validToolId(id) || confirmed !== 'tools/'+id+'/manifest.json') return fail('VALIDATION','请逐项确认工具登记文件');
  const dir=path.join(paths.TOOLS_DIR,id);
  const file=path.join(dir,'manifest.json');
  try {
    if (fs.lstatSync(dir).isSymbolicLink() || fs.realpathSync(dir)!==path.join(fs.realpathSync(paths.TOOLS_DIR),id) ||
        !fs.lstatSync(file).isFile()) return fail('PROTECTED','不能移除链接、别名或外部目录中的登记');
    const text=fs.readFileSync(file,'utf8');
    if (revision!==registry.manifestRevision(text)) {
      registry.invalidateScan();
      return fail('CONFLICT','登记版本已变化，请刷新后重新核对');
    }
    const mf=JSON.parse(text.replace(/^\uFEFF/,''));
    if (mf.id && mf.id!==id) return fail('CONFLICT','登记身份不符，已取消移除');
    const retired='manifest.removed-'+require('crypto').randomUUID()+'.json';
    fs.renameSync(file,path.join(dir,retired));
    registry.invalidateScan();
    return {ok:true,removed:id,file:retired};
  } catch(e) {
    return e.code==='ENOENT'?fail('NOT_FOUND','工具登记不存在'):fail('WRITE',e.message);
  }
}

function createTool(input) {
  var r = registry.createTool(input);
  if (!r.ok) {
    var msg = String(r.error || '');
    var code = /already exists|已存在|claimed/.test(msg) ? 'CONFLICT' : (/Schema validation|required|must/.test(msg) ? 'VALIDATION' : 'WRITE');
    return fail(code, msg);
  }
  return { ok: true, tool: r.tool };
}

function updateTool(id, patch) {
  var r = registry.updateTool(id, patch);
  if (!r.ok) {
    var msg = String(r.error || '');
    var code = /not found/.test(msg) ? 'NOT_FOUND' : (/Schema validation|required|must|no known fields/.test(msg) ? 'VALIDATION' : 'WRITE');
    return fail(code, msg);
  }
  return { ok: true, tool: r.tool };
}

function upsertLink(input) {
  var r = links.upsertLink(input);
  if (!r.ok) return fail('VALIDATION', r.error);
  return { ok: true, link: r.link };
}

function removeLink(id) {
  var r = links.removeLink(id);
  if (!r.ok) return fail(/not found/.test(String(r.error)) ? 'NOT_FOUND' : 'VALIDATION', r.error);
  return { ok: true, removed: id };
}

// ── 落盘派发：REST 与 MCP 都从这里进，通道之间不存在第二套实现 ──

function apply(kind, action, payload) {
  try { require('./library-presence').assertPresent(); } catch(e) { return {ok:false,status:503,code:e.code,error:e.message}; }
  var p = payload || {};
  switch (kind + ':' + action) {
    case 'category:change': {
      try {
        return {ok:true, catalog:require('./category-catalog').change(p.key,p,p.rows,atomicWrite)};
      } catch(e) { return {ok:false,status:e.status||500,error:e.message}; }
    }
    case 'tool:unregister': return removeToolRegistration(p.id,p.confirmed,p.revision);
    case 'tool:create': return createTool(p);
    case 'tool:update': return updateTool(p.id, p);
    case 'app:create': return createApp(p);
    case 'app:update': return updateApp(p.id, p);
    case 'tip:create': return createTip(p);
    case 'tip:update': return updateTip(p.file, p);
    case 'principle:create': return createPrinciple(p);
    case 'principle:update': return updatePrinciple(p.file, p);
    case 'link:upsert': return upsertLink(p);
    case 'link:remove': return removeLink(p.id);
    default: return fail('VALIDATION', 'unknown write action: ' + kind + ':' + action);
  }
}

module.exports = {
  // 常量/工具
  KEBAB_MD: KEBAB_MD,
  atomicWrite: atomicWrite,
  safeTipName: safeTipName,
  nextFileName: nextFileName,
  normalizeAppAddress: normalizeAppAddress,
  appIdFromAddress: appIdFromAddress,
  appPath: appPath,
  readAllApps: readAllApps,
  // tips
  createTip: createTip,
  updateTip: updateTip,
  deleteTip: deleteTip,
  // principles
  createPrinciple: createPrinciple,
  updatePrinciple: updatePrinciple,
  deletePrinciple: deletePrinciple,
  // apps
  createApp: createApp,
  updateApp: updateApp,
  deleteApp: deleteApp,
  // tools / links
  createTool: createTool,
  updateTool: updateTool,
  upsertLink: upsertLink,
  removeLink: removeLink,
  // 派发
  apply: apply
};
