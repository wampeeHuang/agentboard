// Link icon contract: bundled filename or icon-<sha256>.<raster extension>.
// Remote discovery visits only the site's public origin, never a private document URL.
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var dns = require('dns').promises;
var https = require('https');
var http = require('http');
var paths = require('./paths');
var CACHE_DIR = path.join(paths.CONFIG_DIR, 'link-icons');
var presets = [
  { icon: '', label: '通用链接' },
  { icon: 'feishu-base.png', label: '飞书多维表格' },
  { icon: 'microsoft.svg', label: 'Microsoft / Office' },
  { icon: 'word.svg', label: 'Word 文档' },
  { icon: 'excel.svg', label: 'Excel 表格' },
  { icon: 'powerpoint.svg', label: 'PowerPoint 演示' }
];
function domain(host, base) { return host === base || host.endsWith('.' + base); }
function identify(u) {
  var h = u.hostname.toLowerCase(), p = u.pathname.toLowerCase();
  if (['feishu.cn', 'feishu.net', 'larksuite.com'].some(d => domain(h, d)) && /^\/base(?:\/|$)/.test(p))
    return { icon: 'feishu-base.png', label: '飞书多维表格' };
  if (['office.com', 'office.net', 'office.live.com', 'officeapps.live.com', 'microsoft365.com', 'microsoft.com', 'sharepoint.com', 'onedrive.live.com', '1drv.ms'].some(d => domain(h, d))) {
    if (h.startsWith('excel.') || /\.xlsx?$/.test(p) || /^\/(?:x|:x:)\//.test(p)) return { icon: 'excel.svg', label: 'Excel 表格' };
    if (h.startsWith('word.') || /\.docx?$/.test(p) || /^\/(?:w|:w:)\//.test(p)) return { icon: 'word.svg', label: 'Word 文档' };
    if (h.startsWith('powerpoint.') || /\.pptx?$/.test(p) || /^\/(?:p|:p:)\//.test(p)) return { icon: 'powerpoint.svg', label: 'PowerPoint 演示' };
    return { icon: 'microsoft.svg', label: domain(h, 'sharepoint.com') ? 'SharePoint' : domain(h, 'onedrive.live.com') || h === '1drv.ms' ? 'OneDrive' : 'Microsoft / Office' };
  }
  return null;
}
// Resolve IPv4 only and pin the validated address in the socket lookup (DNS rebinding safe).
function publicIPv4(ip) {
  var a = ip.split('.').map(Number);
  return a.length === 4 && a.every(n => Number.isInteger(n) && n >= 0 && n <= 255) &&
    ![0, 10, 127].includes(a[0]) && a[0] < 224 &&
    !(a[0] === 169 && a[1] === 254) && !(a[0] === 172 && a[1] >= 16 && a[1] <= 31) &&
    !(a[0] === 192 && (a[1] === 168 || a[1] === 0 || a[1] === 2)) &&
    !(a[0] === 100 && a[1] >= 64 && a[1] <= 127) &&
    !(a[0] === 198 && [18, 19, 51].includes(a[1])) && !(a[0] === 203 && a[1] === 0 && a[2] === 113);
}
async function request(raw, signal, redirects) {
  var u = new URL(raw);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || (u.port && !['80','443'].includes(u.port))) throw Error('blocked');
  var addresses = await Promise.race([
    dns.lookup(u.hostname, { family: 4, all: true }),
    new Promise((_, reject) => { if (signal.aborted) reject(Error('timeout')); else signal.addEventListener('abort', () => reject(Error('timeout')), { once: true }); })
  ]);
  if (!addresses.length || addresses.some(a => !publicIPv4(a.address))) throw Error('blocked');
  return new Promise((resolve, reject) => {
    var req = (u.protocol === 'https:' ? https : http).get(u, {
      signal, headers: { 'User-Agent': 'Agentboard-LinkIcon/1.0', Accept: 'text/html,image/*', 'Accept-Encoding': 'identity' },
      lookup: function(host, options, callback) {
        if (options.all) callback(null, [addresses[0]]); else callback(null, addresses[0].address, 4);
      }
    }, res => {
      if ([301,302,303,307,308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        if ((redirects || 0) >= 3) return reject(Error('redirect limit'));
        request(new URL(res.headers.location, u).href, signal, (redirects || 0) + 1).then(resolve, reject); return;
      }
      if (res.statusCode !== 200) { res.resume(); return reject(Error('unavailable')); }
      var chunks = [], size = 0;
      res.on('data', chunk => { size += chunk.length; if (size > 512 * 1024) req.destroy(Error('too large')); else chunks.push(chunk); });
      res.on('error', reject);
      res.on('end', () => resolve({ data: Buffer.concat(chunks), url: u.href, type: String(res.headers['content-type'] || '') }));
    });
    req.on('error', reject);
  });
}
function imageExtension(b) {
  if (b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png';
  if (b.length > 4 && b.readUInt32LE(0) === 65536) return 'ico';
  if (b.subarray(0,3).equals(Buffer.from([255,216,255]))) return 'jpg';
  if (b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WEBP') return 'webp';
  return ''; // No remote SVG/HTML served on the application's origin.
}
function iconCandidates(html, base) {
  var out = [];
  for (var tag of html.match(/<link\b[^>]*>/gi) || []) {
    var attrs = {};
    tag.replace(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g, (_, k, a, b, c) => { attrs[k.toLowerCase()] = a || b || c || ''; return ''; });
    if (!/(?:^|\s)(?:icon|apple-touch-icon)(?:\s|$)/i.test(attrs.rel || '') || !attrs.href) continue;
    try { out.push(new URL(attrs.href.replace(/&amp;/g, '&'), base).href); } catch (_) {}
  }
  return [...new Set(out)].slice(0, 3);
}
var pending = new Map(), recent = new Map();
async function resolveIcon(raw) {
  var u;
  try { u = new URL(raw); } catch (_) { return { ok: false, error: '请输入完整的 http(s) 链接' }; }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return { ok: false, error: '链接仅支持 http(s)，且不能包含账号密码' };
  var known = identify(u);
  if (known) return Object.assign({ ok: true, source: 'preset' }, known);
  var fallback = { ok: true, icon: '', label: u.hostname, source: 'fallback' };
  var origin = u.origin;
  if (recent.has(origin) && recent.get(origin).until > Date.now()) return recent.get(origin).value;
  if (pending.has(origin)) return pending.get(origin);
  if (pending.size >= 4) return fallback;
  var task = (async function() {
    var signal = AbortSignal.timeout(6500), candidates = [];
    try {
      var page = await request(origin + '/', signal);
      if (/text\/html/i.test(page.type)) candidates = iconCandidates(page.data.toString('utf8'), page.url);
    } catch (_) {}
    candidates.push(origin + '/favicon.ico');
    for (var candidate of candidates) {
      if (signal.aborted) break;
      try {
        var result = await request(candidate, signal), ext = imageExtension(result.data);
        if (!ext) continue;
        var icon = 'icon-' + crypto.createHash('sha256').update(result.data).digest('hex') + '.' + ext;
        fs.mkdirSync(CACHE_DIR, { recursive: true });
        fs.writeFileSync(path.join(CACHE_DIR, icon), result.data);
        return { ok: true, icon, label: u.hostname, source: 'website' };
      } catch (_) {}
    }
    return fallback;
  })();
  pending.set(origin, task);
  try {
    var value = await task;
    if (recent.size >= 128) recent.delete(recent.keys().next().value);
    recent.set(origin, { until: Date.now() + 300000, value });
    return value;
  } finally { pending.delete(origin); }
}
module.exports = { presets, identify, publicIPv4, imageExtension, iconCandidates, resolveIcon, CACHE_DIR };
