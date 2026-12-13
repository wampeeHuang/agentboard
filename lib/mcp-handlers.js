// lib/mcp-handlers.js — shared MCP tool definitions and handlers
// Used by: lib/mcp-http.js (Streamable HTTP), server.js (REST)
//
// 写入约定：写工具**直接落盘**，但必须先过 registry-writes 的唯一写入层（校验 → 构造 → 原子写）。
// 校验不过一律返回 isError + 具体原因，由 agent 自己改；不设人工审批队列——
// 人只在「治理审计」里做事后巡检，不逐条放行。

var registry = require('./tool-registry');
var writes = require('./registry-writes');
var appFilterProperties = Object.fromEntries(require('./apps-schema').APP_FIELDS.filter(f => f.filter).map(f => [f.key, { type: 'string', enum: f.options, description: f.label + '（单选，可省略）' }]));

var TOOL_DEFS = [
  {
    name:'agentboard_find_skills',
    description:'找不到原生技能时，按任务关键词检索本地可用技能（含仅入库项）。执行前按 id 复查并读取源目录 SKILL.md，遵守权限。同名按来源区分。盘点用 inventory，分类目录与技能库实时一致。',
    inputSchema:{type:'object',properties:{
      category:{type:'string',description:'分类 ID、名称或历史名'},
      query:{type:'string',description:'名称或用途关键词，空格分词'},
      id:{type:'string',description:'按来源 ID 复查'},
      includePlugins:{type:'boolean',description:'显式包含插件缓存，默认关闭'},
      intent:{type:'string',enum:['execute','inventory'],description:'默认 execute；inventory 包含停用及隐藏项，仅用于盘点'},
      host:{type:'string',description:'当前宿主，如 Codex，未知可省略'},
      offset:{type:'integer',minimum:0,description:'下一页使用 nextOffset'},
      limit:{type:'integer',minimum:1,maximum:200,description:'默认执行候选 5 条，盘点 50 条'}
    }}
  },
  {
    name: 'agentboard_list_tools',
    description: '列出 agentboard 上所有已注册工具，含运行状态、分类、端口、描述、capability。用此工具发现有哪些工具可用，然后再启动或调用。可按分类或 ID 筛选。',
    inputSchema: {
      type: 'object',
      properties: {
        catalog: {type:'boolean',description:'传 true 仅读取最新工具、网站、日志和原则分类，含空分类、稳定 ID、写入值、定义和版本。技能另用 find_skills。'},
        category: { type: 'string', description: '按最新功能分类筛选' },
        id: { type: 'string', description: '按工具 ID 筛选' }
      }
    }
  },
  {
    name: 'agentboard_get_tool',
    description: '获取单个工具的详细信息，含完整描述、启动/停止命令、端口、冲突、agent_notes（AI 踩坑笔记）。启动工具前必须先读此信息，检查 conflicts 和 agent_notes。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '工具 ID' }
      },
      required: ['id']
    }
  },
  {
    name: 'agentboard_start_tool',
    description: '启动一个工具。启动前自动检测端口冲突。启动后工具在后台运行。返回 starting 状态——用 agentboard_get_tool 轮询 running 字段确认是否就绪。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '要启动的工具 ID' }
      },
      required: ['id']
    }
  },
  {
    name: 'agentboard_stop_tool',
    description: '停止一个正在运行的工具。执行 manifest 中定义的 stopCommand。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '要停止的工具 ID' }
      },
      required: ['id']
    }
  },
  {
    name: 'agentboard_create_tool',
    description: '直接新增工具 manifest。写入前自动校验 schema（必填字段、分类、capability 长度、端口冲突），不通过立即返回错误、不落盘。必填字段: id, name, description(须含【用途】), capability(≤30字)。type 默认为 service，可选 service/cli/api/folder/group。category 必须是已存在的分类(先调 list_tools({catalog:true}) 看现有分类)。owner 可选(自建/外部)。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '工具 ID，字母开头，仅含 a-z 0-9 - _' },
        name: { type: 'string', description: '显示名称' },
        description: { type: 'string', description: '描述，须含【用途】和【何时用】两段' },
        capability: { type: 'string', description: '一句话能力描述，≤30 字' },
        owner: { type: 'string', description: '所有者: 自建/外部 (可选)' },
        category: { type: 'string', description: '分类名。先调 list_tools({catalog:true}) 获取可用值' },
        type: { type: 'string', description: '卡片类型: service(默认), cli, api, folder, group。选错=无按钮' },
        port: { type: 'number', description: '端口号' },
        url: { type: 'string', description: '页面或文档地址，供卡片打开' },
        projectPath: { type: 'string', description: '项目路径' },
        apiKeyName: { type: 'string', description: '密钥环境变量名，禁止填写密钥内容' },
        trigger: { type: 'string', description: '可选命令触发词，按实际宿主填写' },
        openCommand: { type: 'string', description: '可选，唤回已运行的桌面窗口' },
        processPath: { type: 'string', description: '可选，用于判断本地进程的可执行文件完整路径' },
        startCommand: { type: 'string', description: '启动命令。service 类型+有端口时必填' },
        stopCommand: { type: 'string', description: '停止命令' },
        icon: { type: 'string', description: '图标 emoji' },
        conflicts: { type: 'array', items: { type: 'string' }, description: '冲突工具 ID 列表' },
        agent_notes: { type: 'string', description: 'AI 踩坑笔记' }
      },
      required: ['id', 'name', 'description', 'capability', 'category']
    }
  },
  {
    name: 'agentboard_update_tool',
    description: '直接修改工具 manifest。只写入传入的字段，其他保持不变；写入前跑 schema 校验，不通过立即返回错误。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '要更新的工具 ID' },
        name: { type: 'string', description: '新的显示名称' },
        description: { type: 'string', description: '新的描述' },
        capability: { type: 'string', description: '新的一句话能力描述' },
        owner: { type: 'string', description: '所有者: 自建/外部 (可选)' },
        category: { type: 'string', description: '分类名' },
        type: { type: 'string', description: '卡片类型: service(默认), cli, api, folder, group。选错=无按钮' },
        port: { type: 'number', description: '端口号' },
        url: { type: 'string', description: '运行时 URL' },
        projectPath: { type: 'string', description: '项目路径' },
        apiKeyName: { type: 'string', description: '密钥环境变量名，禁止填写密钥内容' },
        trigger: { type: 'string', description: '可选命令触发词，按实际宿主填写' },
        openCommand: { type: 'string', description: '可选，唤回已运行的桌面窗口' },
        processPath: { type: 'string', description: '可选，用于判断本地进程的可执行文件完整路径' },
        startCommand: { type: 'string', description: '启动命令' },
        stopCommand: { type: 'string', description: '停止命令' },
        icon: { type: 'string', description: '图标 emoji' },
        conflicts: { type: 'array', items: { type: 'string' }, description: '冲突工具 ID 列表' },
        agent_notes: { type: 'string', description: 'AI 踩坑笔记' }
      },
      required: ['id']
    }
  },
  {
    name: 'agentboard_create_app',
      description: '直接新增网站卡片。name/address/description 必填；用途、托管、域名为可选单选字段，与表单和筛选共用契约。不通过校验即报错、不落盘。',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '网站名称' },
        address: { type: 'string', description: '公网地址，https:// 或 http://' },
        description: { type: 'string', description: '一句话说明这个站' },
          ...appFilterProperties,
          host: { type: 'string', description: '旧版托管描述，仅兼容历史调用；新登记请填写 hosting' },
        agentNote: { type: 'string', description: '给 agent 的使用注意事项（可选）' }
      },
      required: ['name', 'address', 'description']
    }
  },
  {
    name: 'agentboard_create_tip',
    description: '直接写入一条经验日志。写入前跑 tip schema 校验（type 使用当前日志类型编号，title/type/date 必填，domain/author 用合法枚举），不通过立即报错、不落盘。传 file 可指定 kebab-case 语义文件名。',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', description: '类型编号' },
        title: { type: 'string', description: '标题' },
        desc: { type: 'string', description: '正文简述' },
        date: { type: 'string', description: '日期 YYYY-MM-DD' },
        source: { type: 'string', description: '来源/触发事件（可选）' },
        domain: { type: 'string', description: '使用当前领域编号' },
        tool: {type:'string',description:'能力模板的工具'},
        scenario: {type:'string',description:'能力模板的使用场景'},
        author: { type: 'string', description: '作者枚举，默认「其他」' },
        file: { type: 'string', description: '语义文件名 kebab-case .md（可选，不传用时间戳）' }
      },
      required: ['type', 'title', 'desc']
    }
  },
  {
    name: 'agentboard_create_principle',
    description: '直接写入一条原则。写入前跑 principle schema 校验（type 取当前类型目录的编号，title/what/how 必填），不通过立即报错、不落盘。',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', description: '使用当前类型编号' },
        title: { type: 'string', description: '一句话洞察，不是主题名' },
        what: { type: 'string', description: '是什么：一句话说清这个原则' },
        how: { type: 'string', description: '怎么用：可操作的步骤' },
        case: { type: 'string', description: '真实案例（可选）' },
        edge: { type: 'string', description: '什么时候不适用（可选）' },
        date: { type: 'string', description: '日期 YYYY-MM-DD（可选）' },
        source: { type: 'string', description: '来源（可选）' },
        file: { type: 'string', description: '语义文件名 kebab-case .md（可选）' }
      },
      required: ['type', 'title', 'what', 'how']
    }
  },
  {
    name: 'agentboard_manage_link',
    description: '直接新增/修改或删除外部入口。action=upsert 时校验 label 与 http(s) URL，写错立即报错；action=remove 按 id 删除。最多 16 条。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'upsert（新增/更新）或 remove（删除）' },
        id: { type: 'string', description: '入口 id（update/remove 时必填）' },
        label: { type: 'string', description: '显示名称（upsert 时必填）' },
        url: { type: 'string', description: 'http(s) 地址（upsert 时必填）' },
        icon: { type: 'string', description: '图标文件名（可选，如 feishu-base.png）' },
        description: { type: 'string', description: '描述（可选）' }
      },
      required: ['action']
    }
  }
];

function textResult(text, isError) {
  var r = { content: [{ type: 'text', text: text }] };
  if (isError) r.isError = true;
  return r;
}

// 与 tool-registry.createTool 同源：id 只允许 a-z 开头 + a-z 0-9 - _，防 ../ 逃逸
var ID_RE = /^[a-z][a-z0-9_-]*$/;
function validToolId(id) { return !!id && ID_RE.test(id); }

function handleListTools(args) {
  if (args?.catalog===true) {
    require('./schema-loader').get();
    const catalog=require('./category-catalog');
    return textResult(JSON.stringify(catalog.keys().map(key=>{
      const {label,revision,items,policy}=catalog.snapshot(key);
      return {key,label,revision,policy,items:items.map(({count,...item})=>item)};
    })));
  }
  var tools = registry.scanTools().filter(function (t) { return !t.disabled; });
  if (args && args.category) tools = tools.filter(function (t) { return t.category === require('./category-catalog').resolve('category',args.category); });
  if (args && args.id) tools = tools.filter(function (t) { return t.id === args.id; });
  var summary = tools.map(function (t) {
    return {
      id: t.id, name: t.name, category: t.category || '', running: t.running,
      accessId:t.accessId,accessName:t.accessName,stateId:t.stateId,stateName:t.stateName,
      state: t.state, stateDetail: t.stateDetail, recovery: t.recovery, checkedAt: t.checkedAt,
      port: t.port, ports: t.ports, capability: t.capability || '',
      hasStartCommand: !!t.startCommand, hasStopCommand: !!t.stopCommand,
      conflicts: t.conflicts
    };
  });
  return textResult(JSON.stringify(summary, null, 2));
}

function handleGetTool(args) {
  if (!args || !args.id) return textResult('Error: id is required', true);
  if (!validToolId(args.id)) return textResult('Error: invalid tool id (must start with a letter, contain only a-z 0-9 - _): ' + args.id, true);
  var tool = registry.getTool(args.id);
  if (!tool) return textResult('Error: tool not found: ' + args.id, true);
  return textResult(JSON.stringify(tool, null, 2));
}

function handleStartTool(args) {
  if (!args || !args.id) return textResult('Error: id is required', true);
  if (!validToolId(args.id)) return textResult('Error: invalid tool id (must start with a letter, contain only a-z 0-9 - _): ' + args.id, true);
  var result = registry.startTool(args.id);
  if (result.ok) {
    if (result.status === 'starting') {
      return textResult(JSON.stringify({
        status: 'starting', port: result.port, pid: result.pid,
        note: result.note || 'Service is loading. Poll agentboard_get_tool to check running status.'
      }));
    }
    return textResult('Started: ' + args.id);
  }
  return textResult('Failed to start ' + args.id + ': ' + result.error, true);
}

function handleStopTool(args) {
  if (!args || !args.id) return textResult('Error: id is required', true);
  if (!validToolId(args.id)) return textResult('Error: invalid tool id (must start with a letter, contain only a-z 0-9 - _): ' + args.id, true);
  var result = registry.stopTool(args.id);
  if (result.ok) return textResult('Stopped: ' + args.id);
  return textResult('Failed to stop ' + args.id + ': ' + result.error, true);
}

function handleCreateTool(args) {
  if (!args || !args.id || !args.name) return textResult('Error: id and name are required', true);
  if (!validToolId(args.id)) return textResult('Error: invalid tool id (must start with a letter, contain only a-z 0-9 - _): ' + args.id, true);
  return commit('tool', 'create', args, '工具 manifest');
}

function handleUpdateTool(args) {
  if (!args || !args.id) return textResult('Error: id is required', true);
  if (!validToolId(args.id)) return textResult('Error: invalid tool id (must start with a letter, contain only a-z 0-9 - _): ' + args.id, true);
  return commit('tool', 'update', args, '工具 manifest');
}

function handleCreateApp(args) {
  if (!args || typeof args !== 'object') return textResult('Error: arguments required', true);
  return commit('app', 'create', args, '网站卡片');
}

function handleCreateTip(args) {
  if (!args || typeof args !== 'object') return textResult('Error: arguments required', true);
  return commit('tip', 'create', args, '经验日志');
}

function handleCreatePrinciple(args) {
  if (!args || typeof args !== 'object') return textResult('Error: arguments required', true);
  return commit('principle', 'create', args, '原则');
}

function handleManageLink(args) {
  if (!args || !args.action) return textResult('Error: action is required (upsert|remove)', true);
  var action = args.action;
  if (action !== 'upsert' && action !== 'remove') {
    return textResult('Error: unknown action: ' + action + ' (use upsert|remove)', true);
  }
  return commit('link', action, args, '外部入口');
}

// 统一出口：唯一写入层直接落盘。成功回报实际写到的位置，失败回报 code + 原因，
// 让 agent 能自己修正后重试——不设审批队列，人只在事后巡检。
function commit(kind, action, payload, what) {
  var r = writes.apply(kind, action, payload);
  if (!r.ok) {
    return textResult('写入失败（' + (r.code || 'ERROR') + '）：' + (r.error || '未知错误'), true);
  }
  var target = r.file || r.removed || (r.app && r.app.id) || (r.tool && r.tool.id) || (r.link && r.link.id) || '';
  var lines = ['已写入' + what + (target ? '：' + target : '')];
  if (r.renamedFrom) lines.push('（地址变更，id 从 ' + r.renamedFrom + ' 改为 ' + r.app.id + '）');
  if (r.warnings && r.warnings.length) lines.push('提示：' + r.warnings.join('；'));
  return textResult(lines.join('\n'));
}

var TOOL_HANDLERS = {
  'agentboard_find_skills': async function(args){try{const find=require('./skill-routing-client');return textResult(JSON.stringify(await find(find.registration(registry),args)));}catch(e){return textResult('技能路由不可用：'+e.message,true);}},
  'agentboard_list_tools': handleListTools,
  'agentboard_get_tool': handleGetTool,
  'agentboard_start_tool': handleStartTool,
  'agentboard_stop_tool': handleStopTool,
  'agentboard_create_tool': handleCreateTool,
  'agentboard_update_tool': handleUpdateTool,
  'agentboard_create_app': handleCreateApp,
  'agentboard_create_tip': handleCreateTip,
  'agentboard_create_principle': handleCreatePrinciple,
  'agentboard_manage_link': handleManageLink
};

if (process.env.AGENTBOARD_DESKTOP_TOKEN && process.env.AGENTBOARD_SKILL_PACKAGES_MODULE) {
  TOOL_DEFS.push({name:'agentboard_import_skill',description:'把用户提供的本地单技能目录或 ZIP 完整收纳到我的技能库。不执行脚本，不安装到宿主。',inputSchema:{type:'object',properties:{path:{type:'string',description:'用户授权读取的本地技能目录或 ZIP 绝对路径'}},required:['path']}});
  TOOL_HANDLERS.agentboard_import_skill = function(args) {
    try {
      if (!args || !require('path').isAbsolute(args.path || '')) return textResult('需要本地绝对路径',true);
      const packages = require(process.env.AGENTBOARD_SKILL_PACKAGES_MODULE);
      const pack = packages.collect(args.path);
      const result = packages.importPackage(require('./paths').DATA_ROOT,pack);
      return textResult(JSON.stringify({...result,status:'已收纳',runtime:'未验证，未安装到宿主'}));
    } catch (e) { return textResult(e.message,true); }
  };
}

module.exports = {
  get TOOL_DEFS() {
    require('./schema-loader').get();
    const defs=structuredClone(TOOL_DEFS);
    for (const def of defs) {
      if(def.name==='agentboard_find_skills') continue; // Skill categories come from capability-map.
      const props=def.inputSchema.properties;
      if(['agentboard_create_tool','agentboard_update_tool'].includes(def.name)){
        props.categoryAck={type:'boolean',description:'已核对并确认该分类'};
        props.ports={type:'array',items:{type:'integer'},description:'工具使用的端口列表'};
        props.apiBase={type:'string',description:'API 地址'};
        props.type.enum=require('./schema-loader').get().TYPE_VALUES;
      }
      if(def.name==='agentboard_create_tip'){
        for(const [field,k] of [['type','tipType'],['author','author']]){
          const items=require('./category-catalog').snapshot(k).items;
          props[field].enum=items.map(c=>c.value);
          props[field].description+='。'+items.map(c=>c.name+'='+c.value+(c.template?'（模板 '+c.template+'）':'')).join('、');
        }
      }
      const key=props.category?'category':props.domain && def.name==='agentboard_create_tip'?'domain':def.name==='agentboard_create_principle'?'principle':null;
      if(!key) continue;
      const field=props[key==='principle'?'type':key];
      const {items}=require('./category-catalog').snapshot(key);
      if(def.name!=='agentboard_list_tools') field.enum=items.map(c=>c.value);
      field.description+='。'+items.map(c=>c.name+(c.name===c.value?'':'='+c.value)+(c.desc?'（'+c.desc+'）':'')).join('、');
    }
    return defs;
  },
  TOOL_HANDLERS: TOOL_HANDLERS
};
