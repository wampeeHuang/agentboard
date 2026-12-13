'use strict';
window.createCategoryEditor = function({request,refreshViews,tip='title',unit='条记录'}) {

  let key, dirty=false;
  let state, dialog, rows, add, template, error, active=null, draft='', busy=false, opening=false;
  const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  function icon(name,label,click,cls='') {
    const b=node('button','cd-icon '+cls);b.type='button';b.setAttribute(tip,label);b.setAttribute('aria-label',label);b.innerHTML=vviIcon(name);b.onclick=click;return b;
  }
  function shell(title) {
    const d=node('dialog','category-dialog');d.setAttribute('aria-label',title);const h=node('div','cd-head');const heading=node('h2','',title);h.append(heading);
    const close=node('button','cd-icon cd-close');close.type='button';close.setAttribute(tip,'关闭');close.setAttribute('aria-label','关闭'+title);
    close.innerHTML=vviIcon('close');close.onclick=()=>{if(!busy)d.close();};h.append(close);d.append(h);document.body.append(d);
    d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    return d;
  }
  function settled() {
    if(active && dirty){rowError('请先保存或取消这一行的修改。');return false;}return true;
  }
  function rowError(message) {const e=rows.querySelector('.cd-row-edit .cd-error');if(e)e.textContent=message;rows.querySelector('input')?.focus();}
  async function mutate(body,onSuccess) {
    if(busy)return;busy=true;
    const buttons=[...document.querySelectorAll('.category-dialog button,.category-dialog input,.category-dialog select')];const disabled=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);
    const previous=state;
    let committed=false;
    try {state=await request(key,{...body,revision:state.revision});committed=true;active=null;draft='';onSuccess?.();renderRows();await refreshViews(previous,state,key);}
    catch(e){if(!committed && active)rowError(e.message);else {const top=[...document.querySelectorAll('.category-dialog[open]')].at(-1);const feedback=top?.querySelector('[data-feedback]')||error;feedback.textContent=e.message;}}
    finally{busy=false;buttons.forEach((b,i)=>{if(b.isConnected)b.disabled=disabled[i];});renderDisabled();}
  }
  function renderDisabled(){if(add)add.querySelector('button').disabled=!add.querySelector('input').value.trim();}
  function alignNote(){
    const note=dialog.querySelector('.cd-note');
    const tab=dialog.querySelector('.cd-tabs [aria-pressed=true]');
    if(!note || !tab)return;
    const box=note.parentElement.getBoundingClientRect(), button=tab.getBoundingClientRect();
    note.style.maxWidth='100%';
    const width=note.getBoundingClientRect().width;
    const left=button.left-box.left;
    const end=button.right-box.left;
    // If neither edge fits on one line, wrap towards the roomier side.
    let x=left;
    if(left+width>box.width && end>=box.width-left){
      x=Math.max(0,end-width);
      note.style.maxWidth=end+'px';
    }else if(left+width>box.width){
      note.style.maxWidth=(box.width-left)+'px';
    }
    note.style.marginLeft=x+'px';
  }
  function renderRows() {
    rows.replaceChildren();
    add.hidden=['readonly','rename'].includes(state.policy);
    if(key==='tipType'){
      template.replaceChildren(new Option('选择填写模板',''),...state.categories.filter(c=>c.builtin).map(c=>new Option(c.name,c.id)));
    }
    template.hidden=key!=='tipType';
    if(state.policy==='readonly')rows.append(node('p','cd-note',state.note || '由工具运行情况自动判定'));
    if(state.policy==='rename')rows.append(node('p','cd-note','由接入方式自动判定，可改名和排序'));
    alignNote();
    state.categories.forEach(c=>{
      const edit=active===c.id,row=node('div','cd-row'+(edit?' cd-row-edit':'')),actions=node('div','cd-actions'),err=node('div','cd-error');err.setAttribute('role','alert');
      if(edit){
        const input=node('input');input.value=draft;input.maxLength=30;input.setAttribute('aria-label','编辑分类名称');
        const save=icon('confirm','保存名称',()=>{if(!draft.trim()){err.textContent='请填写分类名称。';input.focus();return;}mutate({action:'rename',id:c.id,name:draft.trim(),desc:desc?.value,keywords:keywords?.value},()=>queueMicrotask(()=>rows.querySelector('[data-edit="'+c.id+'"]')?.focus()));});save.disabled=draft===c.name;
        let desc,keywords;
        const changed=()=>{draft=input.value;err.textContent='';
          dirty=draft!==c.name || (desc && (desc.value!==(c.desc||'') || keywords.value!==(c.scent||[]).join('，')));
          save.disabled=!dirty;
        };
        input.oninput=changed;
        if(key==='category'){
          const more=node('div','cd-meta');
          function field(label,value,max){
            const group=node('label','',label),el=node('input');
            el.maxLength=max;el.value=value;el.oninput=changed;group.append(el);more.append(group);return el;
          }
          desc=field('分类说明',c.desc||'',200);
          keywords=field('识别关键词（逗号分隔）',(c.scent||[]).join('，'),2040);
          row.append(more);
        }
        const cancel=()=>{active=null;draft='';renderRows();rows.querySelector('[data-edit="'+c.id+'"]')?.focus();};
        input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter'){e.preventDefault();save.click();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}};
        actions.append(save,icon('undo','撤销修改',cancel));row.prepend(input);
      }else{
        row.append(node('span','cd-label',c.name));
        if(state.policy==='readonly') actions.append(node('small','',c.desc));
        else if(c.protected)actions.append(node('small','','系统保留'));
        else{const editButton=icon('edit','编辑'+c.name,()=>{if(busy||!settled())return;active=c.id;dirty=false;draft=c.name;renderRows();const input=rows.querySelector('input');input.focus();input.select();});editButton.dataset.edit=c.id;actions.append(editButton);if(!c.builtin && state.policy!=='rename')actions.append(icon('delete','删除'+c.name,()=>previewDelete(c),'cd-delete'));}
      }
      row.append(actions,err);rows.append(row);
    });
  }
  function previewDelete(c) {
    if(busy||!settled())return;
    const d=shell('删除“'+c.name+'”？'),body=node('div','cd-body');
    body.append(node('p','',c.count?'该分类下的 '+c.count+' '+unit+'将迁入所选分类。':'该分类当前为空。'),node('p','','只删除分类，保留全部内容。'));
    const label=node('label','','迁入分类'),select=node('select','cd-target');select.setAttribute('aria-label','迁入分类');
    state.categories.filter(x=>x.id!==c.id && (key!=='tipType'||x.template===c.template)).forEach(x=>{const o=node('option','',x.name);o.value=x.id;select.append(o);});select.value=key==='tipType'?c.template:state.categories.find(x=>x.protected).id;label.append(select);body.append(label);
    const actions=node('div','cd-footer'),cancel=node('button','','取消'),confirm=node('button','cd-danger','删除分类');cancel.onclick=()=>d.close();confirm.onclick=()=>mutate({action:'delete',id:c.id,targetId:select.value,expectedCount:c.count},()=>d.close());actions.append(cancel,confirm);body.append(actions);const feedback=node('p','cd-error');feedback.setAttribute('role','alert');feedback.dataset.feedback='';body.append(feedback);d.append(body);d.addEventListener('close',()=>d.remove());d.showModal();
  }
  async function open(initial,dimensions=[],onSelect){
    if(dialog?.open||opening)return;
    opening=true; key=initial; dirty=false;
    dialog=shell(({skills:'技能分类与状态',skillState:'技能分类与状态',principle:'原则类型'})[key] || '分类');
    const body=node('div','cd-body');
    dialog.append(body);
    body.textContent='正在读取分类…';
    dialog.showModal();
    const owner=dialog;
    owner.addEventListener('close',()=>{owner.remove();if(dialog===owner)active=null;});
    try{state=await request(key);}catch(e){body.textContent=e.message;return;}finally{opening=false;}
    if(!owner.open)return;
    body.replaceChildren();rows=node('div');body.append(rows);active=null;draft='';
    template=node('select','cd-target');template.setAttribute('aria-label','日志模板');body.append(template);
    add=node('form','cd-row cd-add');const input=node('input');input.placeholder='输入新分类名称';input.maxLength=30;input.setAttribute('aria-label','新增分类名称');
    const actions=node('div','cd-actions'),create=icon('add','新增分类',()=>add.requestSubmit());create.disabled=true;
    actions.append(create);error=node('div','cd-error');error.setAttribute('role','alert');add.append(input,actions);error.setAttribute('role','alert');body.append(add,error);
    if(dimensions.length>1){
      const tabs=node('div','cd-tabs');
      for(const dim of dimensions){
        const tab=node('button','',dim.label);tab.type='button';
        tab.setAttribute('aria-pressed',String(dim.key===key));
        tab.onclick=async()=>{
          if(busy||dim.key===key||!settled())return;
          if(input.value.trim()){error.textContent='请先新增或清空输入内容。';input.focus();return;}
          busy=true;body.inert=true;
          try{
            const next=await request(dim.key);
            key=dim.key;state=next;active=null;error.textContent='';
            for(const t of tabs.children)t.setAttribute('aria-pressed',String(t===tab));
            renderRows();body.scrollTop=0;onSelect?.(dim);
          }catch(e){error.textContent=e.message;}finally{busy=false;body.inert=false;tab.focus();}
        };
        tabs.append(tab);
      }
      owner.insertBefore(tabs,body);
      const resize=new ResizeObserver(alignNote);
      resize.observe(rows);
      for(const tab of tabs.children) resize.observe(tab);
      owner.addEventListener('close',()=>resize.disconnect(),{once:true});
    }
    input.oninput=()=>{error.textContent='';renderDisabled();};
    add.onsubmit=e=>{e.preventDefault();if(!settled()||!input.value.trim())return;if(key==='tipType'&&!template.value){error.textContent='请选择填写模板';return;}mutate({action:'create',name:input.value.trim(),template:template.value},()=>{input.value='';input.focus();});};

    renderRows();
  }
  return {open, isOpen:()=>!!dialog?.open, conflict:()=>{if(error)error.textContent='分类已更新，请重新打开，当前草稿尚未保存。';}};
};

// The rendered controls remain the only source for selection and filtering.
window.fitCategoryRow = (function () {
  const layouts = new WeakMap();
  const observer = new ResizeObserver(entries => {
    for (const {target} of entries) {
      if (!target.isConnected) observer.unobserve(target);
      else layouts.get(target)?.();
    }
  });
  document.fonts.addEventListener('loadingdone', () => {
    document.querySelectorAll('.category-fit').forEach(row => layouts.get(row)?.());
  });

  document.addEventListener('scroll',event=>{
    const open = document.querySelector('.category-overflow:popover-open');
    if (open && !open.contains(event.target)) open.hidePopover();
  },true);

  return function fit(row) {
    if (!row) return;
    const options = Array.from(row.children).filter(b => b.matches('.dim-opt,.subfilter-option'));
    if (!options.length) return;
    row.classList.add('category-fit');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'category-more';
    more.textContent = '更多';
    more.setAttribute('aria-expanded','false');
    const menu = document.createElement('div');
    menu.className = 'category-overflow';
    menu.popover = 'auto';
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label','更多分类');
    row.append(more,menu);

    function layout() {
      if (!row.clientWidth) return;
      if (menu.matches(':popover-open')) menu.hidePopover();
      more.hidden = false;
      for (const b of options) b.classList.remove('category-away','category-short');
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const sizes = options.map(b => b.getBoundingClientRect().width + gap);
      const width = row.clientWidth;
      if (sizes.reduce((a,b)=>a+b,0) <= width+gap) {
        more.hidden = true;
        return;
      }
      const selected = options.findIndex(b => b.matches('.active,[aria-pressed=true]'));
      let available = width - more.offsetWidth;
      if (selected >= 0) {
        if (sizes[selected] > available) options[selected].classList.add('category-short');
        available -= sizes[selected];
      }
      let full = false;
      options.forEach((b,i) => {
        if (i === selected) return;
        if (full || sizes[i] > available) {
          b.classList.add('category-away');
          full = true;
        } else available -= sizes[i];
      });
      row.scrollLeft = 0;
    }

    more.popoverTargetElement = menu;
    menu.addEventListener('beforetoggle',event => {
      if (event.newState !== 'open') return;
      menu.replaceChildren();
      for (const b of options) {
        if (!b.matches('.category-away,.category-short')) continue;
        const entry = document.createElement('button');
        entry.type = 'button';
        const count = b.querySelector('.d-n');
        entry.textContent = count ? b.firstChild.textContent.trim() : b.textContent.trim();
        if (count) entry.append(count.cloneNode(true));
        entry.setAttribute('aria-pressed',String(b.matches('.category-short')));
        entry.onclick = () => {
          menu.hidePopover();
          b.click();
          requestAnimationFrame(() => {
            if (document.activeElement !== document.body) return;
            const current = Array.from(document.querySelectorAll('.category-fit > :is(.active,[aria-pressed=true])')).find(el => el.offsetWidth);
            current?.focus({preventScroll:true});
          });
        };
        menu.append(entry);
      }
      const r = more.getBoundingClientRect();
      const above = r.top > innerHeight - r.bottom && innerHeight - r.bottom < 260;
      menu.style.maxHeight = Math.max(48,(above ? r.top : innerHeight-r.bottom)-14)+'px';
      menu.style.right = Math.max(8,innerWidth-r.right)+'px';
      menu.style.top = above ? 'auto' : r.bottom+6+'px';
      menu.style.bottom = above ? innerHeight-r.top+6+'px' : 'auto';
    });
    menu.addEventListener('toggle',()=>{
      const open = menu.matches(':popover-open');
      more.setAttribute('aria-expanded',String(open));
      if (open) menu.firstElementChild?.focus({preventScroll:true});
    });
    menu.addEventListener('keydown',e=>{
      if (e.key==='Escape') { menu.hidePopover(); more.focus(); }
      if (e.key==='ArrowDown' || e.key==='ArrowUp') {
        e.preventDefault();
        const next = e.key==='ArrowDown' ? e.target.nextElementSibling || menu.firstElementChild : e.target.previousElementSibling || menu.lastElementChild;
        next.focus();
      }
    });
    layouts.set(row,layout);
    layout();
    observer.observe(row);
  };
})();
