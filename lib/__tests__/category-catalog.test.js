const {test}=require('node:test');
const assert=require('node:assert/strict');
const {boot}=require('./helpers');

test('分类生命周期经真实 REST、MCP、登记表单和历史归属一致解析',async t=>{
  const {base}=await boot(t);
  async function send(url,body,status=200){
    const r=await fetch(base+url,body?{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify(body)}:{});
    const data=await r.json();
    assert.equal(r.status,status,JSON.stringify(data).slice(0,160));
    return data;
  }
  const rpc=async(method,params={})=>(await send('/mcp',{jsonrpc:'2.0',id:1,method,params})).result;
  const call=async(name,args)=>{
    const result=await rpc('tools/call',{name:'agentboard_'+name,arguments:args});
    assert.ok(!result.isError,result.content[0].text);
    return result.content[0].text;
  };
  const get=async key=>(await send('/api/categories/'+key)).catalog;
  const post=async (key,body,status=200)=>(await send('/api/categories/'+key,{revision:(await get(key)).revision,...body},status)).catalog;
  await post('state',{action:'rename',id:'running',name:'伪状态'},400);
  await post('acc',{action:'create',name:'伪接入'},400);
  await post('acc',{action:'rename',id:'web',name:'网页浏览'});
  const order=(await get('acc')).items.map(c=>c.id).reverse();
  assert.deepEqual((await post('acc',{action:'reorder',ids:order})).items.map(c=>c.id),order);
  assert.equal((await send('/api/tools')).tools.find(t=>t.id==='webapp').accessName,'网页浏览');
  const ai=JSON.parse(await call('list_tools',{id:'webapp'}))[0];
  assert.equal(ai.accessName,'网页浏览');
  assert.equal(ai.accessId,'web');
  await post('tipType',{action:'create',name:'无模板'},400);
  await post('tipType',{action:'delete',id:'method',targetId:'fact',expectedCount:0},400);
  const typ=(await post('tipType',{action:'create',name:'新类型',template:'capability'})).items.at(-1);
  const author=(await post('author',{action:'create',name:'新作者'})).items.at(-2);
  const props=(await rpc('tools/list')).tools.find(t=>t.name==='agentboard_create_tip').inputSchema.properties;
  assert.ok(props.type.enum.includes(typ.id) && props.author.enum.includes(author.id));
  await call('create_tip',{type:typ.id,title:'自定义日志',desc:'保留正文',author:author.id,file:'custom.md'});
  await post('tipType',{action:'delete',id:typ.id,targetId:'fact',expectedCount:1},400);
  await post('tipType',{action:'delete',id:typ.id,targetId:'capability',expectedCount:1});
  await post('author',{action:'delete',id:author.id,targetId:'其他',expectedCount:1});
  const kept=(await send('/api/tips')).tips.find(t=>t.file==='custom.md');
  assert.equal(kept.type,'capability');
  assert.equal(kept.author,'其他');
  const update=await fetch(base+'/api/tips/custom.md',{method:'PUT',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({type:'capability',title:'只改标题',desc:'保留正文'})});
  assert.equal(update.status,200);
  const skillFilter=(await rpc('tools/list')).tools.find(t=>t.name==='agentboard_find_skills').inputSchema.properties.category;
  assert.equal(skillFilter.enum,undefined);
  for(const [key,tool,field] of [['category','create_tool','category'],['purpose','create_app','purpose'],['hosting','create_app','hosting'],['domainType','create_app','domainType'],['domain','create_tip','domain'],['principle','create_principle','type']]){
    const url='/api/categories/'+key;
    let state=(await send(url)).catalog;
    const change=async params=>{state=(await send(url,{revision:state.revision,...params})).catalog;};
    const old=state.revision;
    await change({action:'create',name:'验证'});
    await send(url,{revision:old,action:'create',name:'过期'},409);
    const item=state.items.at(-2);
    await change({action:'reorder',ids:[item.id,...state.items.filter(c=>c.id!==item.id).map(c=>c.id)]});
    assert.equal(state.items[0].id,item.id);
    await change({action:'rename',id:item.id,name:'新名称'});
    const value=state.items[0].value;
    const live=JSON.parse(await call('list_tools',{catalog:true})).find(c=>c.key===key);
    assert.equal(live.revision,state.revision);
    assert.equal(live.items[0].name,'新名称');
    const prop=(await rpc('tools/list')).tools.find(x=>x.name==='agentboard_'+tool).inputSchema.properties[field];
    assert.ok(prop.enum.includes(value),key);
    if(key==='category'){
      assert.equal((await send('/api/tools/schema')).schema.categoryValues[0],'新名称');
      await call('update_tool',{id:'webapp',category:value,categoryAck:true});
      assert.equal(JSON.parse(await call('get_tool',{id:'webapp'})).categoryAck,true);
    } else if(key==='domain'){
      await call(tool,{type:'fact',title:'测试',desc:'测试',domain:value,file:'dynamic-tip.md'});
      assert.ok((await send('/api/tips')).tips.some(x=>x.domain===value));
    } else if(key==='principle'){
      await call(tool,{type:value,title:'测试',what:'内容',how:'步骤',file:'dynamic-rule.md'});
      assert.equal((await send('/api/principles/schema')).schema.typeValues[0].label,'新名称');
    } else {
      await call('create_app',{name:key,description:'分类验收',address:'https://'+key+'.example.com',[key]:value});
      assert.ok((await send('/api/apps/schema')).schema.fields.find(f=>f.key===key).options.includes(value));
    }
    state=(await send(url)).catalog;
    assert.equal(state.items[0].count,1,key);
    const target=state.items.at(-1);
    const remove={action:'delete',id:item.id,targetId:target.id};
    await send(url,{...remove,revision:state.revision,expectedCount:0},409);
    await change({...remove,expectedCount:1});
    assert.equal(state.items.some(c=>c.id===item.id),false);
    if(key==='category')assert.equal(JSON.parse(await call('list_tools',{category:'验证'})).find(t=>t.id==='webapp').category,'其他');
    if(key==='domain')assert.ok((await send('/api/tips')).tips.some(t=>t.file==='dynamic-tip.md'&&t.domain===target.value));
    if(key==='principle')assert.ok((await send('/api/principles')).principles.some(p=>p.title==='测试'&&p.type===target.value));
    if(['purpose','hosting','domainType'].includes(key))assert.equal((await send('/api/apps')).apps.find(a=>a.name===key)[key],'其他');
    await send(url,{...remove,id:target.id,revision:state.revision},400);
  }
});

test('预览和扫描共享接入规则，显式 API 不受历史端口影响',()=>{
  const {accessId,stateId}=require('../../web/shared/tool-dimensions');
  for(const [tool,id] of [[{type:'group'},'web'],[{type:'service',port:80,apiBase:'x'},'web'],
    [{type:'api',apiBase:'x',ports:[80]},'api'],[{type:'service',startCommand:'node'},'cli'],
    [{type:'folder'},'folder'],[{type:'cli'},'cli']])assert.equal(accessId(tool),id);
  assert.equal(stateId({state:'unknown'}),'attention');
  assert.equal(stateId({type:'cli',running:null}),'remote');
  assert.equal(stateId({type:'cli',state:'disabled'}),'disabled');
  assert.equal(stateId({type:'cli',startCommand:'node'}),'stopped');
});
