# 技能分类与 AI 路由交付记录

## 2026-12-12 生效的行为

本地分类、技能表单和 agentboard_find_skills 共用 capability-map 的实时目录。执行检索默认最多 5 条，按来源 id 复核并读原文件。intent=inventory 分页盘点，按 nextOffset 继续，显式 includePlugins 才含插件缓存。未核验、停用、隐藏或异常项不能通过盘点授权执行。快捷入口为普通书签。历史飞书自动分类镜像已退出标准服务，个人盘点按需进行。见[生命周期验收](SKILL-LIFECYCLE-ACCEPTANCE.md)。

## 2026-12-11 历史版本（旧同步行为已停用）

分类由 capability-map 的 category-store 统一解析；用户目录位于其 state/skill-categories.json，尚未建立时仅使用初始化种子。界面、登记校验、AI 和飞书均经此目录，禁止增加另一份固定分类映射。

Agentboard 新增 agentboard_find_skills，经登记的 capability-map 端口读取 /api/skill-routing。每次读取当前目录及 revision，返回稳定分类 ID、当前名称和技能源路径；服务失联明确报错，不使用旧缓存。界面保存后下次 AI 查询即可读取新分类。已有会话文本和宿主已加载的技能说明不会自动重写。

飞书为异步镜像：本地保存不代表远端完成，界面显示同步状态；失败可重试。83 条授权旧收藏已迁入其他，原分类有独立备份，222 条记录 ID 与非分类字段均保留。一次性授权策略已移除，新的无法解析旧值继续报错。

验收：真实 MCP 按 10 类核对 247 项技能；UI、表单、AI、飞书分类名称和顺序一致。技能模块 65/65、路由客户端 2/2。最终提交内容导出至隔离目录后重复通过；其中技能库存检查使用本机登记表副本，个人数据未进入提交。

完整合同及证据在 capability-map 的 docs/category-single-source-spec.md 与 docs/category-single-source-acceptance.md。生命周期和异常使用隔离夹具；真实环境核对最终状态，跨窗口草稿冲突本轮没有独立操作录像。

两个仓库均推送专用分支 codex/category-single-source-20261211。capability-map 主分支存在历史分叉，因此没有强推、改写远端或合入主分支。桌面发行及无关工作区变更不属于本次提交。
