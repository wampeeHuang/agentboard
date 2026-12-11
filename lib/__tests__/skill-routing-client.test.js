const test=require('node:test'),assert=require('node:assert/strict');
const find=require('../skill-routing-client');
test('技能路由只代理实时服务，不维护分类枚举；失败明确返回',async()=>{
  let called;
  const result=await find({port:3110},{category:'新分类',query:'设计',limit:5},async url=>{called=url;return {ok:true,json:async()=>({ok:true,revision:'current',skills:[]})};});
  assert.equal(called.searchParams.get('category'),'新分类');assert.equal(result.revision,'current');
  await assert.rejects(find({port:3110},{},async()=>({ok:false,json:async()=>({ok:false,error:'未知分类'})})),/未知分类/);
  await assert.rejects(find(null),/未登记/);
});
