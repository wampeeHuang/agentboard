/* Desktop-only, loaded by the authenticated host. Existing browser UI is unchanged. */
(function () {
  if (!window.agentboardDesktop) return;
  const call = window.agentboardDesktop.call;
  TOOLS_SUB_DEFAULT = [];
  renderToolsSub();
  const skillFrame = document.querySelector('#page-capabilities iframe');
  window.addEventListener('message', async event => {
    if (!skillFrame || event.source !== skillFrame.contentWindow || event.origin !== new URL(skillFrame.src).origin) return;
    try {
      if(event.data?.type === 'agentboard-import-skill') await call('import-skill', event.data.kind === 'zip' ? 'zip' : 'folder');
      if(event.data?.type === 'agentboard-export-skill') await call('export-skill',event.data.id);
    } catch(e) { alert(e.message); }
  });
  const oldForm = window.openToolForm;
  window.openToolForm = async function(id, mode) {
    if (id) return oldForm(id, mode);
    const overlay = document.createElement('dialog');
    overlay.style.cssText = 'border:0;border-radius:20px;padding:28px;width:min(500px,80vw);box-shadow:0 10px 60px #0003;color:#344722';
    overlay.innerHTML = '<h2>添加你的工具入口</h2><p>填写网址或选择本机文件。登记入口不会安装软件。</p><form method="dialog"><label>名称<input name="name" required maxlength="80"></label><label>网址或本机位置<input name="target" required></label><button type="button" data-pick="file">选文件</button> <button type="button" data-pick="folder">选文件夹</button><label>它帮你完成什么 AI 工作？<input name="purpose" maxlength="200"></label><label>分类<select name="category"></select></label><p role="alert"></p><button type="submit">添加</button> <button type="button" data-cancel>取消</button> <button type="button" data-advanced>高级登记</button></form>';
    await ensureToolSchema();
    if(!dimCatValues?.length) return toast('无法读取工具分类，请刷新后重试');
    const category=overlay.querySelector('[name=category]');
    category.replaceChildren(...dimCatValues.map(name=>new Option(name,name)));
    category.value=dimCatValues.includes('查阅')?'查阅':defaultCategory;
    overlay.querySelectorAll('input,select').forEach(el => el.style.cssText = 'display:block;box-sizing:border-box;width:100%;padding:10px;margin:4px 0 14px;background:#eff3ec;border:0;border-radius:8px;font:inherit');
    overlay.querySelectorAll('[data-pick]').forEach(el => el.onclick = async () => {
      const target = await call('pick-target', el.dataset.pick); if (target) overlay.querySelector('[name=target]').value = target;
    });
    overlay.querySelector('[data-cancel]').onclick = () => overlay.close();
    overlay.querySelector('[data-advanced]').onclick = () => { overlay.close(); oldForm(null, 'new'); };
    overlay.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const button = overlay.querySelector('[type=submit]'); button.disabled = true;
      try { await call('add-entry', Object.fromEntries(new FormData(e.target))); overlay.close(); await fetchTools(); }
      catch (error) { overlay.querySelector('[role=alert]').textContent = error.message; button.disabled = false; }
    };
    overlay.onclose = () => overlay.remove(); document.body.append(overlay); overlay.showModal();
  };
  const oldButtons = window.toolStateBtns;
  window.desktopOpenEntry = async function(id) {
    try { await call('open-entry', id); } catch(e) { alert(e.message); } finally { fetchTools(); }
  };
  window.toolStateBtns = function(t, state, compact) {
    if (!t.startCommand && ['broken','incomplete','orphan','stale_path','disabled'].indexOf(state) < 0) {
      return [window.toolAction(t, compact, 'go', 'new-window', '打开', 'desktopOpenEntry(\'' + t.id + '\')')];
    }
    return oldButtons(t, state, compact);
  };
  const oldOpen = window.toolOpenBtn;
  window.toolOpenBtn = (t, compact) => !t.startCommand ? '' : oldOpen(t, compact);
  const oldMeta = window.metaRowHtml;
  window.metaRowHtml = function(t, state) {
    return oldMeta(t,state) + '<div style="padding:0 16px 12px;color:#63725a;font-size:13px">' + escHtml(t.stateDetail || '状态未确认') + (t.checkedAt ? ' · ' + new Date(t.checkedAt).toLocaleTimeString() : '') + '</div>';
  };
  let polling = false;
  STATE_META.unknown = {label:'待确认',chip:'off'};
  const originalAuditSection=window.auditSection;
  window.auditSection=function(key,name,desc,result,kind){return result?.skipped ? '' : originalAuditSection(key,name,desc,result,kind);};
  const oldRender = window.render;
  window.render = function() {
    oldRender();
    if (toolsLoadState === 'loaded' && tools.length === 0) {
      const grid=document.getElementById('toolGrid');
      if(grid) {grid.innerHTML=collectionEmpty('还没有工具', '添加工具', "openToolForm(null,'new')");}
    }
  };
  async function refresh() { if (document.hidden || polling) return; polling = true; try { await fetchTools(); } finally { polling = false; } }
  setInterval(refresh,15000); window.addEventListener('focus',refresh); refresh();
})();
