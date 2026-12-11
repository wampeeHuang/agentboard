const test=require('node:test'),assert=require('node:assert/strict'),find=require('../skill-routing-client');
test('失效的空闲连接只重读一次，持续失联明确失败',async()=>{
 let n=0;const disconnected=()=>Object.assign(new Error('fetch failed'),{cause:{code:'UND_ERR_SOCKET'}});
 const r=await find({port:3110},{},async()=>{if(n++===0)throw disconnected();return {ok:true,json:async()=>({ok:true,revision:'fresh'})};});assert.equal(n,2);assert.equal(r.revision,'fresh');
 n=0;await assert.rejects(find({port:3110},{},async()=>{n++;throw disconnected();}));assert.equal(n,2);
});
