### 项目简介
ChatNote 是一个 Chrome MV3 浏览器插件，用于在腾讯元宝等 AI 聊天页面，一键抓取当前对话的标题/链接/摘要（摘要当前留空待扩展），并以“学科 + 标签”的方式保存到本地学习记录库，便于分类、回顾和复用。

### 核心功能
- **对话抓取**：在 `https://yuanbao.tencent.com/*` 页面点击弹窗的“尝试抓取当前对话”，快速获取标题、URL、来源。
- **学科与标签**：支持选择学科、输入标签；内置「未分类」选项，亦可在弹窗内即时新建学科。
- **智能标题兜底**：手动标题优先；若为空，则使用抓取标题；如仍为空或为“未命名”，会用“学科 · 标签/学习记录”兜底。
- **记录库页面**：查看、搜索、按学科筛选记录，支持重命名/删除学科、删除记录、打开原对话。

### 安装与调试
- **环境**：Chrome 114+（支持 MV3）。
- **本地加载**：
  1. 打开 Chrome 扩展管理（地址栏输入 `chrome://extensions/`）。
  2. 右上角打开“开发者模式”。
  3. 点击“加载已解压的扩展程序”，选择项目根目录 `d:/Desktop/兼职/元宝插件`。
- **更新后刷新**：修改代码后，在扩展管理页面点击“刷新”重载插件。

### 使用指南
- **弹窗（popup）**：
  1. 打开元宝对话页，点击浏览器右上角 ChatNote 图标。
  2. 点击“尝试抓取当前对话”，弹窗会先显示来源与 URL，并尝试填充标题。
  3. 选择学科（默认“未分类”）或点击“+ 新建学科”，可填写标签。
  4. 点击“保存记录”写入本地。
- **查看记录库**：在弹窗底部点击“查看学习记录库 →”，会在新标签页打开 `src/records/records.html`。
- **学科管理**：记录库左侧可新建、重命名、删除学科；删除学科时记录会变为无学科（显示“未分类”）。

### 数据存储
- 使用 `chrome.storage.local`，主要键：
  - `records`: 记录数组 `{ id, title, url, source, subjectId, subjectName, tags, createdAt, updatedAt, summary }`
  - `subjects`: 学科数组 `{ id, name, color, order, createdAt }`
  - `settings`: 包含 `lastUsedSubjectId` 等

### 目录结构（关键文件）
- `manifest.json`：MV3 配置、权限、入口声明。
- `src/background/background.js`：后台初始化等逻辑。
- `src/content/content.js`：在元宝页面抓取对话标题/URL，并处理消息通讯。
- `src/popup/popup.html|js`：弹窗 UI 与抓取、保存、学科/标签交互。
- `src/records/records.html|js|css`：学习记录库页面、学科管理、搜索与展示。

### 权限说明
- `activeTab`：允许在当前标签页注入 content script 以抓取页面信息。
- `storage`：本地持久化保存记录、学科与设置。

### 已知限制与待优化
- 摘要当前留空，后续可在 content script 增加轻量摘要抽取或调用模型生成摘要。
- 仅对腾讯元宝域名注入；如需支持更多站点，可在 `manifest.json` 扩展 `matches`。

### 开发提示
- 统一使用 MV3 标准；修改文件后记得在扩展管理页“刷新”。
- 若抓取失败，常见原因：当前标签页不在元宝域、或 content script 尚未注入；可刷新元宝页面重试。
