// Compact tool actions and external link draft state.
var islandOpen = '';
function closeToolsIsland(restoreFocus) {
  var previous = islandOpen;
  islandOpen = '';
  ['search', 'add'].forEach(function(kind) {
    var name = kind === 'search' ? 'Search' : 'Add';
    document.getElementById('island' + name).hidden = true;
    document.getElementById('island' + name + 'Button').setAttribute('aria-expanded', 'false');
  });
  if (restoreFocus && previous) document.getElementById('island' + (previous === 'search' ? 'Search' : 'Add') + 'Button').focus();
}
function toggleToolsIsland(kind) {
  var next = islandOpen === kind ? '' : kind;
  closeToolsIsland();
  if (!next) return;
  islandOpen = next;
  var name = kind === 'search' ? 'Search' : 'Add';
  document.getElementById('island' + name).hidden = false;
  document.getElementById('island' + name + 'Button').setAttribute('aria-expanded', 'true');
  if (kind === 'search') document.getElementById('searchInput').focus();
  else document.querySelector('#islandAdd button').focus();
}
function updateToolSearch() {
  var active = !!document.getElementById('searchInput').value.trim();
  document.getElementById('searchActive').hidden = !active;
  document.getElementById('islandSearchButton').setAttribute('aria-label', active ? '搜索工具，筛选中' : '搜索工具');
  render();
}
function clearToolSearch() { document.getElementById('searchInput').value = ''; updateToolSearch(); document.getElementById('searchInput').focus(); }
document.addEventListener('click', function(e) { if (!e.target.closest('#toolsIsland')) closeToolsIsland(); });
document.addEventListener('focusin', function(e) { if (islandOpen && !e.target.closest('#toolsIsland')) closeToolsIsland(); });
document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && islandOpen) { e.preventDefault(); closeToolsIsland(true); } });

var currentExternalLinks = [], linkPresets = [], linkNameEdited = false, linkIconEdited = false;
var linksListPage = 0;
var linkResolveTimer, linkResolveController, linkResolveVersion = 0;
function resetLinkDraft() {
  linkResolveVersion++;
  clearTimeout(linkResolveTimer);
  if (linkResolveController) linkResolveController.abort();
  linkNameEdited = false; linkIconEdited = false;
  document.getElementById('linkId').value = '';
  document.getElementById('saveLinkButton').textContent = '添加';
  document.getElementById('linkResolveStatus').textContent = '粘贴链接后自动识别，也可自行选择图标';
  document.getElementById('linkIconPicker').hidden = true;
  document.getElementById('linkIconToggle').setAttribute('aria-expanded', 'false');
}
function updateLinkPreview() {
  document.getElementById('linkPreview').innerHTML = linkIconMarkup(document.getElementById('linkIcon').value);
}
async function loadLinkIconPresets() {
  try {
    var res = await fetch('/api/links/icons');
    var data = await res.json();
    if (!data.ok || !Array.isArray(data.icons)) throw Error('invalid presets');
    linkPresets = data.icons;
  } catch (_) { linkPresets = [{ icon: '', label: '通用链接' }, { icon: 'feishu-base.png', label: '飞书多维表格' }]; }
  renderLinkIconPicker();
  positionLinkIconPicker();
}
function renderLinkIconPicker() {
  var chosen = document.getElementById('linkIcon').value;
  document.getElementById('linkIconPicker').innerHTML = linkPresets.map(function(p, i) {
    return '<button type="button" class="link-icon-option" aria-pressed="' + (chosen === p.icon) + '" onclick="chooseLinkIcon(' + i + ')">' + linkIconMarkup(p.icon) + '<span>' + escHtml(p.label) + '</span></button>';
  }).join('') + '<button type="button" class="link-icon-option" onclick="linkIconEdited=false;closeLinkIconPicker();queueLinkResolve()"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M16 8a6 6 0 1 0 0 5M16 3v5h-5"/></svg><span>重新自动识别</span></button>';
  positionLinkIconPicker();
}
function positionLinkIconPicker() {
  var picker = document.getElementById('linkIconPicker');
  if (picker.hidden) return;
  var rect = document.getElementById('linkIconToggle').getBoundingClientRect();
  var height = picker.offsetHeight;
  picker.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - picker.offsetWidth - 8)) + 'px';
  picker.style.top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - height - 8)) + 'px';
}
window.addEventListener('resize', function() { closeLinkIconPicker(); renderLinksModal(currentExternalLinks); });
function chooseLinkIcon(index) {
  linkIconEdited = true;
  document.getElementById('linkIcon').value = linkPresets[index].icon;
  document.getElementById('linkResolveStatus').textContent = '已使用所选图标';
  renderLinkIconPicker(); updateLinkPreview();
  closeLinkIconPicker();
  document.getElementById('linkIconToggle').focus();
}
function closeLinkIconPicker() {
  document.getElementById('linkIconPicker').hidden = true;
  document.getElementById('linkIconToggle').setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', function(e) { if (!e.target.closest('#linkIconPicker, #linkIconToggle')) closeLinkIconPicker(); });
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && !document.getElementById('linkIconPicker').hidden) {
    e.preventDefault(); e.stopImmediatePropagation(); closeLinkIconPicker(); document.getElementById('linkIconToggle').focus();
  }
}, true);
function toggleLinkIconPicker() {
  var picker = document.getElementById('linkIconPicker');
  picker.hidden = !picker.hidden;
  document.getElementById('linkIconToggle').setAttribute('aria-expanded', String(!picker.hidden));
  renderLinkIconPicker();
}
function editExternalLink(id) {
  var link = currentExternalLinks.find(function(item) { return item.id === id; });
  if (!link) return;
  resetLinkDraft(); linkNameEdited = true; linkIconEdited = true;
  document.getElementById('linkId').value = link.id;
  document.getElementById('linkUrl').value = link.url;
  document.getElementById('linkLabel').value = link.label;
  document.getElementById('linkIcon').value = link.icon;
  document.getElementById('saveLinkButton').textContent = '保存';
  document.getElementById('linkResolveStatus').textContent = '正在编辑已有入口';
  updateLinkPreview();
  document.getElementById('linkUrl').focus();
}
function queueLinkResolve() {
  clearTimeout(linkResolveTimer);
  if (linkResolveController) linkResolveController.abort();
  var version = ++linkResolveVersion;
  var raw = document.getElementById('linkUrl').value.trim();
  if (!linkIconEdited) document.getElementById('linkIcon').value = '';
  if (!linkNameEdited) document.getElementById('linkLabel').value = '';
  updateLinkPreview();
  var status = document.getElementById('linkResolveStatus');
  var u;
  try { u = new URL(raw); if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw Error('invalid'); }
  catch (_) { status.textContent = raw ? '请输入完整的 http(s) 链接' : '粘贴链接后自动识别'; return; }
  if (!linkNameEdited) document.getElementById('linkLabel').value = u.hostname;
  updateLinkPreview();
  status.textContent = linkIconEdited ? '保留所选图标' : '正在识别图标…（可直接保存）';
  linkResolveTimer = setTimeout(async function() {
    linkResolveController = new AbortController();
    try {
      var res = await fetch('/api/links/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: raw }), signal: linkResolveController.signal });
      var data = await res.json();
      if (version !== linkResolveVersion) return;
      if (!data.ok) throw Error(data.error);
      if (!linkNameEdited) document.getElementById('linkLabel').value = data.label;
      if (!linkIconEdited) document.getElementById('linkIcon').value = safeLinkIcon(data.icon);
      status.textContent = linkIconEdited ? '保留所选图标' : data.source === 'preset' ? '已识别：' + data.label : data.source === 'website' ? '已获取网站图标' : '未获取到网站图标，使用通用图标，可直接保存';
      renderLinkIconPicker(); updateLinkPreview();
    } catch (err) {
      if (version !== linkResolveVersion || err.name === 'AbortError') return;
      status.textContent = '图标识别暂不可用，可直接保存或手动更换';
    }
  }, 350);
}
