# 外部入口与集成规范

> 2026-12-12 现行标准应用只管理通用书签。历史调研不构成外部集成授权。

## 1. 两类入口，别混在一起

### Link-only（推荐先做）

只是一个外部 URL，不持有凭据，不执行动作。

```json
{
  "links": [
    {
      "id": "key-management",
      "label": "密钥管理中心",
      "url": "https://example.feishu.cn/base/...",
      "icon": "feishu-base.png",
      "openInNewTab": true
    }
  ]
}
```

- 配置：`DATA_ROOT/config/links.json`
- 接口：`GET /api/links` → `{ ok, links: [{id,label,url,icon,openInNewTab}] }`
- 外壳只负责渲染：标签、图标来自配置，Dashboard 外部链接统一新标签页打开；未配置时仅显示添加入口。
- URL 只允许不含账号密码的 `http(s)`；图标支持内置 `svg/png/webp` 文件名及本地缓存的 `png/jpg/webp/ico`；不存登录凭据。
- `GET /api/links/icons`：图标预设唯一来源为 `lib/link-icons.js` 的 `presets`，前端按图片与名称渲染，不维护另一份品牌清单。
- `POST /api/links/resolve` 接收 `{url}`，返回 `{ok,icon,label,source}`；`source` 为 `preset / website / fallback`。飞书多维表格及可识别的 Microsoft/Office 链接用内置图标，其余读取网站 origin 首页的 `rel=icon` / `apple-touch-icon` 或 `/favicon.ico`。
- 自动获取不访问用户输入的文档路径、查询参数或片段，不携带 Cookie，不经过第三方 favicon 服务。网络获取只允许公共 IPv4、标准 Web 端口；DNS 结果固定到连接，每次重定向重新校验；总时限 6.5 秒，单响应最多 512 KiB。IPv6-only、内网、登录后才有图标或仅提供 SVG 的站点可能回退通用图标。
- 网站图标按内容哈希缓存至 `DATA_ROOT/config/link-icons/`，由 `GET /api/links/icons/:file` 提供；缓存只接受识别过文件签名的栅格图片，不接受远程 SVG/HTML。已有入口离线使用已缓存图标；本次不自动清理缓存，以免破坏已有链接。
- 启动迁移 `links-v1` 把旧 `data/state/private-links.json` 写进当前 `data/config/links.json`；运行时和前端不再读旧文件。

## 2. 成熟做法参考（外部调研）

| 参考 | 可迁移的点 |
|---|---|
| [Home Assistant — Building integrations / Config flow](https://contributors.home-assistant.io/core/integrations/config-flow/) | 每个集成有 manifest；用户在 UI 里完成 config flow，验证通过才生成 config entry；不要在每次启动重复校验/重复添加。 |
| [Raycast — Preferences](https://developers.raycast.com/api-reference/preferences) | 扩展在 manifest 声明 preferences；必填项在打开命令前由用户补齐；密钥走用户偏好/系统钥匙串。 |
| [VS Code — SecretStorage](https://code.visualstudio.com/api/references/vscode-api#SecretStorage) | 扩展的 token 存 SecretStorage，不写 settings.json；本机应用对应 OS keychain / 环境变量。 |
| [12-Factor App — Config](https://12factor.net/config) | 配置与代码严格分离；易变配置进环境变量；代码库可以立即公开而不泄露敏感信息。 |
| [Electron — app.getPath](https://www.electronjs.org/docs/latest/api/app#appgetpathname) | 用户数据放 `userData`，不要写安装目录；升级/卸载不丢数据。 |
| [Tauri — appDataDir](https://v1.tauri.app/v1/api/js/path/) | 数据目录按 `${dataDir}/${bundleIdentifier}` 解析，跨平台一致。 |
| [GitHub Apps — installation access token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app) | 用 App 安装令牌/细粒度权限，不在代码里放 PAT；令牌可过期、可回收。 |
| [飞书 — tenant_access_token](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/authentication-management/access-token/tenant_access_token) | App ID/Secret 只在服务端；tenant token 缓存、按 `expires_in` 续期；不写前端/安装包/日志。 |
| [n8n — Credentials](https://docs.n8n.io/credentials/) | 凭据类型与工作流分离，运行时注入；同一套工作流可换连接。 |

采用结论：

- **链接** 与 **连接器** 分开；前者是纯数据，后者有状态/凭据。
- **配置进数据目录，凭据进环境/钥匙串**；仓库只带示例。
- **未配置就隐藏**，而不是显示一个必然失败的动作。
- 标准产品不提供外写连接器。
- **不账号化**：单用户本地；远程/团队另做认证层。

## 3. 当前实现

### 工具架（:3099）

- `lib/links.js`：读写 `config/links.json`，做 URL/图标/长度/去重/数量限制；旧文件只由启动迁移处理。
- `server.js`：启动时跑 `lib/migrations.js`；`GET /api/links` 只读迁移后的配置；`GET /api/private-links` 仅保留一个后端兼容形状。
- web/shared/external-links.js 与 external-links.css 为两侧通用组件。
- 本机 `config/links.json` 由旧配置迁移；`config/` 已进 `.gitignore`。
- 主操作区和外部入口均为 40px 高，水平或换行间距 24px。外部入口的加号打开管理表单，主操作区加号新增工具。
- 外部入口表单按「链接地址 → 入口名称 → 图标胶囊」排列；粘贴自动识别，手动改名/换图标优先于异步结果；表单不设内部滚动区，已有入口按页显示（普通窗口每页两条，矮窗口每页一条）；更换图标以固定定位浮层展开紧凑下拉列表（小图标 + 名称，每行 32px，选择后收起；预设不含能力地图、灵感库、进化猫），不展示打开方式设置、预览标签或识别说明；图标控件为 32px 纯图标按钮（初始 SVG 链环，无名称、无箭头），点击展开菜单；编辑/删除/右上角关闭为 SVG 操作按钮；底部仅保留右下角“添加”（编辑时为“保存”），表单以留白与底色分组，不显示边框分隔线；保存固定 openInNewTab=true。已有入口支持编辑。保存走 `POST /api/links`（更新带 id），删除走 `DELETE /api/links/:id`，都写同一份 `config/links.json`。最多 16 个入口，满额明确报错；未配置时不显示空白链接。
- 侧栏底部「应用与数据」只负责打开应用/数据文件夹和显示解耦状态；外部入口数量不再塞进这里，统一在工具架「新增 → 外部入口」管理。

### 技能库（:3110，独立仓库）

- 同样使用 /api/links，数据存放于技能库的 STATE_DIR/shortcuts/links.json。两侧允许相同 ID，互不更新或删除。
- 源码版升级时由 scripts/migrate-shortcuts.js 在本机把已有跳转地址解析为普通书签。已有自选名称、图标、地址、未知字段均保留。旧文件含重定向时先留副本。读取失败只阻断入口写入，不影响本地库存。空列表表示已删除，重启不再恢复。
- 启动、登记、编辑分类、启停均不触发外部同步。旧作者缓存、凭据、任务和状态文件留原处，不随应用发行。个人盘点走独立可选技能，默认只读。桌面构建仅包含通用链接代码。
