const {test} = require('node:test');
const assert = require('node:assert/strict');
const {boot} = require('./helpers');
test('website classification persists, rejects multiple/unknown choices, and preserves legacy hosting', async t => {
  const srv = await boot(t);
  const headers = {'Content-Type':'application/json',Origin:srv.base};
  const send = (method,url,body) => fetch(srv.base+url,{method,headers,body:JSON.stringify(body)});
  const schema = await (await fetch(srv.base+'/api/apps/schema')).json();
  assert.deepEqual(schema.schema.fields.filter(f=>f.filter).map(f=>f.key),['purpose','hosting','domainType']);
  const body = {name:'分类测试',address:'https://classification.example.com',description:'测试',host:'旧 DNS 链路',purpose:'应用工具',hosting:'Vercel',domainType:'自定义域名'};
  let res=await send('POST','/api/apps',body); assert.equal(res.status,200);
  const created=await res.json(); const id=created.app.id;
  for (const purpose of [['应用工具'],[], '未知用途']) {
    res=await send('PUT','/api/apps/'+id,{purpose});assert.equal(res.status,400);
  }
  res=await send('PUT','/api/apps/'+id,{hosting:'Netlify',purpose:''});assert.equal(res.status,200);
  const updated=(await res.json()).app;
  assert.equal(updated.host,'旧 DNS 链路');assert.equal(updated.hosting,'Netlify');assert.equal(updated.purpose,'');
  const list=await (await fetch(srv.base+'/api/apps')).json();
  assert.equal(list.apps.find(a=>a.id===id).domainType,'自定义域名');
});
