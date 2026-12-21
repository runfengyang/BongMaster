# BongMaster OpenCode AI 对话模块映射

> 最后更新：2026-12-21 15:50（内置 OpenCode 运行时升级至 2.6.6；同步 BongProject 12-20–12-21 AI 对话优化：新增会话 Emoji 选择器与 `public/wechat-emoji` 资源、OpenCode Provider OAuth 账号登录与自定义 Provider 思考档位/新协议、默认模型/思考强度/权限设置与持久化、侧边聊天气泡卡片与历史侧栏及只读权限、撤回后消息回填输入框并乐观撤回、跳转标尺悬浮消息面板与缩放修正、图片编号角标、隐藏滚动条滑轨、长会话尾部加载与历史回看；内核同步 `variantOf`、`defaultModel`、`mapModelRow`、`fetchMessagesTail`、历史 item_id 序号对齐、侧边只读权限与模型能力处理；未搬入语音输入、多项目/聊天索引、自动学习、工作台与 `bongproject://` 深链）。此前 2026-12-19 12:40（补充同步 BongProject 12:37 手动中断修复：`electron/services/opencode-kernel-service.js` 新增 `clearQueuedPrompts`，`abortPrompt` / `cancelSession` 在手动中断后清空会话 inbox 中尚未发送的排队用户消息并清理对应 turn 状态；`scripts/check-opencode-kernel.js` 新增回归断言；`src/views/AiChatView.vue` 将排队中的用户消息标为「排队中…」，`workingLabel` 跳过排队消息以反映当前真正运行中的回合。此前 2026-12-19 同步 BongProject 当日 AI 对话 debug：`slash-skill.mjs` 新增 `splitSkillTokens`，用户消息把正文中 `/技能` 渲染为内联技能胶囊、未在正文出现的技能渲染为底部胶囊；`kimi-live-transcript.mjs` 隐藏 `model-tool` / `nested-skill` 触发的技能激活消息；`chat-markdown.mjs` 支持中文紧贴 `$...$`、`$$...$$` 与未定义 LaTeX 宏（如 `\\VIX`）回退；`kimi-live-store.js` 更新模型时不再提交空 `thinking`，`KimiComposer.vue` 同步模型切换 thinking 补丁、技能参数保留、图片附件缩略图预览 / `@` 引用 / 删除浮层。另：AI 界面改为 Bencho 卡片布局（顶部导航保持原样；左上控制区、左下会话列表、右侧对话区三张卡片；移除收起侧栏与重新扫描按钮；新对话深灰胶囊去掉快捷键；输入框 20px 圆角、14px 字体、工具栏字号与图标整体 +1 号）。此前 2026-12-18 同步 BongProject 20:53–21:59 AI 对话优化：新增 `slash-skill.mjs` 支持正文中 `/skill` 触发技能、补齐 KimiComposer 的技能/斜杠命令输入与评论引用胶囊；同步 `chat-comment.mjs` / `KimiCommentChip.vue`、`chat-transcript.mjs` / `kimi-live-transcript.mjs` 的技能胶囊、文件附件胶囊、评论 chip 解析与附件元数据；`kimi-live-store.js` 的 pending skill/附件 mediaType；`opencode-kernel-service.js` 的自定义 Provider 图片/PDF 附件能力迁移与配置、PDF 转发与同步附件元数据；`OpenCodeSettingsDialog.vue` 的附件输入开关；`check-opencode-kernel.js` 补充 PDF/附件能力测试。未搬入 BongProject 专有的 workbench/browser 引用到对话（`quote-to-chat`）与工作台文件菜单；此前已同步 19:11 的 OpenCode question 表单修复与 12-17 14:29 的 AiChatView 滚动修复）
>
> 本文档用于从 BongProject 同步 OpenCode AI 对话界面模块到 BongMaster。以后 BongProject 更新 AI 对话时，先对照本文档做 diff，再按"合并方式"快速搬运，不要整目录覆写。

## 源与目标

| 角色 | 路径 |
| --- | --- |
| 上游参考（BongProject） | `/Volumes/file3/Projects/Project_mgmt/BongProject` |
| 中间参考（BongInvestor 搬迁版，部分文件更接近 BongMaster 结构） | `/Volumes/file3/Projects/Projects-invest_platform`（`desktop/`、`workspace/kimi-chat/src/`） |
| 目标（BongMaster） | `/Users/yangrunfeng/BongMaster-Vue` |

## 一、总体差异（同步前必读）

BongMaster 的 AI 是**独立顶部导航页**，不是 BongProject 的项目内 Tab，也不是 BongInvestor 的 iframe 页面：

- 路由 `/ai`（`src/views/AiChatView.vue`），导航项在 `src/stores/nav-store.js` 与 `src/components/NavGlyph.vue`（`ai` glyph）。
- 单工作区、无 `projectId` 概念：视图内 `projectId = 0`；默认工作目录来自内核 status 的 `chat_root`，即 BongMaster 的 `userData`（数据库 `database.db` 所在目录）。
- 只有 OpenCode 一种内核：没有 Kimi mode、Codex/DeepSeek 栏、多项目过滤、Token 用量面板、聊天索引 SQLite（`chat-service.js`）、workbench 文件打开、语音输入。
- APP 专属：profile 在 `userData/opencode-kernel`，不导入 BongProject/BongInvestor 的 provider，不读取 `~/.config/opencode`、`~/.agents/skills`、`~/.claude/skills` 等外部技能目录；只使用内置技能 + BongMaster 自己的用户技能目录 + 当前工作目录技能。
- 默认注入 BongMaster 自己的 MCP：`main.js` 的 `initOpenCode()` 传入 `mcpServers: [{ name: 'bongmaster', command: [process.execPath, app.getAppPath(), '--mcp-server'], ... }]`，即 BongMaster 全部 MCP 工具。
- 附件媒体走 Electron 自定义协议 `bongmaster-media://media/<fileId>`，由 `main.js` 的 `registerChatMediaProtocol()` 从 `userData/opencode-media` 提供；不使用 Python 后端 `/api/ai/media`。

## 二、文件映射表

### 1. Electron 主进程 / 运行时 / 自检

| BongProject 源 | BongMaster 目标 | 合并方式 |
| --- | --- | --- |
| `electron/services/opencode-kernel-service.js` | `electron/services/opencode-kernel-service.js` | **复制 + 保留 BongMaster 专属块**。搬运时保留：默认 profile `.bongmaster`、`options.mcpServers`、`systemSkillDirs()` 返回 `[]`、`writeInstructions()` 的 BongMaster 文案、`ensureProfileConfig()` 的 `mcp.servers` BongMaster 逻辑、`metadata.bongmaster`（侧边聊天标记）、`chatRoot`/`projectRoot` 默认工作目录逻辑。其余 OpenCode 协议/事件/会话逻辑可按上游同步。 |
| `electron/services/opencode-updater.js` | `electron/services/opencode-updater.js` | 近似原样复制；保留默认 `.bongmaster` 路径。 |
| `scripts/check-opencode-kernel.js` | `scripts/check-opencode-kernel.js` | 复制并改：`require('../electron/services/...')`、二进制路径 `vendor/opencode-runtime/opencode`、期望技能名 `bongmaster`。 |
| `scripts/check-opencode-updater.js`（BongProject 有） | `scripts/check-opencode-updater.js` | 原样复制。 |
| `vendor/opencode-runtime/` | `vendor/opencode-runtime/` | 同步运行时二进制/版本；`skills/bongproject/SKILL.md` 改写为 `skills/bongmaster/SKILL.md`（BongMaster 专属语境，见文件内文案）。`package.json` 的 `build.extraResources` 已指向该目录。 |
| `electron/services/chat-service.js` | — | **不搬**（BongMaster 无 SQLite 聊天索引）。 |
| `electron/services/voice-service.js` | — | **不搬**（无语音输入）。 |
| `electron/services/kimi-live-service.js` | — | **不搬**（仅 OpenCode）。 |

### 2. 渲染层主视图 / Store / 组件

| BongProject 源 | BongMaster 目标 | 合并方式 |
| --- | --- | --- |
| `src/views/AiChatView.vue` | `src/views/AiChatView.vue` | **只手工合并 OpenCode 对话面板的模板/交互/样式 hunk**。BongMaster 版本以 BongInvestor `workspace/kimi-chat/src/KimiChatView.vue` 为骨架（已去掉多项目、chatMode、Codex/DeepSeek、token 面板、workbench）。不要引入 `chatMode`、`setChatMode`、`projectId` 绑定、BongProject 项目根/资产路径逻辑。保留 BongMaster 宿主导入：`../host/env`、`../host/kimi-api`、`../host/opencode-api`。 |
| `src/stores/kimi-live-store.js` | `src/stores/kimi-live-store.js` | 只同步聊天行为（SSE 帧、pending、side chat、compaction、draft 等）。BongMaster 已是 OpenCode-only（`kernelMode='opencode'`）；不要搬入 BongProject 的 `projectAlerts` / `failureProjects` 等宿主耦合逻辑（当前仍有少量兼容空实现可忽略）。 |
| `src/components/kimi/KimiComposer.vue` | `src/components/kimi/KimiComposer.vue` | 近似原样合并，**但保持无语音改造**：已删除 `useVoiceInput` / `VoiceWave` / `voicePhase` / 语音工具条与 `voice-input.js` 依赖；**必须保留 `canSend` computed**（之前删除语音时误删导致无法发送）。 |
| `src/components/kimi/KimiContextDialog.vue` | `src/components/kimi/KimiContextDialog.vue` | 原样复制（宿主错误处理走 `host/env`）。 |
| `src/components/kimi/KimiInteractionCards.vue` | `src/components/kimi/KimiInteractionCards.vue` | 原样复制。 |
| `src/components/kimi/KimiMentionMenu.vue` | `src/components/kimi/KimiMentionMenu.vue` | 原样复制。 |
| `src/components/kimi/KimiModelMenu.vue` | `src/components/kimi/KimiModelMenu.vue` | 原样复制。 |
| `src/components/kimi/KimiSideChat.vue` | `src/components/kimi/KimiSideChat.vue` | 近似原样合并，**保持无语音改造**（已删 `useVoiceInput` / `VoiceWave` / 录音条与语音按钮）。 |
| `src/components/kimi/KimiSlashMenu.vue` | `src/components/kimi/KimiSlashMenu.vue` | 原样复制。 |
| `src/components/kimi/KimiStatusBadge.vue` | `src/components/kimi/KimiStatusBadge.vue` | 原样复制。 |
| `src/components/kimi/KimiStatusText.vue` | `src/components/kimi/KimiStatusText.vue` | 原样复制。 |
| `src/components/kimi/KimiWorkingIndicator.vue` | `src/components/kimi/KimiWorkingIndicator.vue` | 原样复制（依赖 `utils/thinking-orb.js`、`utils/kimi-loader.mjs`）。 |
| `src/components/kimi/OpenCodeSettingsDialog.vue` | `src/components/kimi/OpenCodeSettingsDialog.vue` | 近似原样合并，**但保持无语音改造**：已移除 `VoiceSettingsPanel`、语音 tab、`voice` 面板；技能说明文案改为 BongMaster 专属（不读系统技能目录）。 |
| `src/components/kimi/KimiSettingsDialog.vue` | — | **不搬**（Kimi 专用设置）。 |
| `src/components/kimi/VoiceSettingsPanel.vue` | — | **不搬**（无语音）。 |
| `src/components/kimi/VoiceWave.vue` | — | **不搬**（无语音）。 |
| `src/components/ChatTokenUsage.vue` | — | **不搬**（无 token 用量面板）。 |

### 3. 工具函数 / 样式 / 图标

| BongProject 源 | BongMaster 目标 | 合并方式 |
| --- | --- | --- |
| `src/utils/chat-copy.mjs` | `src/utils/chat-copy.mjs` | 原样复制。 |
| `src/utils/chat-markdown.mjs` | `src/utils/chat-markdown.mjs` | 原样复制（依赖 `marked`、`marked-katex-extension`、`highlight.js`、`katex`、`dompurify`）。 |
| `src/utils/chat-tool-display.mjs` | `src/utils/chat-tool-display.mjs` | 原样复制。 |
| `src/utils/chat-transcript.mjs` | `src/utils/chat-transcript.mjs` | 原样复制。 |
| `src/utils/kimi-delta-buffer.mjs` | `src/utils/kimi-delta-buffer.mjs` | 原样复制。 |
| `src/utils/kimi-live-transcript.mjs` | `src/utils/kimi-live-transcript.mjs` | 原样复制。 |
| `src/utils/kimi-loader.mjs` | `src/utils/kimi-loader.mjs` | 原样复制。 |
| `src/utils/kimi-robot.mjs` | `src/utils/kimi-robot.mjs` | 原样复制（BongInvestor 版有，BongProject 若无则跳过）。 |
| `src/utils/thinking-orb.js` | `src/utils/thinking-orb.js` | 原样复制。 |
| `src/utils/provider-icons.mjs` | `src/utils/provider-icons.mjs` | 原样复制。 |
| `src/utils/token-usage.mjs` | `src/utils/token-usage.mjs` | 可保留（当前未使用）或按需忽略。 |
| `src/utils/voice-input.js` | — | **不搬**。 |
| `src/utils/voice-levels.mjs` | — | **不搬**。 |
| `src/utils/project-color.js` | — | **不搬**（BongMaster 固定主题强调色）。 |
| `src/utils/new-chat-request.mjs` | — | **不搬**（BongMaster 全局页无跨组件新对话请求）。 |
| `src/assets/provider-icons/*.svg`（31 个） | `src/assets/provider-icons/*.svg` | 原样复制（`provider-icons.mjs` 用 `import.meta.glob('../assets/provider-icons/*.svg')`）。 |
| `src/styles/kimi-motion.css` | `src/styles/kimi-motion.css` | 原样复制，已在 `src/main.js` 引入。 |
| `src/styles/context-menu.css` | `src/styles/context-menu.css` | 原样复制，已在 `src/main.js` 引入。 |
| `src/styles/workspace.css`（聊天相关部分） | `src/styles/ai-chat-workspace.css` | 以 BongInvestor 精简版为基线 + 选择性合并 BongProject 的 `bp-chat*` / `bp-kimi*` / `bp-image-*` / `bp-dialog` / `bp-error` / `bp-cmenu` 等聊天样式。**不要覆盖 BongMaster 的 `bongmaster.css`**；不要恢复已删除的 `html[data-theme] { --bm-navbar-height: 45px; }`（BongMaster 是 56px）。 |
| `src/styles/bongmaster.css` | `src/styles/bongmaster.css` | **不覆写**。BongMaster 已补充聊天依赖的 `--bm-font-body` 与 `--bp-c1..c12 / --bp-c*-soft` token；上游新增 token 如有需要只做增量补充。 |

### 4. 应用集成（BongMaster 自己维护的适配代码）

| BongProject 相关位置 | BongMaster 对应实现 | 说明 |
| --- | --- | --- |
| `electron/main.js`（引入 OpenCode 服务、初始化、IPC handlers） | `electron/main.js`：`initOpenCode()`、`dispatchAiCall()`、`ai:call` IPC、`registerChatMediaProtocol()`、`decorateKernelStatus()`、`opencode:info/checkUpdate/update/rollback/integrations/...`、`before-quit` dispose | 上游新增/修改 kernel 方法时，同步在 `dispatchAiCall` 方法表里补 `kimi.*` / `opencode.*` 路由。 |
| `electron/preload.js` 的 `kimi` / `opencode` API | `electron/preload.js` 的 `aiCall(method, args)`、`aiOnEvent(cb)`、`openPath`、`readClipboardText`、`writeClipboardText`、`copyChatImage`、`saveChatImage` | BongMaster 用通用 RPC 方法表，不再为每个 kernel 方法单独写 preload channel。 |
| BongProject 前端直接调用 `window.electronAPI.kimi` / `opencode` | `src/host/env.js`、`src/host/kimi-api.js`、`src/host/opencode-api.js` | 所有视图/组件通过 `host` 调用 `electronAPI.aiCall`；`host/env.js` 提供 `errorMessage`、剪贴板、`openExternal`、`openLocalPath`、`mediaUrlForFileId`。上游新增 API 方法时优先补 `host/kimi-api.js` / `host/opencode-api.js` 与 `dispatchAiCall`。 |
| BongProject 媒体/文件解析（项目资产路径） | `main.js` `registerChatMediaProtocol()` + `host/kimi-api.js` `cacheFile()` 返回 `bongmaster-media://media/<id>`；图片复制/另存走 `ai:copyChatImage` / `ai:saveChatImage` | 上游若改媒体缓存格式，同步更新这两处。 |
| 项目内 Tab 路由 `/projects/:id/chat` | `src/router/index.js` 的 `/ai`（`AiChatView`）；`src/stores/nav-store.js` 的 `AI 对话` 导航项；`src/components/NavGlyph.vue` 的 `ai` glyph | BongMaster 是全局独立页。 |
| BongProject 项目目录 / `projectRoot` / 多项目对话筛选 | `AiChatView.vue` `projectRoot` 来自 status 的 `chat_root`/`project_root`，默认即 BongMaster `userData` 数据库目录；会话按该目录过滤 | 不要引入 BongProject 的 workspace sources 或项目绑定。 |

## 三、同步操作流程（以后更新照这个做）

1. 先看 BongProject 最近改了哪些 AI 对话文件（按时间/与 BongInvestor 或上次版本对比）：
   ```bash
   cd /Volumes/file3/Projects/Project_mgmt/BongProject
   find electron/services/opencode-kernel-service.js electron/services/opencode-updater.js \
     src/views/AiChatView.vue src/stores/kimi-live-store.js \
     src/components/kimi src/utils src/styles \
     scripts/check-opencode-kernel.js -type f -mmin -720 -print | sort
   ```
2. **内核/更新器**：把上游变更合并进 `electron/services/opencode-kernel-service.js`、`opencode-updater.js`，保留本文档第一节列出的 BongMaster 专属块（`bongmaster` 元数据键、`mcpServers`、`writeInstructions`、`systemSkillDirs() []`、`chatRoot` 默认 cwd、`.bongmaster` 默认路径）。
3. **前端组件/工具**：按映射表逐个同步；合并后必须 grep 确认没有引入宿主耦合或语音：
   ```bash
   cd ~/BongMaster-Vue
   grep -rn "window\.electronAPI\.kimi\|window\.electronAPI\.opencode\|useVoiceInput\|VoiceWave\|VoiceSettingsPanel\|chatMode\|projectColor\|project-store\|bonginvestor\|BongInvestor\|BongProject" \
     src/views/AiChatView.vue src/stores/kimi-live-store.js src/components/kimi src/host src/utils
   ```
   期望：除说明性文案/注释外没有运行时调用；`KimiComposer.vue` 中 `canSend` 必须存在；组件导入路径保持 `../../host/...`、视图导入 `../host/...`。
4. **样式**：只合并聊天相关选择器到 `src/styles/ai-chat-workspace.css`、`kimi-motion.css`、`context-menu.css`；不要覆盖 BongMaster `bongmaster.css` 主题，不要恢复 45px navbar 高度覆盖。
5. **新 IPC 方法**：上游若新增 preload/kernel 方法，按顺序补：`main.js` `dispatchAiCall` 表 → `preload.js`（通常只需支持通用 `aiCall` 即可）→ `src/host/kimi-api.js` 或 `opencode-api.js`。
6. **技能/提示词**：上游如果修改 `vendor/opencode-runtime/skills/*` 或内核写入的 AGENTS.md 文案，按 BongMaster 语境改写，保留"BongMaster 专属、默认数据库目录、默认 bongmaster MCP、写入前确认"约束。
7. **验收**：
   ```bash
   cd ~/BongMaster-Vue
   node --check electron/main.js
   node --check electron/preload.js
   node --check electron/services/opencode-kernel-service.js
   npm run check:opencode-kernel
   npm run check:opencode-updater
   npm run build:vite
   npm run dev:desktop   # 手动测：打开 /ai、新建对话、发送、设置 Provider、新建/重命名/归档/删除、侧边聊天、附件
   ```
   注意：构建/替换安装包前先让用户自己测开发实例；不要未经确认替换 `/Applications/BongMaster.app`。

## 四、已知不搬 / 差异清单

- 无语音输入（`voice-service.js`、`voice-input.js`、`VoiceSettingsPanel.vue`、`VoiceWave.vue`、语音 IPC 全部不搬）。
- 无 Kimi 内核模式与 Kimi 设置（`KimiSettingsDialog.vue`、`kimi-live-service.js` 不搬）。
- 无 Codex/DeepSeek 模式、无多项目对话分组/项目颜色/项目根选择。
- 无 `ChatTokenUsage.vue`、无 `chat-service.js` 索引/SQLite chat 表、无 `token_usage` 统计。
- 无 BongProject 的 workbench 文件打开/资产路径解析；文件链接通过 `openLocalPath` 调 `app:openPath` 用系统默认程序打开。
- BongMaster 无 iframe/postMessage 桥接、无 Python 后端；传输全部走 Electron IPC（`ai:call` / `ai:event`）和 `bongmaster-media://` 协议。
- BongMaster `package.json` 已移除 Windows 构建配置（`build:win`、`win`、`nsis`），仅 macOS。
- 当前 BongMaster 的 `src/views/AiChatView.vue`、`OpenCodeSettingsDialog.vue` 等基于 BongInvestor 已精简版本；和 BongProject 同步时优先只搬 OpenCode 对话相关 hunk，不要把 BongProject 的 Kimi/多项目/项目资产逻辑带回来。
