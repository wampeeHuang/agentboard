'use strict';
const fs = require('node:fs');
const path = require('node:path');
function assertPresent() {
  const id = process.env.AGENTBOARD_LIBRARY_ID;
  if (!id) return;
  try {
    const root = process.env.AGENTBOARD_HOME;
    const data = JSON.parse(fs.readFileSync(path.join(root, 'agentboard-data.json'), 'utf8'));
    if (data.id !== id || (data.schema ?? data.schemaVersion) !== 1) throw new Error('identity');
    for (const dir of ['tools','apps','tips','principles','skills','config','state']) {
      const stat = fs.lstatSync(path.join(root, dir));
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('structure');
    }
  } catch (_) { throw Object.assign(new Error('资料库已断开或身份发生变化，请放回原资料库或重新打开。'), {code:'LIBRARY_UNAVAILABLE',status:503}); }
}
function middleware(req,res,next) {
  try { assertPresent(); next(); }
  catch(e) { res.status(503).json({ok:false,code:e.code,error:e.message}); }
}
module.exports = {assertPresent,middleware};
