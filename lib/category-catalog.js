'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {STATE_DIR} = require('./paths');
const catalogs = new Map();
const revision = data => crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0,20);
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), {status});
}
// Only the field's own schema supplies the initial options. A saved catalog
// supersedes that seed. Old values resolve without rewriting user documents.
function bind(key, label, seed, project) {
  const file = path.join(STATE_DIR, 'categories', key + '.json');
  const coded = ['domain','principle','author','tipType','acc','state'].includes(key);
  const policy = ({state:'readonly',acc:'rename',tipType:'template',author:'identity'})[key] || 'full';
  const items = seed.map(({value, label, ...meta}) => ({
    id: value, name: label || value, aliases: [value], ...meta
  }));
  if (policy==='full' || policy==='identity') {
  if (!items.some(c => c.name === '其他')) items.push({id:'other', name:'其他', aliases:['other']});
  const fallback = items.find(c => c.name === '其他');
  items.splice(items.indexOf(fallback),1);
  items.push({...fallback, protected:true});
  }
  const data = policy!=='readonly' && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {items};
  check(data.items.length && (policy!=='full' && policy!=='identity' || data.items.at(-1)?.protected), '分类目录损坏，请恢复备份',500);
  const value = c => coded ? c.id : c.name;
  const entry = {key,label,policy,file,data,project,value};
  catalogs.set(key,entry);
  project(data.items.map(c => ({...c,value:value(c)})));
}
function get(key) {
  check(catalogs.has(key),'未知分类维度');
  return catalogs.get(key);
}
function resolve(key, raw) {
  if (!raw) return raw;
  const {data,value} = get(key);
  const found = data.items.find(c => c.id === raw || c.name === raw || c.aliases.includes(raw));
  return found ? value(found) : raw;
}
function snapshot(key, rows = []) {
  const {data,label,value,policy} = get(key);
  const counts = new Map();
  for (const raw of rows) {
    const v = resolve(key,raw);
    counts.set(v,(counts.get(v)||0)+1);
  }
  return {key,label,policy,revision:revision(data),items:data.items.map(c => ({
    ...c,value:value(c),count:counts.get(value(c))||0
  }))};
}
function change(key, body, rows, atomicWrite) {
  const entry = get(key);
  const {data,file,project,value} = entry;
  check(entry.policy!=='readonly','运行状态由系统维护');
  check(entry.policy!=='rename' || ['rename','reorder'].includes(body.action),'仅支持改名与排序');
  const current = snapshot(key,rows);
  check(body.revision === current.revision,'分类已变化，请重新打开',409);
  const next = structuredClone(data);
  const list = next.items;
  const item = list.find(c=>c.id===body.id);
  const norm = s => s.normalize('NFKC').trim().toLowerCase();
  if (body.action === 'create' || body.action === 'rename') {
    const name = String(body.name || '').trim();
    check(name && name.length<=30 && !/[\x00-\x1f<>"'\\]/.test(name),'请填写 1 至 30 字的分类名称，避免引号及特殊符号');
    check(!['all','全部','全部分类','未填写','__custom__',...Object.getOwnPropertyNames(Object.prototype).map(norm)].includes(norm(name)),'该名称为系统保留');
    const edit = body.action==='rename';
    if (edit) check(item && !item.protected,'不能修改保留分类');
    check(!list.some(c => !(edit && c===item) && [c.name,c.id,...c.aliases].some(a=>norm(a)===norm(name))),'名称已存在或被历史分类占用');
    const c = edit ? item : {id:'cat-'+crypto.randomUUID(),aliases:[]};
    if (edit && !c.aliases.includes(c.name)) c.aliases.push(c.name);
    c.name=name;
    if (key==='tipType' && !edit) {
      check(list.some(t=>t.builtin && t.id===body.template),'请选择日志模板');
      c.template=body.template;
    }
    if (key==='category') {
      c.desc=String(body.desc ?? c.desc ?? '').trim();
      check(c.desc.length<=200,'分类说明最多 200 字');
      c.scent = body.keywords == null ? c.scent || [] : [...new Set(String(body.keywords).split(/[,，、\n]/).map(x=>x.trim()).filter(Boolean))];
      check(c.scent.length<=40 && c.scent.every(s=>s.length<=50),'请使用不超过 40 个关键词，每个最多 50 字');
    }
    if (!edit) list.splice(list.at(-1).protected ? list.length-1 : list.length,0,c);
  } else if (body.action==='delete') {
    check(item && !item.protected && !item.builtin,'不能删除保留分类');
    const target=list.find(c=>c.id===body.targetId);
    check(target && target!==item,'请选择迁入分类');
    if(key==='tipType')check(target.template===item.template,'请选择相同模板的日志类型');
    check(current.items.find(c=>c.id===item.id).count===body.expectedCount,'关联条目已变化，请重新确认',409);
    target.aliases=[...new Set([...target.aliases,item.id,item.name,...item.aliases])];
    list.splice(list.indexOf(item),1);
  } else if (body.action==='reorder') {
    const ids=body.ids;
    check(Array.isArray(ids) && ids.length===list.length && new Set(ids).size===list.length &&
      (!list.at(-1).protected || ids.at(-1)===list.at(-1).id) && list.every(c=>ids.includes(c.id)),'分类顺序无效');
    next.items=ids.map(id=>list.find(c=>c.id===id));
  } else check(false,'未知操作');
  fs.mkdirSync(path.dirname(file),{recursive:true});
  if (fs.existsSync(file)) {
    check(revision(JSON.parse(fs.readFileSync(file,'utf8')))===current.revision,'目录已从外部修改，请刷新服务',409);
    const dir=path.join(path.dirname(file),'backups');
    fs.mkdirSync(dir,{recursive:true});
    fs.copyFileSync(file,path.join(dir,key+'-'+current.revision+'.json'));
  }
  atomicWrite(file,JSON.stringify(next,null,2)+'\n');
  entry.data=next;
  project(next.items.map(c=>({...c,value:value(c)})));
  return snapshot(key,rows);
}
module.exports={bind,resolve,snapshot,change};

const dimensions=require('../web/shared/tool-dimensions');
for (const [key,label,rows] of [['acc','使用方式',dimensions.access],['state','状态',dimensions.states]]) {
  bind(key,label,rows.map(([value,label,desc])=>({value,label,desc})),()=>{});
}
function toolView(t) {
  const accessId=dimensions.accessId(t), stateId=dimensions.stateId(t);
  return {accessId,accessName:get('acc').data.items.find(c=>c.id===accessId).name,
    stateId,stateName:get('state').data.items.find(c=>c.id===stateId).name};
}
module.exports.toolView=toolView;
module.exports.keys=()=>Array.from(catalogs.keys());
