// lib/runtime-config.js — 运行时配置（端口 / 允许来源 / 允许主机）的唯一真相源
//
// 背景：此前端口在 server.js 与 mcp-http.js 里各写死一份 3099，
// 一旦 PORT 变化（端口冲突、桌面壳指定端口），REST 写门禁会 403、MCP 会
// "Invalid Host header"——应用表面在跑，实际读写全废。
// 现在所有派生值都从这一个 PORT 算出来，改端口只改一处。

var fs = require('fs');
var paths = require('./paths');

function readPortFromConfig() {
  try {
    var cfg = JSON.parse(fs.readFileSync(paths.CONFIG_FILE, 'utf8'));
    return cfg && cfg.port ? parseInt(cfg.port, 10) : 0;
  } catch (_) { return 0; }
}

var envPort = parseInt(process.env.PORT || '', 10);
var cfgPort = readPortFromConfig();
var PORT = Number.isFinite(envPort) && envPort > 0 ? envPort : (Number.isFinite(cfgPort) && cfgPort > 0 ? cfgPort : 3099);

var HOST = '127.0.0.1';
var BASE_URL = 'http://' + HOST + ':' + PORT;

// 只认「本机 + 本端口」的本源。此前还列了不带端口的 http://127.0.0.1 / http://localhost，
// 等于给 80 端口的任意本机页面开了写权限，顺手收紧。
var LOCAL_ORIGINS = [
  'http://127.0.0.1:' + PORT,
  'http://localhost:' + PORT
];

var ALLOWED_HOSTS = [
  '127.0.0.1',
  'localhost',
  '127.0.0.1:' + PORT,
  'localhost:' + PORT
];

module.exports = {
  PORT: PORT,
  HOST: HOST,
  BASE_URL: BASE_URL,
  LOCAL_ORIGINS: LOCAL_ORIGINS,
  ALLOWED_HOSTS: ALLOWED_HOSTS,
  isLocalOrigin: function (origin) { return !!origin && LOCAL_ORIGINS.indexOf(String(origin).trim()) !== -1; },
  isAllowedHost: function (host) { return !!host && ALLOWED_HOSTS.indexOf(String(host).trim()) !== -1; }
};
