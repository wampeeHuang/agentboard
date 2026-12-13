'use strict';
// Usage: node scripts/sync-category-ui.js <capability-map root> [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || '.');
if (require(path.join(root, 'package.json')).name !== 'capability-map') throw Error('Expected capability-map checkout');
const files=['card-actions.css','action-island.js','category-editor.js','category-editor.css','ds-icons.js','modal-drag.js','modal-drag.css','external-links.css','external-links.js',
  'logos/feishu-base.png','logos/microsoft.svg','logos/excel.svg','logos/powerpoint.svg','logos/word.svg'].map(name=>['web/shared/'+name,'web/shared/'+name]);
files.push(['web/link-controls.js','web/link-controls.js'],['lib/links.js','lib/entry-links/links.js'],['lib/link-icons.js','lib/entry-links/link-icons.js']);
for (const name of ['InstrumentSans-Regular.woff2','InstrumentSans-Bold.woff2','NotoSansSC-VF.woff2','NotoSerifSC-VF.woff2','OFL.txt','fonts.css']) {
  files.push(['web/fonts/'+name, 'web/fonts/'+name]);
}
for (const [file,output] of files) {
  const source = path.resolve(__dirname, '..', file);
  const dest = path.join(root,output);
  if(!process.argv.includes('--check'))fs.mkdirSync(path.dirname(dest),{recursive:true});
  if (process.argv.includes('--check')) {
    if (!fs.readFileSync(source).equals(fs.readFileSync(dest))) throw Error('Out of sync: '+file);
  } else fs.copyFileSync(source, dest);
}
