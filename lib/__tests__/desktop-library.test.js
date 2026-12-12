'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const library = require('../desktop-library');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agentboard-library-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
test('desktop starts with an empty self-contained library; preserves extra config', t => {
  const base = fixture(t), config = path.join(base, 'settings.json');
  fs.writeFileSync(config, JSON.stringify({ theme: 'olive' }));
  const created = library.select(config, path.join(base, '中文 skills'));
  assert.equal(library.current(config).id, created.id);
  assert.deepEqual(fs.readdirSync(path.join(created.root, 'tools')), []);
  assert.deepEqual(fs.readdirSync(path.join(created.root, 'skills')), []);
  assert.equal(JSON.parse(fs.readFileSync(config)).theme, 'olive');
});
test('missing library is an error, never silent recreation', t => {
  const base = fixture(t), config = path.join(base, 'settings.json');
  const created = library.select(config, path.join(base, 'library'));
  fs.renameSync(created.root, path.join(base, 'moved'));
  assert.throws(() => library.current(config), /资料库不存在/);
  assert.equal(fs.existsSync(created.root), false);
});
test('legacy schemaVersion is accepted without rewriting; conflicting versions rejected', t => {
  const dir=path.join(fixture(t),'library'); library.initialize(dir);
  const file=path.join(dir,'agentboard-data.json');
  const legacy=JSON.stringify({id:'default',schemaVersion:1});fs.writeFileSync(file,legacy);
  assert.equal(library.inspect(dir).id,'default');assert.equal(fs.readFileSync(file,'utf8'),legacy);
  fs.writeFileSync(file,JSON.stringify({id:'default',schema:1,schemaVersion:2}));
  assert.throws(()=>library.inspect(dir),/不受支持/);
});
test('unknown nonempty folder and corrupt config are not overwritten', t => {
  const base = fixture(t), config = path.join(base, 'settings.json');
  fs.writeFileSync(path.join(base, 'private.txt'), 'keep');
  assert.throws(() => library.initialize(base), /非空/);
  fs.writeFileSync(config, '{broken');
  assert.throws(() => library.current(config), /配置损坏/);
  assert.equal(fs.readFileSync(config, 'utf8'), '{broken');
});
test('future schema cannot be opened for writing', t => {
  const base = fixture(t), dir = path.join(base, 'library');
  const created = library.initialize(dir);
  fs.writeFileSync(path.join(dir, 'agentboard-data.json'), JSON.stringify({ ...created, schema: 99 }));
  assert.throws(() => library.inspect(dir), /不受支持/);
});
