// shared/action-island.js — 全站唯一「工具条」组件：深色工具岛
// 标准：一页一条工具条。岛内分「搜索」「新增」两段，视觉与交互只有这一套。
//   · 搜索段：按钮 → 展开输入面板（点击外/Esc 收起；输入有值时按钮亮黄点）
//   · 新增段：按钮 → 直连动作（无面板）或展开菜单（面板里带说明）
//   · 右侧视图切换由 .view-switch 独立负责（不属于本组件）
// 页面只负责「筛什么、开哪个表单」。展开/收起/焦点/黄点全在这里，任一处都不再复制。
// 事件全部委托到 document：工具条被 innerHTML 重建后无需重新初始化。

(function (global) {
  'use strict';

  var openState = null; // { island, btn, panel }

  function panelOf(btn) {
    var id = btn && btn.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
  }

  function close(restoreFocus) {
    var s = openState;
    if (!s) return;
    openState = null;
    if(s.panel?.hasAttribute('popover')){
      if(s.panel.matches(':popover-open'))s.panel.hidePopover();
      s.panel.removeAttribute('popover');
      s.panel.style.removeProperty('--island-x');
      s.panel.style.removeProperty('--island-y');
    }
    if (s.panel) s.panel.hidden = true;
    s.btn.setAttribute('aria-expanded', 'false');
    if (s.island) s.island.removeAttribute('data-open');
    if (restoreFocus) s.btn.focus();
  }

  function positionPanel(){
    if(!openState?.panel.hasAttribute('popover'))return;
    const {island,panel}=openState, r=island.getBoundingClientRect();
    panel.style.setProperty('--island-x',Math.max(8,Math.min(r.left,innerWidth-panel.offsetWidth-8))+'px');
    panel.style.setProperty('--island-y',Math.max(8,Math.min(r.bottom+8,innerHeight-panel.offsetHeight-8))+'px');
  }
  global.addEventListener('resize',positionPanel);
  global.addEventListener('scroll',positionPanel,true);

  function open(btn) {
    var panel = panelOf(btn);
    if (!panel) return;
    if (openState && openState.btn === btn) { close(true); return; }
    close();
    var island = btn.closest('[data-island]');
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    if (island) island.setAttribute('data-open', btn.getAttribute('data-island-toggle') || 'true');
    openState = { island: island, btn: btn, panel: panel };
    if(island && panel.showPopover && getComputedStyle(island).overflowX!=='visible'){
      panel.setAttribute('popover','manual');
      panel.showPopover();
      positionPanel();
    }
    var input = panel.querySelector('input');
    var first = panel.querySelector('button');
    if (input) {
      input.focus();
      if (input.value) input.setSelectionRange(input.value.length, input.value.length);
    } else if (first) {
      first.focus();
    }
  }

  // 搜索框有值时给搜索按钮亮黄点：这是「当前处于筛选中」的唯一提示，不占文字空间
  function sync(input) {
    if (!input || !input.closest) return;
    var island = input.closest('[data-island]');
    if (!island) return;
    var btn = island.querySelector('[data-island-toggle="search"]');
    if (!btn) return;
    var active = !!String(input.value || '').trim();
    var dot = btn.querySelector('.island-dot');
    if (dot) dot.hidden = !active;
    var label = btn.getAttribute('data-label') || '搜索';
    btn.setAttribute('aria-label', active ? label + '（筛选中）' : label);
    island.setAttribute('data-filtering', active ? 'true' : 'false');
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-island-toggle]');
    if (btn) { e.preventDefault(); open(btn); return; }
    // 菜单项点完即收起；具体动作由各页 onclick 负责
    if (e.target.closest && e.target.closest('.island-menu button')) { close(); return; }
    // 岛内的直连动作（视图切换等）：先收面板，再让 onclick 干活
    if (e.target.closest && e.target.closest('.action-island button[data-view-switch]')) { close(); return; }
    if (openState && !(e.target.closest && e.target.closest('[data-island]'))) close();
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.closest && e.target.closest('.island-panel')) sync(e.target);
  });

  document.addEventListener('focusin', function (e) {
    if (openState && !(e.target.closest && e.target.closest('[data-island]'))) close();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openState) { e.preventDefault(); close(true); }
  });

  // 页面可随时收起（例如提交表单、切换页面后）
  global.addEventListener('hashchange', function () { close(); });

  global.ActionIsland = {
    close: close,
    sync: sync,
    // 兼容显式初始化（组件靠事件委托工作，调用与否都不影响）
    init: function () {}
  };
})(window);
