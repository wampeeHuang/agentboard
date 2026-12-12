// Both applications use the same controls. Each host owns its link store.
document.body.insertAdjacentHTML('beforeend', `<div class="modal-mask" id="linksModal" onclick="if(event.target===this)closeLinksModal()">
  <div class="modal modal-sm">
    <div class="modal-head">
      <span class="modal-title">外部入口</span>
      <button type="button" class="modal-close link-action-icon" aria-label="关闭外部入口" title="关闭" onclick="closeLinksModal()">${vviIcon('close')}</button>
    </div>
    <div class="modal-body">
      <div class="links-list" id="linksList"></div>
      <div class="links-form">
        <input id="linkId" type="hidden"><input id="linkIcon" type="hidden">
        <div class="field"><label for="linkUrl">链接地址</label><input id="linkUrl" type="url" placeholder="粘贴 https://… 链接，自动识别图标" oninput="queueLinkResolve()"></div>
        <div class="field"><label for="linkLabel">入口名称</label><input id="linkLabel" type="text" maxlength="48" placeholder="例：密钥管理中心" oninput="linkNameEdited=true;updateLinkPreview()"></div>
        <div class="link-preview-row"><button type="button" class="link-icon-island" id="linkIconToggle" aria-label="选择图标" title="选择图标" aria-expanded="false" aria-controls="linkIconPicker" onclick="toggleLinkIconPicker()"><span id="linkPreview"></span></button></div>
        <div id="linkIconPicker" class="link-icon-picker" hidden></div>
        <div id="linkResolveStatus" hidden></div>
        <div class="tf-hint" id="linkFormError"></div>
      </div>
    </div>
    <div class="modal-footer">
      <span class="modal-spacer"></span>
      <button class="btn go" id="saveLinkButton" onclick="saveExternalLink()">添加</button>
    </div>
  </div>
</div>`);
function safeLinkIcon(name) {
  return /^[a-z0-9._-]+\.(svg|png|webp|ico|jpg)$/i.test(name || '') && name.indexOf('..') === -1 ? name : '';
}
function linkIconUrl(icon) { return /^icon-[a-f0-9]{64}\./.test(icon) ? '/api/links/icons/' + icon : '/shared/logos/' + icon; }
function linkIconMarkup(icon) {
  icon = safeLinkIcon(icon);
  var glyph = vviIcon('link');
  // 明确宽高 + 异步解码：图未到时盒子已占位，不会把工具栏顶一下
  return icon ? '<img src="' + escAttr(linkIconUrl(icon)) + '" alt="" width="20" height="20" decoding="async" fetchpriority="high" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="external-link-glyph" hidden>' + glyph + '</span>' : '<span class="external-link-glyph">' + glyph + '</span>';
}
function externalAddBtnHtml(empty) {
  return '<button type="button" class="external-link-add'+(empty?' is-empty':'')+'" id="addExternalLink" title="管理外部入口" aria-label="管理外部入口" onclick="openLinksModal()">'+vviIcon('add')+(empty?' 添加外部入口':'')+'</button>';
}

function externalLinksHtml(list) {
  return list.map(function(l) {
    var ico = linkIconMarkup(safeLinkIcon(l.icon));
    return '<a class="external-link" href="' + escAttr(l.url) + '" target="_blank" rel="noopener noreferrer" title="' + escAttr(l.label) + '">' +
      '<span class="external-link-ico">' + ico + '</span><span>' + escHtml(l.label) + '</span></a>';
  }).join('');
}
function loadExternalLinks() {
  var box = document.getElementById('externalLinks');
  if (!box) return;
  const generation=++linkLoadVersion;
  return fetch('/api/links',{cache:'no-store'}).then(r=>r.json()).then(data=>{
    if(!data.ok)throw Error(data.error||'读取失败');
    if(generation!==linkLoadVersion)return;
    box.innerHTML='<div class="link-strip">'+externalLinksHtml(data.links)+'</div>'+externalAddBtnHtml(!data.links.length);
    box.hidden=false;
  }).catch(()=>{box.hidden=false;box.innerHTML=externalAddBtnHtml(true);toast('入口列表读取失败');});
}
var linkLoadVersion=0;
/* ── 外部入口管理 ── */
function setLinkError(msg) {
  var el = document.getElementById('linkFormError');
  if (!el) return;
  el.textContent = msg || '';
  el.className = 'tf-hint' + (msg ? ' err' : '');
}
function renderLinksModal(list) {
  currentExternalLinks = list || [];
  var box = document.getElementById('linksList');
  if (!box) return;
  var perPage = window.innerHeight < 640 ? 1 : 2;
  var pages = Math.max(1, Math.ceil(currentExternalLinks.length / perPage));
  linksListPage = Math.min(linksListPage, pages - 1);
  box.innerHTML = currentExternalLinks.slice(linksListPage * perPage, (linksListPage + 1) * perPage).map(function(l) {
    var icon = safeLinkIcon(l.icon);
    return '<div class="links-row">' +
      '<span class="external-link-ico">' + linkIconMarkup(icon) + '</span>' +
      '<div class="links-row-main"><div class="links-row-label">' + escHtml(l.label) + '</div>' +
      '<div class="links-row-url">' + escHtml(l.url) + '</div></div>' +
      '<button type="button" class="link-action-icon" title="编辑" aria-label="编辑 ' + escAttr(l.label) + '" onclick="editExternalLink(\'' + escAttr(l.id) + '\')">'+vviIcon('edit')+'</button>' +
      '<button type="button" class="links-row-del link-action-icon" title="删除" aria-label="删除 ' + escAttr(l.label) + '" onclick="deleteExternalLink(\'' + escAttr(l.id) + '\')">'+vviIcon('delete')+'</button></div>';
  }).join('');
  if (pages > 1) box.innerHTML += '<div class="links-pagination"><button type="button" class="btn" aria-label="上一页入口" ' + (linksListPage === 0 ? 'disabled' : '') + ' onclick="linksListPage--;renderLinksModal(currentExternalLinks)">‹</button><span>' + (linksListPage + 1) + ' / ' + pages + '</span><button type="button" class="btn" aria-label="下一页入口" ' + (linksListPage === pages - 1 ? 'disabled' : '') + ' onclick="linksListPage++;renderLinksModal(currentExternalLinks)">›</button></div>';
}
async function refreshLinksModal() {
  try {
    var res = await fetch('/api/links', { cache: 'no-store' });
    var data = await res.json();
    if (!data.ok) return setLinkError(data.error || '入口列表读取失败');
    renderLinksModal(data.links);
  } catch (_) { setLinkError('入口列表读取失败'); }
}
async function openLinksModal() {
  linksListPage=0;resetLinkDraft();
  var modal = document.getElementById('linksModal');
  if (!modal) return;
  modal.style.display = 'flex';
  document.getElementById('linksList').replaceChildren();
  setLinkError('');
  ['linkLabel', 'linkUrl'].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ''; });
  var icon = document.getElementById('linkIcon'); if (icon) icon.value = '';
  loadLinkIconPresets();
  updateLinkPreview();
  setTimeout(function() { var el = document.getElementById('linkUrl'); if (el) el.focus(); }, 30);
  await refreshLinksModal();
}
function closeLinksModal() {
  linkResolveVersion++;
  clearTimeout(linkResolveTimer);
  if (linkResolveController) linkResolveController.abort();
  var modal = document.getElementById('linksModal');
  if (modal) modal.style.display = 'none';
  setLinkError('');
}
async function saveExternalLink() {
  var saveButton = document.getElementById('saveLinkButton');
  if (saveButton.disabled) return;
  var label = (document.getElementById('linkLabel') || {}).value || '';
  var url = (document.getElementById('linkUrl') || {}).value || '';
  var icon = (document.getElementById('linkIcon') || {}).value || '';
  label = label.trim(); url = url.trim();
  if (!label) return setLinkError('标签必填');
  if (!/^https?:\/\//i.test(url)) return setLinkError('URL 需以 http:// 或 https:// 开头');
  saveButton.disabled = true;
  setLinkError('');
  try {
    var res = await fetch('/api/links', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: document.getElementById('linkId').value || undefined, label: label, url: url, icon: icon, openInNewTab: true })
    });
    var data = await res.json();
    if (!data.ok) return setLinkError(data.error || '保存失败');
    closeLinksModal();
    loadExternalLinks();
    toast('已保存入口：' + label);
  } catch (e) { setLinkError('保存失败：' + e.message); }
  finally { saveButton.disabled = false; }
}
async function deleteExternalLink(id) {
  if (!window.confirm('删除这个快捷入口？目标文档会保留。')) return;
  try {
    var res = await fetch('/api/links/' + encodeURIComponent(id), { method: 'DELETE' });
    var data = await res.json();
    if (!data.ok) { toast('删除失败：' + (data.error || '未知错误')); return; }
    if(document.getElementById('linkId').value===id){resetLinkDraft();document.getElementById('linkLabel').value='';document.getElementById('linkUrl').value='';updateLinkPreview();}
    await refreshLinksModal();
    loadExternalLinks();
    toast('已删除入口');
  } catch (e) { toast('删除失败：' + e.message); }
}

/* ── 应用与数据：只做「打开文件夹」和「解耦状态」 ── */
