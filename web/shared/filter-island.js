// Adapt existing filter groups without duplicating their data or predicates.
(function () {
  var selected = {};
  window.FilterIsland = {
    mount: function (pageId, containerId, clear, active) {
      var page = document.getElementById(pageId);
      var container = document.getElementById(containerId);
      var island = page && page.querySelector('.action-island');
      if (!container || !island) return;
      var groups = Array.from(container.children).filter(function (el) { return el.classList.contains('dim-block'); });
      if (!groups.length) return;
      if (!container.dataset.filterFocusBound) {
        container.dataset.filterFocusBound = 'true';
        container.addEventListener('click', function (event) {
          var option = event.target.closest('.dim-opt'); if (!option) return;
          var text = option.textContent;
          requestAnimationFrame(function () {
            var match = Array.from(container.querySelectorAll('.filter-group:not([hidden]) .dim-opt')).find(function (el) { return el.textContent === text; });
            if (match) match.focus({ preventScroll: true });
          });
        });
      }
      island.classList.add('filter-island');
      container.classList.add('filter-options');
      var tabs = island.querySelector('.dim-tabs');
      if (!tabs) {
        tabs = document.createElement('div'); tabs.className = 'dim-tabs';
        tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', '筛选维度');
        island.prepend(tabs);
        var divider = document.createElement('span'); divider.className = 'island-divider filter-divider';
        tabs.after(divider);
      }
      tabs.replaceChildren();
      var index = Math.min(selected[pageId] || 0, groups.length - 1);
      function select(i) {
        selected[pageId] = i;
        groups.forEach(function (g, n) { g.hidden = n !== i; });
        Array.from(tabs.children).forEach(function (b, n) { b.setAttribute('aria-pressed', String(n === i)); });
      }
      groups.forEach(function (group, i) {
        group.className = 'filter-group';
        var title = group.querySelector('.dim-block-title');
        var label = title ? title.cloneNode(true) : null;
        if (label) label.querySelectorAll('.dim-arr').forEach(function (a) { a.remove(); });
        var button = document.createElement('button'); button.type = 'button'; button.className = 'island-button dim-tab';
        button.textContent = label ? label.textContent.trim() : '分类';
        group.id = containerId + '-group-' + i;
        button.setAttribute('aria-controls', group.id);
        button.onclick = function () { if (window.ActionIsland) window.ActionIsland.close(); select(i); };
        tabs.appendChild(button);
        group.querySelectorAll('span.dim-opt').forEach(function (old) {
          var opt = document.createElement('button');
          Array.from(old.attributes).forEach(function (a) { opt.setAttribute(a.name, a.value); });
          opt.type = 'button'; opt.innerHTML = old.innerHTML;
          opt.setAttribute('aria-pressed', String(old.classList.contains('active')));
          old.replaceWith(opt);
        });
      });
      groups.forEach(g => window.fitCategoryRow(g.querySelector(".dim-block-opts")));
      select(index);
      const section=pageId.replace('page-','');
      window.mountCategories?.(section);
      groups.forEach((group,i)=>{
        const label=tabs.children[i].textContent.trim();
        const key=window.categoryKeyForTab?.(section,label);
        if(!key)return;
        group.querySelectorAll('.dim-opt').forEach((b,n)=>{
          const name=b.firstChild?.textContent.trim();
          if(!n||name==='其他'||name==='未填写')return;
          b.draggable=true;b.dataset.categoryKey=key;
          b.dataset.categoryValue=b.dataset.tipd||b.dataset.tipa||b.dataset.tipf||b.dataset.principle||name;
        });
      });
      var reset = island.querySelector('.filter-reset'); if (reset) reset.remove();
      if (active && clear) {
        reset = document.createElement('button'); reset.type = 'button'; reset.className = 'island-button filter-reset';
        reset.innerHTML = window.vviIcon('refresh'); reset.setAttribute('aria-label', '清除所有筛选与搜索');
        reset.setAttribute('data-tip', '清除所有筛选与搜索');
        reset.onclick = function () { clear(); island.querySelectorAll('.dim-tab')[selected[pageId] || 0].focus(); };
        island.appendChild(reset);
      }
    }
  };
})();
