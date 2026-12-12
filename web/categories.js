// Each page owns one trigger, regardless of the number of editable dimensions.
(function () {
  const pages = {
    tools: [{key:'category',label:'功能'},{key:'acc',label:'使用方式'},{key:'state',label:'状态'}],
    get apps(){return APP_DIMS;},
    tips: [{key:'tipType',label:'类型'},{key:'domain',label:'领域'},{key:'author',label:'作者'}],
    principles: [{key:'principle',label:'类型'}]
  };
  async function request(key, body) {
    const optionsOnly=!body && (key==='acc'||key==='state');
    const response = await fetch('/api/categories/'+key+(optionsOnly?'?options=1':''),{cache:'no-store',...(body?{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    }:{})});
    if(!response.headers.get('content-type')?.includes('application/json')) throw Error('无法读取分类，请刷新后重试');
    const data=await response.json();
    if(!response.ok || !data.ok) throw Error(data.error||'分类更新失败');
    return {...data.catalog,categories:data.catalog.items};
  }
  async function refreshViews(previous,next,key) {
    if(!next) next=await request(key);
    function mapped(old) {
      const id=previous?.items.find(c=>c.value===old)?.id;
      return next?.items.find(c=>c.id===id||c.aliases.includes(id || old))?.value || old;
    }
    const select=document.getElementById(({category:'f-category',principle:'pp-type'})[key] || 'app-f-'+key);
    if(select){
      const value=mapped(select.value);
      const blank=Array.from(select.options).filter(o=>!o.value);
      select.replaceChildren(...blank,...next.items.map(c=>new Option(c.name,c.value)));
      select.value=value;
    }
    if(key==='acc'){
      const selected=accessRows.find(c=>c.name===accFilter);
      if(selected) accFilter=next.items.find(c=>c.id===selected.id)?.name || 'all';
      tfFields=null;await ensureToolSchema();
      if(document.getElementById('editModal').style.display==='flex')tfRender();
      await fetchTools();
    } else if(key==='category'){
      domainFilter=mapped(domainFilter);
      tfFields=null;tfFieldsRendered=false;
      await ensureToolSchema();
      await fetchTools();
    } else if(['domain','author','tipType'].includes(key)){
      await TipsPanel.load();
    } else if(key==='principle'){
      princF=mapped(princF);
      princFields=null;princFieldsRendered=false;princData=null;
      await renderPrinciples();
    } else {
      appFilters[key]=mapped(appFilters[key]);
      appFields=null;appToolOptionsLoaded=false;
      await renderApps();
    }
  }
  window.categoryKeyForTab=(page,label)=>pages[page]?.find(d=>d.label===label)?.key;
  const channel=window.BroadcastChannel && new BroadcastChannel('agentboard-categories');
  const editor=createCategoryEditor({request,tip:'data-tip',refreshViews:async (old,next,key)=>{
    channel?.postMessage(key);
    await refreshViews(old,next,key);
  }});
  if(channel)channel.onmessage=({data:key})=>{
    if(editor.isOpen()) editor.conflict();
    refreshViews(null,null,key).catch(e=>toast(e.message));
  };
  window.mountCategories=function(page){
    const dimensions=pages[page];
    if(!dimensions)return;
    const root=document.getElementById('page-'+page);
    const tabs=root.querySelector('.dim-tabs');
    if(!tabs || root.querySelector('.category-manage'))return;
    const button=document.createElement('button');
    button.type='button';button.className='island-button is-icon category-manage';
    button.setAttribute('aria-label','管理分类');button.dataset.tip='管理分类';
    button.innerHTML=vviIcon('edit');
    button.onclick=async()=>{
      if(page==='apps')await ensureAppSchema();
      const dimensions=pages[page];
      window.ActionIsland?.close();
      const label=tabs.querySelector('[aria-pressed=true]')?.textContent.trim();
      const selected=dimensions.find(d=>d.label===label);
      if(!selected)return toast('请先选择要管理的维度');
      editor.open(selected.key,dimensions,dim=>{
        const tab=[...tabs.children].find(b=>b.textContent.trim()===dim.label);
        if(tab?.getAttribute('aria-pressed')!=='true')tab?.click();
      });
    };
    tabs.after(button);
  };
  Object.keys(pages).forEach(window.mountCategories);
  let source;
  const selector='[data-category-key][draggable=true]';
  async function reorder(button,from,to,step){
    try {
      const key=button.dataset.categoryKey;
      const old=await request(key);
      const list=old.items.slice();
      const i=list.findIndex(c=>c.value===from);
      const j=step?i+step:list.findIndex(c=>c.value===to);
      if(i<0||j<0||i===j||j>=list.length||list[j].protected||list[i].protected)return;
      list.splice(j,0,list.splice(i,1)[0]);
      const next=await request(key,{action:'reorder',revision:old.revision,ids:list.map(c=>c.id)});
      channel?.postMessage(key);
      await refreshViews(old,next,key);
      Array.from(document.querySelectorAll(selector)).find(b=>b.dataset.categoryKey===key&&b.dataset.categoryValue===from)?.focus();
    }catch(e){toast(e.message);}
  }
  document.addEventListener('dragstart',e=>{
    source=e.target.closest(selector)?.dataset;
    if(source)e.dataTransfer.setData('text/plain',source.categoryValue);
  });
  document.addEventListener('dragend',()=>{source=null;});
  for(const event of ['dragover','drop'])document.addEventListener(event,e=>{
    const b=e.target.closest(selector);
    if(!source||!b||b.dataset.categoryKey!==source.categoryKey)return;
    e.preventDefault();
    if(event==='drop'){reorder(b,source.categoryValue,b.dataset.categoryValue);source=null;}
  });
  document.addEventListener('keydown',e=>{
    const b=e.target.closest(selector);
    if(!b||!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();reorder(b,b.dataset.categoryValue,null,e.key==='ArrowLeft'?-1:1);
  });
})();
