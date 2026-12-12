'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const library=require('../desktop-library'),presence=require('../library-presence');
test('loss and replacement block requests immediately without recreating data; original restore resumes',t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'ab-presence-')),root=path.join(base,'library');
 const old={id:process.env.AGENTBOARD_LIBRARY_ID,home:process.env.AGENTBOARD_HOME};
 t.after(()=>{for(const [k,v] of Object.entries({AGENTBOARD_LIBRARY_ID:old.id,AGENTBOARD_HOME:old.home})){if(v===undefined)delete process.env[k];else process.env[k]=v;}fs.rmSync(base,{recursive:true,force:true});});
 const created=library.initialize(root);process.env.AGENTBOARD_LIBRARY_ID=created.id;process.env.AGENTBOARD_HOME=root;
 presence.assertPresent();fs.renameSync(root,root+'-away');assert.throws(()=>presence.assertPresent(),/资料库已断开/);assert.equal(fs.existsSync(root),false);
 library.initialize(root);assert.throws(()=>presence.assertPresent(),/资料库已断开/);
 fs.renameSync(root,root+'-wrong');fs.renameSync(root+'-away',root);presence.assertPresent();
 fs.writeFileSync(path.join(root,'agentboard-data.json'),'{broken');assert.throws(()=>presence.assertPresent(),/资料库已断开/);
});
