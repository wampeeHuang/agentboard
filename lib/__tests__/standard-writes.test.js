// standard-writes.test.js — 标准化手术的根因回归
//
// 锁死四件事，防止「文档说统一、代码其实没统一」再次发生：
//   1. 唯一写入层：REST 也必须跑 schema，非法 tip 不落盘
//   2. 端口去硬编码：非 3099 端口下，REST 写与 MCP 都可用
//   3. MCP 直写：校验通过即落盘，不通过返回错误且不落盘（无人工审批队列）
//   4. 无例外门禁：无浏览器来源的写（含工具启停）一律 403
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { boot } = require('./helpers');

function browser(base, extra) {
  return Object.assign({ 'Content-Type': 'application/json', 'Origin': base }, extra || {});
}

async function mcp(srv, body) {
  const res = await fetch(srv.base + '/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream' },
    body: JSON.stringify(body)
  });
  return { status: res.status, json: await res.json() };
}

async function callTool(srv, name, args) {
  const r = await mcp(srv, {
    jsonrpc: '2.0', id: 1, method: 'tools/call',
    params: { name: name, arguments: args }
  });
  assert.strictEqual(r.status, 200, 'MCP HTTP 状态');
  const text = r.json && r.json.result && r.json.result.content && r.json.result.content[0] && r.json.result.content[0].text;
  return { isError: !!(r.json && r.json.result && r.json.result.isError), text: text || JSON.stringify(r.json) };
}

test('REST 非法 tip type：400 且不落盘（唯一写入层生效）', async t => {
  const srv = await boot(t);
  const res = await fetch(srv.base + '/api/tips', {
    method: 'POST',
    headers: browser(srv.base),
    body: JSON.stringify({ type: '完全不存在的类型', title: '非法探针', desc: 'x', file: 'illegal-probe.md' })
  });
  assert.strictEqual(res.status, 400);
  const body = await res.json();
  assert.strictEqual(body.code, 'VALIDATION');
  assert.match(body.error, /type 值无效/);
  assert.strictEqual(fs.existsSync(path.join(srv.tipsDir, 'illegal-probe.md')), false, '非法条目不得落盘');
});

test('REST 合法 tip：200 并落盘', async t => {
  const srv = await boot(t);
  const res = await fetch(srv.base + '/api/tips', {
    method: 'POST',
    headers: browser(srv.base),
    body: JSON.stringify({ type: 'fact', title: '合法探针', desc: '正文', file: 'legal-probe.md' })
  });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.file, 'legal-probe.md');
  assert.ok(fs.existsSync(path.join(srv.tipsDir, 'legal-probe.md')));
});

test('非 3099 端口：REST 写与 MCP 都可用（端口无硬编码）', async t => {
  const srv = await boot(t);
  assert.notStrictEqual(srv.port, 3099, '测试实例必须不是 3099，否则这条用例无效');

  const list = await mcp(srv, { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  assert.strictEqual(list.status, 200, 'MCP Host 白名单应随端口派生');
  assert.ok(Array.isArray(list.json.result.tools));
  assert.strictEqual(list.json.result.tools.length, 11, '工具清单应包含技能查询');

  const tip = await fetch(srv.base + '/api/tips', {
    method: 'POST',
    headers: browser(srv.base),
    body: JSON.stringify({ type: 'fact', title: '换端口写', desc: 'x', file: 'port-probe.md' })
  });
  assert.strictEqual(tip.status, 200, '本端口浏览器来源应被放行');
});

test('MCP 写入直接落盘：校验通过即生效', async t => {
  const srv = await boot(t);
  const r = await callTool(srv, 'agentboard_create_tip', {
    type: 'fact', title: 'MCP 直写条目', desc: '验证不再入队', file: 'mcp-direct-probe.md'
  });
  assert.strictEqual(r.isError, false);
  assert.match(r.text, /已写入/);
  assert.ok(fs.existsSync(path.join(srv.tipsDir, 'mcp-direct-probe.md')), '校验通过应立即落盘');

  const list = await (await fetch(srv.base + '/api/tips')).json();
  assert.ok(list.tips.some(x => x.file === 'mcp-direct-probe.md'), '写后可被读到');
});

test('MCP 非法输入：返回错误且不落盘（守卫在写入层，不在审批环节）', async t => {
  const srv = await boot(t);
  const r = await callTool(srv, 'agentboard_create_tip', {
    type: 'bogus', title: '坏条目', desc: 'x', file: 'mcp-bad-probe.md'
  });
  assert.strictEqual(r.isError, true);
  assert.match(r.text, /写入失败|VALIDATION/);
  assert.strictEqual(fs.existsSync(path.join(srv.tipsDir, 'mcp-bad-probe.md')), false, '校验失败不得落盘');
});

test('待审通道已移除：无 pending 端点、无相关工具', async t => {
  const srv = await boot(t);
  const res = await fetch(srv.base + '/api/pending');
  assert.strictEqual(res.status, 404, '/api/pending 应已不存在');

  const list = await mcp(srv, { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const names = list.json.result.tools.map(x => x.name);
  assert.strictEqual(names.filter(n => n === 'agentboard_find_skills').length, 1);
  assert.strictEqual(names.some(n => /pending|approve|confirm/.test(n)), false);
});

test('门禁无例外：无 Origin 的写与控制面都 403', async t => {
  const srv = await boot(t);
  const write = await fetch(srv.base + '/api/principles', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'engineering', title: 'x', what: 'y', how: 'z' })
  });
  assert.strictEqual(write.status, 403);
  assert.strictEqual((await write.json()).code, 'WRITE_VIA_MCP_ONLY');

  const ctrl = await fetch(srv.base + '/api/tools/stop/webapp', { method: 'POST' });
  assert.strictEqual(ctrl.status, 403, '控制面不再对 curl 豁免');
});

test('无进程 CLI 的 REST / MCP 状态一致，显式命令可写回', async t => {
  const srv = await boot(t);
  const id = 'cli-probe';
  const created = await callTool(srv, 'agentboard_create_tool', {
    id, name: '命令样本', category: '创作', type: 'cli',
    description: '【用途】验证命令。【何时用】测试命令时使用。', capability: '验证命令',
    url: 'https://example.com/', trigger: '/probe'
  });
  assert.ok(!created.isError, created.text);
  const tools = await (await fetch(srv.base + '/api/tools')).json();
  const rest = (tools.tools || tools).find(tool => tool.id === id);
  const read = async () => JSON.parse((await callTool(srv, 'agentboard_get_tool', { id })).text);
  for (const tool of [rest, await read()]) {
    assert.strictEqual(tool.state, 'remote');
    assert.strictEqual(tool.stateId, 'remote');
    assert.strictEqual(tool.recovery, null);
    assert.strictEqual(tool.url, 'https://example.com/');
    assert.strictEqual(tool.trigger, '/probe');
  }
  const updated = await callTool(srv, 'agentboard_update_tool', {
    id, startCommand: 'node --version', openCommand: 'node --version', processPath: __filename
  });
  assert.ok(!updated.isError, updated.text);
  const changed = await read();
  assert.strictEqual(changed.openCommand, 'node --version');
  assert.strictEqual(changed.processPath, __filename);
  assert.strictEqual(changed.stateId, 'stopped');
});

test('API 只登记密钥的环境变量名，可回读、清空，拒绝无效格式', async t => {
  const srv = await boot(t);
  const id = 'api-env-probe';
  const created = await callTool(srv, 'agentboard_create_tool', {
    id, name:'接口样本', category:'创作', type:'api', apiBase:'https://example.com/',
    description:'【用途】验证接口。【何时用】测试接口时使用。', capability:'验证接口', apiKeyName:'PROBE_KEY'
  });
  assert.ok(!created.isError, created.text);
  const read = async () => JSON.parse((await callTool(srv, 'agentboard_get_tool', {id})).text);
  assert.strictEqual((await read()).apiKeyName, 'PROBE_KEY');
  const update = apiKeyName => callTool(srv, 'agentboard_update_tool', { id, apiKeyName });
  assert.ok((await update('invalid name')).isError);
  assert.strictEqual((await read()).apiKeyName, 'PROBE_KEY');
  assert.ok(!(await update('')).isError);
  assert.strictEqual((await read()).apiKeyName, '');
});
