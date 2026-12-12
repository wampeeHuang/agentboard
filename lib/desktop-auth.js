'use strict';
const crypto = require('node:crypto');
module.exports = function desktopAuth(req, res, next) {
  const expected = process.env.AGENTBOARD_DESKTOP_TOKEN;
  if (!expected) return next();
  try { require('./library-presence').assertPresent(); } catch(e) { return res.status(503).json({ok:false,code:e.code,error:e.message}); }
  const supplied = String(req.get('x-agentboard-desktop') || '');
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
  const agent = process.env.AGENTBOARD_AGENT_TOKEN;
  const bearer = String(req.get('authorization') || '').replace(/^Bearer /, '');
  if (agent && req.path === '/mcp' && Buffer.byteLength(agent) === Buffer.byteLength(bearer) && crypto.timingSafeEqual(Buffer.from(agent),Buffer.from(bearer))) {
    if (req.get('origin')) return res.status(403).json({ok:false,error:'Agent 凭据不允许从网页调用'});
    const tool = req.body?.params?.name;
    if (req.body?.method === 'tools/call' && /^(agentboard_start_tool|agentboard_stop_tool)$/.test(tool)) return res.status(403).json({ok:false,error:'此连接仅授权读取和登记，未授权执行'});
    return next();
  }
  return res.status(401).json({ ok: false, error: '仅允许已授权的桌面会话访问' });
};
