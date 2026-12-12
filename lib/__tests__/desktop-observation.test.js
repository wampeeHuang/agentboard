'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
test('desktop observes deleted folders, missing scripts, lost registrations and refuses foreign stop',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'agentboard-observation-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const write=(id,patch)=>{const dir=path.join(root,'tools',id);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({name:id,description:'【用途】查看测试目录【何时用】需要查阅时',category:'查阅',capability:'查看目录',conflicts:[],...patch}));};
  write('missing-folder',{type:'folder',projectPath:path.join(root,'absent')});
  write('missing-script',{type:'cli',projectPath:root,startCommand:'node missing-file.js',stopCommand:'echo stop'});
  write('registered',{type:'api',url:'https://example.com'});
  const modulePath=path.resolve(__dirname,'../tool-registry.js');
  function run(code){return JSON.parse(execFileSync(process.execPath,['-e',`const r=require(${JSON.stringify(modulePath)});${code}`],{env:{...process.env,AGENTBOARD_HOME:root,AGENTBOARD_DESKTOP_TOKEN:'isolated-test'},encoding:'utf8',windowsHide:true,timeout:20000}));}
  const first=run('console.log(JSON.stringify(r.scanTools()))');
  assert.equal(first.find(t=>t.id==='missing-folder').state,'stale_path');
  assert.match(first.find(t=>t.id==='missing-script').stateDetail,/启动脚本不存在/);
  fs.renameSync(path.join(root,'tools','registered'),path.join(root,'saved-registration'));
  const second=run('console.log(JSON.stringify(r.scanTools()))');
  assert.equal(second.find(t=>t.id==='registered').state,'broken');
  assert.equal(run('console.log(JSON.stringify(r.stopTool("missing-script")))').ok,false);
});
