'use strict';
// Desktop-only bootstrap. Never falls back to the developer's active library.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const SCHEMA = 1;
const DIRECTORIES = ['tools', 'apps', 'tips', 'principles', 'skills', 'config', 'state', '_runtime', 'archive'];
function atomicJson(file, value) {
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
}
function inspect(root) {
  const absolute = path.resolve(root);
  const manifest = path.join(absolute, 'agentboard-data.json');
  if (!fs.existsSync(manifest)) throw new Error('资料库不存在或缺少清单，请重新选择原资料库；不会新建空库代替。');
  let data;
  try { data = JSON.parse(fs.readFileSync(manifest, 'utf8')); }
  catch (_) { throw new Error('资料库清单损坏，请恢复备份或重新选择。'); }
  const version = data.schema === undefined ? data.schemaVersion : data.schema;
  if (version !== SCHEMA || (data.schemaVersion !== undefined && data.schemaVersion !== SCHEMA) || typeof data.id !== 'string' || !data.id) throw new Error('资料库格式不受支持，未修改任何内容。');
  for (const dir of DIRECTORIES) {
    const file = path.join(absolute, dir);
    const stat = fs.lstatSync(file);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('资料库目录异常：' + dir);
  }
  fs.accessSync(absolute, fs.constants.R_OK | fs.constants.W_OK);
  return { root: absolute, ...data };
}
function initialize(root) {
  if (!path.isAbsolute(root)) throw new Error('请选择绝对目录。');
  const absolute = path.resolve(root);
  if (fs.existsSync(path.join(absolute, 'agentboard-data.json'))) return inspect(absolute);
  if (fs.existsSync(absolute) && fs.readdirSync(absolute).length) throw new Error('目标文件夹非空，请选择空文件夹或已有的个人资料库。');
  fs.mkdirSync(absolute, { recursive: true });
  if (fs.lstatSync(absolute).isSymbolicLink()) throw new Error('资料库根目录不能是链接。');
  for (const dir of DIRECTORIES) fs.mkdirSync(path.join(absolute, dir));
  atomicJson(path.join(absolute, 'agentboard-data.json'), {
    id: crypto.randomUUID(), schema: SCHEMA, createdAt: new Date().toISOString(), kind: 'agentboard-library'
  });
  return inspect(absolute);
}
function select(configFile, root) {
  const library = initialize(root);
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  let config = {};
  if (fs.existsSync(configFile)) config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  atomicJson(configFile, { ...config, dataRoot: library.root, libraryId: library.id });
  return library;
}
function current(configFile) {
  if (!fs.existsSync(configFile)) return null;
  let config;
  try { config = JSON.parse(fs.readFileSync(configFile, 'utf8')); }
  catch (_) { throw new Error('资料库位置配置损坏；请选择原资料库恢复。'); }
  if (!config.dataRoot || !path.isAbsolute(config.dataRoot)) throw new Error('资料库位置无效。');
  const library = inspect(config.dataRoot);
  if (config.libraryId !== library.id) throw new Error('该位置的资料库身份已变化，请重新确认。');
  return library;
}
function lock(root) {
  const file = path.join(root, '.desktop-lock.json');
  const nonce = crypto.randomUUID();
  if (fs.existsSync(file)) {
    let old;
    try { old = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { throw new Error('资料库锁损坏，请检查是否另一个应用正在使用。'); }
    if (!Number.isInteger(old.pid) || old.pid <= 0) throw new Error('资料库锁无效，不能安全打开。');
    try { if(old.pid !== process.pid) { process.kill(old.pid, 0); throw new Error('个人资料库正在被另一个应用使用。'); } }
    catch (e) { if (e.code !== 'ESRCH') throw e; }
    fs.unlinkSync(file);
  }
  fs.writeFileSync(file, JSON.stringify({ pid: process.pid, nonce }), { flag: 'wx' });
  return () => { try { if (JSON.parse(fs.readFileSync(file, 'utf8')).nonce === nonce) fs.unlinkSync(file); } catch (_) {} };
}
module.exports = { initialize, inspect, select, current, lock, atomicJson, DIRECTORIES };
