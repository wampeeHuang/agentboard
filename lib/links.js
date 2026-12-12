// lib/links.js — 通用外部入口（link-only，不绑定任何供应商）
// 配置：DATA_ROOT/config/links.json
// 旧兼容：DATA_ROOT/state/private-links.json 的 keyManagementUrl 会在未配置时映射成一条 link
var fs = require('fs');
var path = require('path');
var paths = require('./paths');

var MAX_LINKS = 16;

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; }
}

function configPath() { return path.join(paths.CONFIG_DIR, 'links.json'); }

function readConfig() {
  const file=configPath();
  if(!fs.existsSync(file))return {links:[]};
  const cfg=readJson(file);
  if(!cfg || typeof cfg!=='object' || Array.isArray(cfg) || (cfg.links!==undefined && !Array.isArray(cfg.links)))throw Error('入口配置损坏，请恢复备份');
  return cfg;
}

function cleanText(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 80);
}

function safeUrl(raw) {
  try {
    var u = new URL(String(raw || ''));
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password) return null;
    return u.toString();
  } catch (_) { return null; }
}

function safeIcon(raw) {
  var icon = String(raw || '').trim();
  if (!/^[a-z0-9._-]+\.(png|svg|webp|ico|jpg)$/i.test(icon)) return '';
  if (icon.indexOf('..') !== -1) return '';
  return icon;
}

function safeId(raw, index) {
  var id = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,40}$/.test(id)) id = 'link-' + (index + 1);
  return id;
}

function normalize(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  var url = safeUrl(raw.url);
  if (!url) return null;
  var label = cleanText(raw.label || raw.name, 48);
  if (!label) return null;
  return {
    id: safeId(raw.id, index),
    label: label,
    url: url,
    icon: safeIcon(raw.icon),
    description: cleanText(raw.description, 120),
    openInNewTab: raw.openInNewTab !== false,
    enabled: raw.enabled !== false
  };
}

function loadLinks() {
  var config = readConfig();
  var rawList = Array.isArray(config.links) ? config.links : [];

  var seen = {};
  var out = [];
  rawList.forEach(function (raw, i) {
    var link = normalize(raw, i);
    if (!link || !link.enabled || seen[link.id]) return;
    seen[link.id] = true;
    out.push(link);
  });
  return out.slice(0, MAX_LINKS);
}

function saveConfig(cfg) {
  fs.mkdirSync(paths.CONFIG_DIR, { recursive: true });
  var file = configPath();
  var tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, file);
}

function currentRawList(cfg) {
  if (Array.isArray(cfg.links)) return cfg.links;
  return loadLinks();
}

function uniqueId(requested, list) {
  var base = String(requested || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  if (!/^[a-z0-9][a-z0-9_-]{0,40}$/.test(base)) base = 'link-' + Date.now().toString(36);
  var id = base, n = 2;
  while (!requested && list.some(function (l) { return l.id === id; })) id = base + '-' + (n++);
  return id;
}

// 显式校验：写错当场报错，不再静默丢弃字段（三条写入通道共用契约）
function validateLinkInput(input) {
  var errors = [];
  if (!input || typeof input !== 'object') return ['link payload required'];
  if (!cleanText(input.label || input.name, 48)) errors.push('缺少必填字段 label（显示名称）');
  if (!safeUrl(input.url)) errors.push('url 无效：必须是合法 http(s) 地址，且不能带用户名/密码');
  if (input.icon && !safeIcon(input.icon)) errors.push('icon 无效：只允许 a-z0-9._- 结尾为 png|svg|webp|ico|jpg 的文件名');
  if (input.id && !/^[a-z0-9][a-z0-9_-]{0,40}$/.test(String(input.id).trim().toLowerCase())) {
    errors.push('id 无效：字母或数字开头，仅含 a-z 0-9 - _，最多 41 字符');
  }
  return errors;
}

function upsertLink(input) {
  var inputErrors = validateLinkInput(input);
  if (inputErrors.length) return { ok: false, error: inputErrors.join('；'), errors: inputErrors };
  var cfg = readConfig();
  var raw = currentRawList(cfg).slice();
  var list = raw.map(function (l, i) { return normalize(l, i); }).filter(Boolean);
  var id = uniqueId(input.id, list);
  var link = normalize(Object.assign({}, input, { id: id }), list.length);
  if (!link) return { ok: false, error: 'link 校验未通过：请检查 label 与 url' };
  var idx = -1;
  for (var i = 0; i < list.length; i++) { if (list[i].id === id) { idx = i; break; } }
  if (idx < 0 && list.length >= MAX_LINKS) return { ok: false, error: '外部入口最多 16 个，请先整理已有入口' };
  if (idx >= 0) list[idx] = link; else list.push(link);
  const rawIndex=raw.findIndex((l,i)=>l && safeId(l.id,i)===id);
  if(rawIndex<0)raw.push(link);else raw[rawIndex]={...raw[rawIndex],...link};
  cfg.links=raw;
  try { saveConfig(cfg); } catch (e) { return { ok: false, error: 'write failed: ' + e.message }; }
  return { ok: true, link: link, links: loadLinks() };
}

function removeLink(id) {
  var cfg = readConfig();
  var raw = currentRawList(cfg).slice();
  var list = raw.map(function (l, i) { return normalize(l, i); }).filter(Boolean);
  var next = list.filter(function (l) { return l.id !== id; });
  if (next.length === list.length) return { ok: false, error: 'link not found: ' + id };
  cfg.links = raw.filter((l,i)=>!l || safeId(l.id,i)!==id);
  try { saveConfig(cfg); } catch (e) { return { ok: false, error: 'write failed: ' + e.message }; }
  return { ok: true, links: loadLinks() };
}

module.exports = {
  loadLinks: loadLinks,
  upsertLink: upsertLink,
  removeLink: removeLink,
  safeUrl: safeUrl,
  safeIcon: safeIcon,
  validateLinkInput: validateLinkInput,
  configPath: configPath
};
