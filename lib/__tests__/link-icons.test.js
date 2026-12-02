const test = require('node:test');
const assert = require('node:assert/strict');
const icons = require('../link-icons');
const links = require('../links');

test('known links use exact domain boundaries and identifiable product paths', () => {
  assert.equal(icons.identify(new URL('https://tenant.feishu.cn/base/example')).icon, 'feishu-base.png');
  assert.equal(icons.identify(new URL('https://tenant.feishu.cn/wiki/example')), null);
  assert.equal(icons.identify(new URL('https://feishu.cn.evil.test/base/example')), null);
  assert.equal(icons.identify(new URL('https://1drv.ms/x/example')).icon, 'excel.svg');
  assert.equal(icons.identify(new URL('https://tenant.sharepoint.com/files/demo.docx')).icon, 'word.svg');
  assert.equal(icons.identify(new URL('https://www.office.com/')).icon, 'microsoft.svg');
  assert.equal(icons.identify(new URL('https://tenant.sharepoint.com/:x:/r/file')).icon, 'excel.svg');
  assert.equal(icons.identify(new URL('https://word.officeapps.live.com/view')).icon, 'word.svg');
});
test('private and special addresses are rejected before fetching', async () => {
  for (const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','172.16.1.2','192.168.1.1','100.64.1.2','0.0.0.0','224.0.0.1','198.18.1.1']) assert.equal(icons.publicIPv4(ip), false, ip);
  assert.equal(icons.publicIPv4('93.184.216.34'), true);
  assert.equal((await icons.resolveIcon('http://127.0.0.1/private?token=example')).source, 'fallback');
  assert.equal((await icons.resolveIcon('https://user:password@example.com')).ok, false);
  assert.equal((await icons.resolveIcon('javascript:alert(1)')).ok, false);
});
test('icon extraction resolves relative URLs and rejects active content', () => {
  assert.deepEqual(icons.iconCandidates('<link rel="shortcut icon" href="/icon.png"><link href="img/a.png?a=1&amp;b=2" rel="apple-touch-icon">', 'https://example.com/root/'), ['https://example.com/icon.png', 'https://example.com/root/img/a.png?a=1&b=2']);
  assert.equal(icons.imageExtension(Buffer.from('<svg onload="alert(1)"></svg>')), '');
  assert.equal(icons.imageExtension(Buffer.from('<html>login</html>')), '');
  assert.equal(icons.imageExtension(Buffer.from([137,80,78,71,13,10,26,10])), 'png');
  assert.equal(links.safeIcon('../icon.png'), '');
});
test('link API creates, updates, rereads and deletes only its isolated fixture', async t => {
  const { boot } = require('./helpers');
  const server = await boot(t);
  // 门禁模拟：REST 写端点只服务本机看板，测试以同源浏览器身份调用（见 server.js 写入门禁）
  const api = async (url, method, body) => (await fetch(server.base + url, { method: method || 'GET', headers: { 'Content-Type': 'application/json', 'Origin': server.base }, body: body ? JSON.stringify(body) : undefined })).json();
  const resolved = await api('/api/links/resolve', 'POST', { url: 'https://tenant.feishu.cn/base/test' });
  assert.equal(resolved.icon, 'feishu-base.png');
  assert.ok((await api('/api/links/icons')).icons.length > 2);
  const created = await api('/api/links', 'POST', { label: 'Test only', url: 'https://tenant.feishu.cn/base/test', icon: resolved.icon });
  assert.equal(created.ok, true);
  const updated = await api('/api/links', 'POST', { id: created.link.id, label: 'Updated', url: 'https://www.office.com', icon: 'microsoft.svg' });
  assert.equal(updated.link.icon, 'microsoft.svg');
  assert.equal((await api('/api/links')).links.find(l => l.id === created.link.id).label, 'Updated');
  assert.equal((await api('/api/links/' + created.link.id, 'DELETE')).ok, true);
});
