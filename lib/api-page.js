// api-page.js — API reference page HTML generator
// used by server.js /api route (Accept: text/html)
// v2: fully data-driven from data.endpoints objects

var runtimeConfig = require('./runtime-config');

module.exports = function apiHTML(data) {
  var jsonStr = JSON.stringify(data, null, 2);
  var esc = function(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };

  // Build cards from endpoints data
  var cards = [];
  var catSet = {}; // track unique categories

  Object.keys(data.endpoints).forEach(function(k) {
    var ep = data.endpoints[k];
    var method = k.split(' ')[0];
    var epPath = k.substring(method.length + 1);

    // Support both old format (string) and new format (object)
    var isObj = typeof ep === 'object' && ep !== null;
    var desc = isObj ? (ep.description || '') : String(ep);
    var cat  = isObj ? (ep.category || '其他') : '其他';
    var curl = isObj ? (ep.curl || '') : '';
    var body = isObj ? (ep.body || '') : '';
    var resp = isObj ? (ep.response || '') : '';
    var note = isObj ? (ep.note || '') : '';

    catSet[cat] = true;

    cards.push({
      method: method,
      epPath: epPath,
      cat: cat,
      desc: desc,
      curl: curl,
      body: body,
      resp: resp,
      note: note
    });
  });

  // Build category defs from actual data
  var catOrder = ['服务发现', '工具管理', '定时任务', '统计', '联邦巡检', '文件操作'];
  var catDefs = [{ id: 'all', label: '全部 All' }];
  catOrder.forEach(function(c) { if (catSet[c]) catDefs.push({ id: c, label: c + ' / ' + (c === '服务发现' ? 'Discovery' : c === '工具管理' ? 'Tool Mgmt' : c === '定时任务' ? 'Cron' : c === '统计' ? 'Stats' : c === '联邦巡检' ? 'Loop' : c === '文件操作' ? 'File Ops' : c) }); });
  // Add any other categories not in the predefined order
  Object.keys(catSet).forEach(function(c) { if (catOrder.indexOf(c) === -1) catDefs.push({ id: c, label: c }); });

  var catCounts = {};
  catDefs.forEach(function(c) { catCounts[c.id] = 0; });
  cards.forEach(function(c) { catCounts[c.cat] = (catCounts[c.cat] || 0) + 1; });
  catCounts.all = cards.length;

  var catBar = '<div class="cat-bar" id="catBar">' +
    catDefs.map(function(c) {
      if (!catCounts[c.id] && c.id !== 'all') return '';
      return '<button class="cat-pill' + (c.id === 'all' ? ' active' : '') + '" data-cat="' + esc(c.id) + '" onclick="setApiFilter(\'' + esc(c.id) + '\')">' + esc(c.label) + '<span class="count">' + catCounts[c.id] + '</span></button>';
    }).join('') +
    '</div>';

  // Group cards by category for section display
  var sectionOrder = catDefs.filter(function(c) { return c.id !== 'all' && catCounts[c.id] > 0; });

  var sectionsHTML = '';
  sectionOrder.forEach(function(sec) {
    var secCards = cards.filter(function(c) { return c.cat === sec.id; });
    sectionsHTML += '<div class="section-bar"><h2>' + esc(sec.label) + '</h2><span class="section-count">' + secCards.length + ' 个端点</span></div>';
    sectionsHTML += secCards.map(function(c, idx) {
      var globalIdx = cards.indexOf(c);
      var curlEsc = esc(c.curl);
      var bodyBlock = c.body ? '<div class="ep-body"><span class="ep-body-label">请求体 / Body:</span> ' + esc(c.body) + '</div>' : '';
      var respBlock = c.resp ? '<div class="ep-body ep-resp"><span class="ep-body-label">响应 / Response:</span> <code>' + esc(c.resp) + '</code></div>' : '';
      var noteBlock = c.note ? '<div class="ep-note">⚠ ' + esc(c.note) + '</div>' : '';
      var epUrl = runtimeConfig.BASE_URL + c.epPath;

      var pathHTML = c.method === 'GET'
        ? '<a class="ep-path ep-link" href="' + esc(epUrl) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">' + esc(c.epPath) + '</a>'
        : '<code class="ep-path">' + esc(c.epPath) + '</code>';

      return '<div class="card-wrap" data-cat="' + esc(c.cat) + '">' +
        '<div class="card ep-card" id="epCard' + globalIdx + '">' +
          '<div class="ep-main">' +
            '<div class="ep-head">' +
              '<span class="method-badge method-' + c.method.toLowerCase() + '">' + esc(c.method) + '</span>' +
              pathHTML +
              (curlEsc ? '<span class="ep-expand-icon" onclick="event.stopPropagation();toggleEp(' + globalIdx + ')" title="展开 curl 示例 / Expand curl">+</span>' : '') +
            '</div>' +
            '<div class="ep-desc">' + esc(c.desc) + '</div>' +
            noteBlock +
          '</div>' +
          (curlEsc ? '<div class="ep-detail" id="epDetail' + globalIdx + '">' +
            '<div class="ep-curl-label">cURL 示例 / Example</div>' +
            '<pre class="ep-curl">' + curlEsc + '</pre>' +
            bodyBlock +
            respBlock +
            '<div class="ep-try">' +
              '<span class="ep-url-label">请求地址 / Request URL:</span>' +
              '<code class="ep-full-url">' + esc(epUrl) + '</code>' +
            '</div>' +
          '</div>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  });

  return '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>API 控制面 / API Reference</title>\n' +
    '<link rel="icon" type="image/svg+xml" href="/logo.svg">\n' +
    '<link rel="stylesheet" href="/_tokens.css">\n' +
    '<style>\n' +
    '  *{margin:0;padding:0;box-sizing:border-box}\n' +
    '  body{font-family:Inter,"Microsoft YaHei UI","Noto Sans SC",sans-serif;background:var(--paper);color:var(--text);min-height:100vh;font-weight:300;font-size:16px}\n' +
    '  .hero{background:var(--green);color:var(--on-brand);padding:56px 32px 48px}\n' +
    '  .hero-inner{max-width:1200px;margin:0 auto}\n' +
    '  .hero-mono{font-family:"JetBrains Mono","SF Mono","Consolas",monospace;font-size:10px;font-weight:500;letter-spacing:.08em;opacity:.45;margin-bottom:10px}\n' +
    '  .hero h1{font-size:min(3.6vw,4.4vh);font-weight:200;letter-spacing:-0.02em;line-height:1.15}\n' +
    '  .hero .tagline{font-size:15px;font-weight:300;opacity:.7;margin-top:10px;line-height:1.6;max-width:600px;letter-spacing:-0.01em}\n' +
    '  .hero .ver{font-size:11px;opacity:.4;margin-top:4px;font-family:"JetBrains Mono","SF Mono","Consolas",monospace}\n' +
    '  .hero .truth-note{font-size:12px;opacity:.5;margin-top:10px;line-height:1.6;max-width:600px;font-weight:300;border-left:2px solid rgba(var(--paper-rgb),.3);padding-left:12px}\n' +
    '  .content{margin:0 auto;padding:24px 32px 48px}\n' +
    '  .cat-bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}\n' +
    '  .cat-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);border-radius:20px;background:var(--paper-tint);color:var(--text-secondary);padding:6px 16px;font-size:13px;font-weight:400;cursor:pointer;font-family:Inter,"Microsoft YaHei UI","Noto Sans SC",sans-serif;transition:all .15s;user-select:none;-webkit-user-select:none}\n' +
    '  .cat-pill:hover{border-color:var(--border);color:var(--text);background:var(--paper-tint)}\n' +
    '  .cat-pill.active{background:var(--green);border-color:var(--green);color:var(--on-brand)}\n' +
    '  .cat-pill .count{font-size:11px;opacity:.6;font-family:"JetBrains Mono","SF Mono","Consolas",monospace;min-width:16px;text-align:center}\n' +
    '  .cat-pill.active .count{opacity:.8}\n' +
    '  .card-grid{display:flex;flex-wrap:wrap;gap:12px}\n' +
    '  .card-wrap{flex:0 0 460px;position:relative;user-select:text;-webkit-user-select:text}\n' +
    '  .card-wrap.hidden-card{display:none}\n' +
    '  .card{background:var(--paper);border:1px solid var(--border);padding:16px 20px;min-height:120px;display:flex;flex-direction:column;overflow:hidden;transition:border-color .15s,box-shadow .15s;position:relative}\n' +
    '  .card:hover{border-color:var(--border);box-shadow:0 2px 8px rgba(0,0,0,.04)}\n' +
    '  .ep-card .ep-main{display:flex;flex-direction:column;flex:1}\n' +
    '  .ep-card .ep-head{display:flex;align-items:center;gap:10px;margin-bottom:8px}\n' +
    '  .method-badge{display:inline-block;width:52px;text-align:center;padding:2px 0;font-size:10px;font-weight:500;font-family:"JetBrains Mono","SF Mono","Consolas",monospace;letter-spacing:.04em;flex-shrink:0}\n' +
    '  .method-get{background:#E3F2E5;color:#1B6B2E}\n' +
    '  .method-post{background:#FDE8C8;color:#8B5E14}\n' +
    '  .method-put{background:#E8E0F0;color:#6B3FA0}\n' +
    '  .method-delete{background:#FDDEDE;color:#B91C1C}\n' +
    '  .ep-path{font-size:13px;font-family:"JetBrains Mono","SF Mono","Consolas",monospace;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}\n' +
    '  a.ep-link{color:var(--green);text-decoration:none;cursor:pointer}\n' +
    '  a.ep-link:hover{text-decoration:underline}\n' +
    '  a.ep-link::after{content:" ↗";font-size:10px;color:var(--text-muted)}\n' +
    '  .ep-expand-icon{font-size:14px;color:var(--text-muted);flex-shrink:0;width:20px;text-align:center;transition:transform .2s;font-family:"JetBrains Mono","SF Mono","Consolas",monospace;line-height:1;cursor:pointer;user-select:none;-webkit-user-select:none}\n' +
    '  .ep-expand-icon:hover{color:var(--green)}\n' +
    '  .card.expanded .ep-expand-icon{transform:rotate(45deg);color:var(--green)}\n' +
    '  .ep-desc{font-size:12px;color:var(--text-secondary);line-height:1.6;flex:1;overflow:hidden;margin-bottom:6px}\n' +
    '  .ep-note{font-size:11px;color:#8B5E14;line-height:1.5;margin-top:4px;padding:4px 8px;background:#FFF8F0;border-left:2px solid #F59E0B}\n' +
    '  .ep-detail{display:none;margin-top:12px;padding-top:12px;border-top:1px solid var(--border)}\n' +
    '  .card.expanded .ep-detail{display:block}\n' +
    '  .card.expanded{border-color:var(--green)}\n' +
    '  .ep-curl-label{font-size:10px;color:var(--text-muted);font-family:"JetBrains Mono","SF Mono","Consolas",monospace;letter-spacing:.04em;margin-bottom:6px;text-transform:uppercase}\n' +
    '  .ep-curl{background:var(--paper-tint);padding:10px 14px;font-family:"JetBrains Mono","SF Mono","Consolas",monospace;font-size:11px;line-height:1.5;color:var(--text-secondary);overflow-x:auto;white-space:pre-wrap;word-break:break-all;user-select:text;-webkit-user-select:text;cursor:text}\n' +
    '  .ep-body{margin-top:8px;font-size:11px;color:var(--text-secondary);font-family:Inter,"Microsoft YaHei UI","Noto Sans SC",sans-serif;background:var(--paper-tint);padding:8px 12px;line-height:1.5}\n' +
    '  .ep-body-label{font-size:10px;color:var(--text-muted);font-family:"JetBrains Mono","SF Mono","Consolas",monospace;letter-spacing:.04em;display:block;margin-bottom:4px}\n' +
    '  .ep-body code{font-family:"JetBrains Mono","SF Mono","Consolas",monospace;font-size:11px;color:var(--green)}\n' +
    '  .ep-resp{margin-top:4px;background:var(--paper-tint)}\n' +
    '  .ep-try{margin-top:8px;display:flex;align-items:center;gap:8px;font-size:11px;flex-wrap:wrap}\n' +
    '  .ep-url-label{color:var(--text-muted);flex-shrink:0}\n' +
    '  .ep-full-url{font-family:"JetBrains Mono","SF Mono","Consolas",monospace;font-size:11px;color:var(--green);background:var(--paper-tint);padding:2px 8px;user-select:text;-webkit-user-select:text;cursor:text}\n' +
    '  .section-bar{display:flex;align-items:center;gap:12px;margin-bottom:14px;padding-top:24px;border-top:1px solid var(--border)}\n' +
    '  .section-bar:first-of-type{border-top:none;padding-top:0}\n' +
    '  .section-bar h2{font-size:18px;font-weight:400;letter-spacing:-0.01em;border:none;padding:0;margin:0}\n' +
    '  .section-bar .section-count{font-size:12px;color:var(--text-muted);font-family:"JetBrains Mono","SF Mono","Consolas",monospace}\n' +
    '  .footer{max-width:1200px;margin:0 auto;padding:24px 32px;border-top:1px solid var(--border);font-size:12px;color:var(--text-muted);display:flex;justify-content:space-between}\n' +
    '  .footer a{color:var(--green);text-decoration:none}\n' +
    '  .back-link{display:inline-block;margin-bottom:16px;font-size:13px;font-weight:300;color:var(--text-secondary);text-decoration:none;border:1px solid var(--border);padding:6px 16px;transition:all .15s}\n' +
    '  .back-link:hover{border-color:var(--green);color:var(--green)}\n' +
    '</style>\n</head>\n<body>\n' +
    '<div class="hero"><div class="hero-inner">\n' +
    '  <a href="/" style="color:inherit;text-decoration:none;font-size:13px;font-family:\"JetBrains Mono\",\"SF Mono\",\"Consolas\",monospace;opacity:.5;letter-spacing:.04em">← 工具架 Dashboard</a>\n' +
    '  <div class="hero-mono" style="margin-top:10px">API 控制面 / API REFERENCE</div>\n' +
    '  <h1>HTTP API 端点参考 / Endpoint Reference</h1>\n' +
    '  <div class="tagline">Agentboard JSON API — ' + cards.length + ' 个端点，分 ' + sectionOrder.length + ' 类，包含 cURL 示例、请求体、响应格式 / ' + cards.length + ' endpoints across ' + sectionOrder.length + ' categories</div>\n' +
    '  <div class="ver">v' + esc(data.version) + '</div>\n' +
    '  <div class="truth-note">唯一真相源 / Single source of truth — 工具状态由 <code>~/.agentboard/tools/*/manifest.json</code> 定义。操作记录见 <a href="/tips" style="color:inherit;text-decoration:underline">/tips</a>。</div>\n' +
    '</div></div>\n' +
    '<div class="content">\n' +
    '  <a class="back-link" href="/">← 返回工具架</a>\n' +
    '  ' + catBar + '\n' +
    '  <div class="card-grid" id="cardGrid">' + sectionsHTML + '</div>\n' +
    '  <details style="margin-top:32px;padding-top:20px;border-top:1px solid var(--border)">\n' +
    '    <summary style="font-size:13px;font-family:\"JetBrains Mono\",\"SF Mono\",\"Consolas\",monospace;color:var(--text-muted);cursor:pointer">查看原始 JSON / Raw JSON (AI 可直接解析)</summary>\n' +
    '    <pre style="background:var(--paper-tint);padding:16px 20px;margin-top:8px;font-family:\"JetBrains Mono\",\"SF Mono\",\"Consolas\",monospace;font-size:11px;line-height:1.6;overflow-x:auto;color:var(--text-secondary)">' + esc(jsonStr) + '</pre>\n' +
    '  </details>\n' +
    '</div>\n' +
    '<div class="footer"><span>curl ' + esc(runtimeConfig.BASE_URL) + '/api | jq</span><a href="/api">GET /api</a></div>\n' +
    '<script>\n' +
    'var apiFilter="all";\n' +
    'var expandedIdx=-1;\n' +
    'function setApiFilter(t){\n' +
    '  apiFilter=t;\n' +
    '  document.querySelectorAll(".cat-pill").forEach(function(p){p.classList.remove("active");});\n' +
    '  document.querySelectorAll(".cat-pill").forEach(function(p){if(p.dataset.cat===apiFilter)p.classList.add("active");});\n' +
    '  document.querySelectorAll(".card-wrap").forEach(function(c){\n' +
    '    if(apiFilter==="all"||c.dataset.cat===apiFilter){c.classList.remove("hidden-card");}\n' +
    '    else{c.classList.add("hidden-card");}\n' +
    '  });\n' +
    '}\n' +
    'function toggleEp(idx){\n' +
    '  var card=document.getElementById("epCard"+idx);\n' +
    '  if(!card)return;\n' +
    '  if(expandedIdx>=0&&expandedIdx!==idx){\n' +
    '    var prev=document.getElementById("epCard"+expandedIdx);\n' +
    '    if(prev)prev.classList.remove("expanded");\n' +
    '  }\n' +
    '  if(card.classList.contains("expanded")){\n' +
    '    card.classList.remove("expanded");\n' +
    '    expandedIdx=-1;\n' +
    '  }else{\n' +
    '    card.classList.add("expanded");\n' +
    '    expandedIdx=idx;\n' +
    '  }\n' +
    '}\n' +
    '</script>\n' +
    '</body>\n</html>';
};
