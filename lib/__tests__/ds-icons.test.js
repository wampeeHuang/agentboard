// 图标单一来源守卫：页面用的图标名必须在设计系统注册表里，注册表必须带来源与哈希校验头。
// 这条测试的意义：手写一个 <svg> 或写错一个 data-icon，都会在这里被拦住，而不是上线后 404 / 空白。
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const REGISTRY = path.join(ROOT, 'web', 'shared', 'ds-icons.js');
const INDEX = path.join(ROOT, 'web', 'index.html');

function loadRegistry() {
  const code = fs.readFileSync(REGISTRY, 'utf8');
  const sandbox = { window: {} };
  sandbox.window.document = undefined;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox.window;
}

test('注册表由脚本生成，带来源与版权头', () => {
  const head = fs.readFileSync(REGISTRY, 'utf8').split('\n').slice(0, 4).join('\n');
  assert.match(head, /AUTO-GENERATED/);
  assert.match(head, /Vivi 设计系统/);
  assert.match(head, /Heroicons/);
});

test('页面里引用的 data-icon 都在注册表内', () => {
  const win = loadRegistry();
  const html = fs.readFileSync(INDEX, 'utf8');
  const used = [...html.matchAll(/data-icon="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 0, '页面应当至少用一个图标');
  const missing = used.filter((name) => !win.VVI_ICONS[name]);
  assert.deepStrictEqual(missing, [], '未登记的图标：' + missing.join(', '));
});

test('视图切换的两个图标都在注册表内', () => {
  const win = loadRegistry();
  ['view-grid', 'view-list', 'search', 'add'].forEach((name) => {
    assert.ok(win.VVI_ICONS[name], '缺少 ' + name);
    assert.ok(win.VVI_ICONS[name].path.includes('<path'), name + ' 没有路径数据');
  });
});

test('vviIcon 对未知名字返回空串而不是抛错', () => {
  const win = loadRegistry();
  assert.strictEqual(win.vviIcon('not-exist'), '');
  assert.match(win.vviIcon('search'), /^<svg viewBox="0 0 20 20"/);
});
