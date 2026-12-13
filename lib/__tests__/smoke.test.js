// smoke — 冒烟：spawn 真 server，验证核心端点活着
const { test } = require('node:test');
const assert = require('node:assert');
const { boot } = require('./helpers');

test('smoke: server starts and /api/tools returns tools', async t => {
  const srv = await boot(t);
  const res = await fetch(srv.base + '/api/tools');
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.ok, true);
  const ids = data.tools.map(x => x.id);
  assert.ok(ids.includes('webapp'), 'webapp present');
  assert.ok(!ids.includes('orphantool'), 'directories alone do not register tools');
  const webapp = data.tools.find(x => x.id === 'webapp');
  assert.strictEqual(webapp.state, 'stopped', 'webapp valid manifest, stopped (port closed)');

  const opened = await fetch(srv.base + '/api/tools/open/webapp', { method: 'POST', headers: { 'Origin': srv.base } });
  assert.strictEqual(opened.status, 200);
  assert.deepStrictEqual(await opened.json(), { ok: true, status: 'opening' });
});

test('smoke: /api/tips and /api/apps and /api/registry respond', async t => {
  const srv = await boot(t);
  const tips = await (await fetch(srv.base + '/api/tips')).json();
  assert.strictEqual(tips.ok, true);
  assert.strictEqual(tips.tips.length, 2, 'two non-protected tips');
  assert.ok(tips.tips.every(x => x.file !== 'CONSTITUTION.md'));

  const apps = await (await fetch(srv.base + '/api/apps')).json();
  assert.strictEqual(apps.ok, true);
  assert.strictEqual(apps.apps.length, 2);

  const reg = await (await fetch(srv.base + '/api/registry')).json();
  assert.strictEqual(reg.ok, true);
  assert.strictEqual(reg.docs.length, 3);
});

test('tool folders resolve only registered local directories and require a local origin', async t => {
  const srv = await boot(t);
  const fs = require('node:fs');
  const path = require('node:path');
  const {toolFolder} = require('../tool-registry');
  const dirs = [srv.toolsDir];
  const dir = path.join(srv.toolsDir, 'folder-test');
  fs.mkdirSync(dir);
  const set = projectPath => fs.writeFileSync(path.join(dir,'manifest.json'), JSON.stringify({id:'folder-test',projectPath}));
  set('');
  assert.deepStrictEqual(toolFolder('folder-test',dirs),{kind:'registration',path:fs.realpathSync(dir)});
  set(srv.home);
  assert.deepStrictEqual(toolFolder('folder-test',dirs),{kind:'project',path:fs.realpathSync(srv.home)});
  for (const value of ['../other','//server/share',path.join(dir,'manifest.json'),path.join(dir,'missing')]) {
    set(value);
    assert.strictEqual(toolFolder('folder-test',dirs),null);
  }
  assert.strictEqual(toolFolder('../folder-test',dirs),null);
  const url = srv.base + '/api/tools/folder/folder-test';
  assert.strictEqual((await fetch(url,{method:'POST'})).status,403);
  const r = await fetch(url,{method:'POST',headers:{Origin:srv.base,'Content-Type':'application/json'},body:JSON.stringify({path:srv.home})});
  assert.strictEqual(r.status,404);
});
