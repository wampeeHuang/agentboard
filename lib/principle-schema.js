// lib/principle-schema.js — principles/ 注册表字段标准唯一真相源
// 被 routes.js (/api/principles 写入校验) + web/_script.js (表单渲染) 共享。
// 表单字段集 = PRINCIPLE_FIELDS，dashboard 表单从 /api/principles/schema 派生渲染，禁止前端手写字段副本。
// 对齐 principles/CONSTITUTION.md §三 分类 / §四 格式。

// type 六类枚举（宪法 §三）
var PRINCIPLE_TYPE_VALUES = [
  { value: 'review', label: '审查' },
  { value: 'design', label: '设计' },
  { value: 'architecture', label: '架构' },
  { value: 'governance', label: '治理' },
  { value: 'engineering', label: '工程' },
  { value: 'communication', label: '沟通' }
];

// 表单字段契约（唯一真相源：dashboard 表单从这里渲染，禁止手写副本）
// input id = pp-{key}；required 必填；taClass 传给 textarea（sec-ta 样式）
var PRINCIPLE_FIELDS = [
  { key: 'type', label: '类型', type: 'select', options: PRINCIPLE_TYPE_VALUES, required: true },
  { key: 'date', label: '日期（可选）', type: 'date' },
  { key: 'source', label: '来源（可选）', type: 'text', placeholder: '触发提炼的事件/任务' },
  { key: 'title', label: '标题', type: 'text', required: true, placeholder: '一句话洞察/方法，不是主题名' },
  { key: 'what', label: '是什么', type: 'textarea', required: true, placeholder: '一句话说清楚这个原则', taClass: 'sec-ta' },
  { key: 'how', label: '怎么用', type: 'textarea', required: true, placeholder: '具体步骤/检查清单，可操作', taClass: 'sec-ta' },
  { key: 'case', label: '案例', type: 'textarea', placeholder: '至少一个真实案例，最好有前后对比（可留空）', taClass: 'sec-ta' },
  { key: 'edge', label: '边界', type: 'textarea', placeholder: '什么时候不适用（可留空）', taClass: 'sec-ta' }
];

// ── 单条校验（与 tip-schema/apps-schema 同契约：errors 拦截、warnings 提示） ──
// 之前校验内联在 routes.js，schema 只有字段清单，MCP 通道无法复用 → 抽到这里做唯一真相源。
function validatePrinciple(fields) {
  var errors = [];
  var warnings = [];
  if (!fields || typeof fields !== 'object') {
    return { ok: false, errors: ['principle is not an object'], warnings: [], fields: fields || {} };
  }

  PRINCIPLE_FIELDS.forEach(function (f) {
    if (!f.required) return;
    var v = fields[f.key];
    if (v === undefined || v === null || String(v).trim() === '') {
      errors.push('缺少必填字段 ' + f.key);
    }
  });

  if (fields.type && PRINCIPLE_TYPE_VALUES.map(function (t) { return t.value; }).indexOf(require('./category-catalog').resolve('principle',fields.type)) === -1) {
    errors.push('type 值无效: "' + fields.type + '"，合法值: ' + PRINCIPLE_TYPE_VALUES.map(function (t) { return t.value; }).join('|'));
  }
  if (fields.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(fields.date))) {
    warnings.push('date 格式建议 YYYY-MM-DD: "' + fields.date + '"');
  }

  return { ok: errors.length === 0, errors: errors, warnings: warnings, fields: fields };
}

module.exports = {
  PRINCIPLE_TYPE_VALUES: PRINCIPLE_TYPE_VALUES,
  PRINCIPLE_FIELDS: PRINCIPLE_FIELDS,
  validatePrinciple: validatePrinciple
};

require('./category-catalog').bind('principle','类型',PRINCIPLE_TYPE_VALUES,
  items=>PRINCIPLE_TYPE_VALUES.splice(0,Infinity,...items.map(c=>({value:c.id,label:c.name}))));
