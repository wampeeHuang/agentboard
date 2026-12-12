'use strict';
// Read only this registration. A full runtime scan probes every tool on each page.
module.exports = async function findSkills(tool,args={},fetcher=fetch) {
  if(!tool?.port)throw new Error('技能库未登记端口，请检查 capability-map 工具');
  const url=new URL('/api/skill-routing','http://127.0.0.1:'+tool.port);
  for(const key of ['category','query','limit','offset','intent','host','id','includePlugins'])if(args[key]!=null)url.searchParams.set(key,String(args[key]));
  let response;
  for(let attempt=0;attempt<2;attempt++) {
    try {response=await fetcher(url,{signal:AbortSignal.timeout(15000),headers:{'Cache-Control':'no-cache','Connection':'close'}});break;}
    catch(e) {
      // A local service can close an idle pooled socket between tool calls.
      // Retry this read once, never return an old catalog or retry a write.
      if(attempt || !['UND_ERR_SOCKET','ECONNRESET'].includes(e.cause?.code))throw e;
    }
  }
  const result=await response.json();
  if(!response.ok||!result.ok)throw new Error(result.error||'技能路由读取失败');
  return result;
};

module.exports.registration = function(registry) {
  const file=registry.findManifest('capability-map');
  const tool=JSON.parse(require('node:fs').readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  if ((tool.id && tool.id!=='capability-map') || !Number.isInteger(+tool.port) || +tool.port<1 || +tool.port>65535) {
    throw Error('请检查技能库登记及端口');
  }
  return {port:+tool.port};
};
