#!/usr/bin/env node
// scripts/repair-legacy-data.js — 存量 tips 的合规修复（schema 收紧后的迁移路径）
//
// 背景：写入门禁开始严格执行 type/domain 枚举后，历史里不合规的条目在编辑时会被拒。
// 这脚本把已知的历史同义词收敛到现行枚举，并在需要时保留原始值（legacy_domain）。
//
// 用法：
//   node scripts/repair-legacy-data.js            # dry-run，只打印将要改什么
//   node scripts/repair-legacy-data.js --apply    # 备份后落盘
//
// 备份位置：data/_runtime/legacy-repair-<时间戳>/（可整份还原）

var fs = require('fs');
var path = require('path');
var paths = require('../lib/paths');
var tipSchema = require('../lib/tip-schema');

var APPLY = process.argv.indexOf('--apply') !== -1;
var VALID_TYPES = ['diagnosis', 'method', 'fact', 'capability', 'feedback'];
var VALID_DOMAINS = ['general', 'dsh', 'cron'];
// 已知历史同义映射（只在语义确凿时映射，不猜）
var TYPE_MAP = { lesson: 'diagnosis', pitfall: 'diagnosis' };

function parseFields(md) {
  var out = {};
  var m = String(md || '').match(/^---\n([\s\S]*?)\n---/);
  if (!m) return out;
  m[1].split('\n').forEach(function (line) {
    var kv = line.match(/^([a-zA-Z_][a-zA-Z0-9_-]*):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].trim();
  });
  return out;
}

function setField(md, key, value) {
  var m = String(md).match(/^---\n([\s\S]*?)\n---/);
  if (!m) return md;
  var lines = m[1].split('\n');
  var found = false;
  lines = lines.map(function (line) {
    if (new RegExp('^' + key + ':').test(line)) { found = true; return key + ': ' + value; }
    return line;
  });
  if (!found) lines.push(key + ': ' + value);
  return '---\n' + lines.join('\n') + '\n---' + md.slice(m[0].length);
}

function walk(dir, prefix, out) {
  var entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  entries.forEach(function (e) {
    if (e.isDirectory()) {
      if (e.name === 'dsh' || e.name === 'cron') walk(path.join(dir, e.name), e.name + '/', out);
      return;
    }
    if (!e.name.endsWith('.md')) return;
    if (e.name === 'CONSTITUTION.md' || e.name === 'CHECKPOINT.md') return;
    out.push({ rel: prefix + e.name, abs: path.join(dir, e.name) });
  });
}

function main() {
  var files = [];
  walk(paths.TIPS_DIR, '', files);
  var changes = [];

  files.forEach(function (f) {
    var md;
    try { md = fs.readFileSync(f.abs, 'utf8'); } catch (_) { return; }
    var check = tipSchema.validateTip(md);
    if (check.ok) return;

    var fields = parseFields(md);
    var next = md;
    var notes = [];

    if (fields.type && VALID_TYPES.indexOf(fields.type) === -1) {
      var mapped = TYPE_MAP[fields.type];
      if (!mapped) { notes.push('type "' + fields.type + '" 无已知映射，跳过'); }
      else { next = setField(next, 'type', mapped); notes.push('type ' + fields.type + ' → ' + mapped); }
    }
    if (fields.domain && VALID_DOMAINS.indexOf(fields.domain) === -1) {
      next = setField(next, 'domain', 'general');
      next = setField(next, 'legacy_domain', fields.domain);
      notes.push('domain ' + fields.domain + ' → general（原值保留在 legacy_domain）');
    }

    if (next === md) return;
    var after = tipSchema.validateTip(next);
    changes.push({ file: f.rel, notes: notes, ok: after.ok, errors: after.errors, next: next });
  });

  if (!changes.length) {
    console.log('存量 tips 全部合规，无需修复。');
    return;
  }

  var backupDir = path.join(paths.RUNTIME_DIR, 'legacy-repair-' + new Date().toISOString().replace(/[:.]/g, '-'));
  if (APPLY) fs.mkdirSync(backupDir, { recursive: true });

  changes.forEach(function (c) {
    console.log((c.ok ? '[可修复] ' : '[仍有错] ') + c.file + ' — ' + c.notes.join('；'));
    if (!c.ok) console.log('    剩余错误: ' + c.errors.join('; '));
    if (!APPLY || !c.ok) return;
    var backup = path.join(backupDir, c.file);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.copyFileSync(path.join(paths.TIPS_DIR, c.file), backup);
    fs.writeFileSync(path.join(paths.TIPS_DIR, c.file), c.next, 'utf8');
  });

  if (APPLY) console.log('\n已落盘。备份: ' + backupDir);
  else console.log('\n以上为 dry-run。加 --apply 才会写入（写入前自动备份）。');
}

main();
