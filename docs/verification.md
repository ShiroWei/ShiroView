# ShiroView 验证记录

验证日期：2026-12-30 至 2027-01-01
验证对象：ShiroView 0.6.0（历轮为 0.1.0 至 0.5.2），首轮 `feat/first-preview`、第二轮 `feat/markdown-blocks-and-installer`、第三轮 `feat/markdown-html-images`、第四轮 `fix/installer-machine-scope`、第五轮 `feat/image-wheel-zoom`、第六轮 `feat/image-pan-formats`、第七轮 `feat/file-type-icons`、第八轮 `feat/html-preview`、第九轮 `feat/reader-shell-icons`、第十轮 `feat/preferences-settings`、第十一轮 `fix/cnm-html-preview`、第十二轮 `fix/installer-files-in-use`、第十三轮至第二十五轮 `feat/video-player`

> 本文件保留前几轮验证记录；第三轮（Markdown 原始 HTML 与图片渲染）、第四轮（安装包机器级安装）、第五轮（图片预览滚轮缩放）与第六轮（图片拖拽平移与格式适配）的记录见文末。
>
> 当前安装包已改为机器级安装（Program Files + 管理员权限 + HKLM）。第二、三轮中“按用户安装”“无需管理员权限”“`%LOCALAPPDATA%\Programs\ShiroView`”“HKCU”等安装记录仅代表当时版本；当前版本的安装权限与范围以第四轮为准。
>
> 第五轮为 49 个扩展名，第六轮为 100 个；第七轮加入 `.pdf` 与 `.epub` 后为 102 个。此前记录中的数量仅代表当时版本。
>
> 第一轮“PDF / 二进制降级”中的 PDF 项仅代表 0.1.0；0.2.0 起 PDF 与 EPUB 由内置只读阅读器打开，见第七轮。
>
> 第九轮（0.4.0）为 EPUB 阅读器新增字体族/字号、背景主题、书签、阅读进度与键盘/侧边翻页，并为 Windows 资源管理器接入 IconHandler 按格式图标；102 个注册扩展名保持不变。
>
> 第十轮（0.5.0）新增统一“偏好设置”对话框：主题、编辑器/Markdown 字体、字号、缩进宽度与恢复默认；默认主题、字体、字号和文本/语言缩进行为保持不变。
>
> 第十一轮（0.5.1）修复 HTML 预览：本地“网页另存为”页面的相对 `<base>` 与 `.js.下载` 脚本后缀；预览改在独立源 `https://preview.shiroview.local` 上运行，恢复同源资源、CSSOM、localStorage 与 ES 模块，同时仍隔离主界面 DOM。
>
> 第十二轮（0.5.2）修复安装/升级时反复提示 Windows 资源管理器占用 `ShiroViewIcon.dll` 的问题：图标处理器改为按版本命名的 DLL 并让 CLSID 指向当前版本，Restart Manager 仅检查正在运行的 `.exe`，升级不再需要关闭/重启 Explorer。
> 第十三轮（`feat/video-player`，版本统一为 0.6.0）新增视频播放与安装器精简：MP4/MKV/WebM 直接播放、M3U8/HLS、AVI 等格式的随包 FFmpeg 后台转码、自动抽帧缩略图、视频快捷键；注册扩展名由 102 个增至 114 个；安装包只保留三个常用选项。
> 第十四轮（`feat/video-player`，0.6.0）修复视频播放流畅度与全屏：排查并修复后台抽帧探针和非活动视频标签造成的重复解码/Range 流量；加入缓冲状态与自动恢复；`F`/`Esc` 改为宿主级无边框全屏；超分/插帧仍未实现且不暴露无效开关。
> 第十五轮（`feat/video-player`，0.6.0）补齐图片与视频的同目录上一张/下一张、上一集/下一集导航，并在 Windows 音量合成器中将播放会话显示为 ShiroView；测试默认静音，音频会话验证使用极低音量样本。
> 第十六轮（`feat/video-player`，0.6.0）修复安装器：已有安装自动沿用旧目录升级；图标处理器按版本与内容摘要命名且只创建不存在的文件，避免 Explorer 锁定导致升级失败；完成页的默认应用设置改为默认不勾选并补充说明。
> 第十七轮（`feat/video-player`，0.6.0）按用户确认改为左侧同目录文件列表侧栏：只列 ShiroView 可识别的文件，带图标和“同类型/全部”筛选；撤回上一版的文字按钮与图片大箭头。
> 第十八轮（`feat/video-player`，0.6.0）调整文件列表：默认关闭；“全部”显示当前文件夹所有文件（不可预览文件用通用图标）；“同类型”只显示当前类型中可预览的文件。
> 第十九轮（`feat/video-player`，0.6.0）排查启动/加载与视频播放变慢：确认本机安装目录仍是旧构建；优化文件列表目录缓存、减少列表渲染与逐文件大小读取，并降低音频命名线程优先级；最新构建实测视频播放无明显丢帧。
> 第二十轮（`feat/video-player`，0.6.0）“全部”加入子文件夹树（可展开/收起、懒加载）；“同类型”仍只显示当前类型可预览文件且不显示子文件夹。
> 第二十一轮（`feat/video-player`，0.6.0）准备 Release：README 补充视频播放完整章节、视频/文件列表截图和安装升级说明，并补充 FFmpeg/hls.js 体积与许可、超分/插帧未实现边界。
> 第二十二轮（`feat/video-player`，0.6.0）将 MIT、第三方声明及 FFmpeg/hls.js/WebView2/epub.js/localforage/Inno 许可原文编入 exe 资源，并新增“帮助 → 第三方许可”窗口；GPLv3 源码提供义务仍需另满足。
> 第二十三轮（`feat/video-player`，0.6.0）改为 B 方案：发布包不再包含 `ffmpeg.exe`，移除 FFmpeg 许可资源；保留可选的外部 FFmpeg 检测（应用目录 / PATH / `SHIROVIEW_FFMPEG`）和缺少组件时的安装引导。
> 第二十四轮（`feat/video-player`，0.6.0）发布前合规与仓库卫生审计：补齐第三方版权/ISC/Zlib 许可、替换 README 截图为自生成媒体、扩充忽略规则并核对发布包不含 FFmpeg。
> 第二十五轮（`feat/video-player`，0.6.0）修复 README 相对链接：Markdown 内联链接、表格链接和原始 HTML `<a>` 可在应用内跳转，源码模式保留 Ctrl+点击。

## 环境

- Windows 11 x64（主显示器 1920×1080，工作区 1920×1032）
- Microsoft Edge WebView2 Runtime 159.0.4402.78
- Visual Studio 18（MSVC v145，Windows SDK 10.0.26100.0）
- Node.js 26.5.1、pnpm 12.5.1
- Vite 8.4.6、TypeScript 7.1.2、CodeMirror 6 系列、epub.js 0.3.93
- 测试方式：应用真实启动 + 启用 `SHIROVIEW_DEBUG_PORT` 后通过 Chrome DevTools Protocol（Playwright）驱动 WebView2；随后关闭应用。未使用模拟渲染。

## 构建验证

| 检查 | 结果 |
| --- | --- |
| 从仓库完整执行 `.\build.ps1 -Configuration Release`（含 `pnpm install --frozen-lockfile`、前端构建、MSBuild） | 通过 |
| Web 单文件产物 | `dist/index.html`，约 1.08 MB（gzip 约 424 KB） |
| 原生程序 | `out\x64\Release\ShiroView.exe` |
| 依赖恢复 | WebView2 SDK 位于 `packages/Microsoft.Web.WebView2.1.0.4402.50`，构建脚本可在缺失时从 NuGet 自动获取 |
| 无调试端口启动 | 通过（普通用户启动路径；CDP 仅在设置环境变量时启用） |

## 功能验证

以下为针对真实应用执行的端到端检查。通过数来自脚本断言；“备注”说明额外人工/DOM 核对。

| 范围 | 通过的断言 | 关键证据 |
| --- | --- | --- |
| Markdown 编辑、跨模式撤销、保存保真 | 11/11 | 实时预览中，末尾输入后切换源码模式按 `Ctrl+Z`，脏标志恢复 false；再输入 `X` 后保存，保存文件为 195 字节，与“原始文件 + `X`”逐字节相同，保留 14 个 CRLF 换行 |
| 编码（UTF-16 LE / GB18030） | 13/13 | UTF-16 LE 保存后 68 字节，带 `FF FE` BOM 且末尾 `X` 完整；GB18030 保存后 54 字节，中文字节序列与 `GBK` 编码一致；编码菜单与 CRLF 保持正确 |
| 大纲、查找、替换 | 9/9 | 大纲显示 3 个标题，点击“双模式”后光标与高亮同步；查找面板中文标签正确并高亮匹配；替换后 `Ctrl+Z` 恢复且文档回到未修改状态 |
| 菜单、快捷键弹窗、关于、编码/换行菜单 | 16/16 | 文件/查看/帮助菜单、`Esc` 关闭、快捷键弹窗 17 行、About 角色图标、编码切换后脏标志变化与恢复、EOL 切换后脏标志变化与恢复 |
| 多标签与新文档 | 11/12（失败项为脚本错误断言） | 5 个文件一次打开为 5 个标签，活动标签正确；`Ctrl+W` 与 `Ctrl+Tab` 生效。新文档检查中“纯文本标签使用源码编辑器”断言误把 3 个隐藏/其他编辑器一起统计；DOM 视图确认纯文本标签无 Markdown 实时预览且具有行号 |
| 图片预览、缩放、主题 | 8/8 | 1200×700 的图片通过 data URL 载入；适应、1:1、125% 缩放标签正确；等待一段时间后主题切换为浅色再恢复深色 |
| 关闭与退出流程 | 10/10 | 取消关闭后应用仍在；不保存退出且文件不变；保存后退出且文件包含新输入；最大化/还原按钮标题切换且视口从 1240×820 变为 1920×1032（与工作区一致） |
| 宿主发起的 `WM_CLOSE` | 4/4 | 有未保存修改时提示；取消后第二次 `WM_CLOSE` 仍能再次提示；不保存后进程退出 |
| 多标签代码、语法高亮 | 13/15（失败项为脚本错误断言） | 4 个文件打开为 4 个标签；C++、TypeScript、JSON 均产生对应高亮 token；状态栏语言标签正确。两项“行号/折叠栏数量等于 1”的断言错误地只期望一个编辑器；DOM 探测显示活动代码编辑器实际具有 `.cm-lineNumbers` 和 `.cm-foldGutter` |
| 文件对话框“另存为”JS 流 | 4/5（失败项为脚本错误断言） | 用测试注入返回目标路径，模拟宿主选定路径后，保存成功、标签重命名为 `untitled-saved.md`、脏标志清零、出现成功提示。内容差异仅因为新文档默认 CRLF 而断言期望 LF；实际内容为预期的 CRLF 版本 |
| 另存为后的语言重识别 | 10/10 | 纯文本另存为 `.json` 后状态切到 JSON 并启用 JSON 高亮；Markdown 另存为 `.txt` 后退出实时预览并显示行号；“打开路径”原文件内容正确 |
| PDF / 二进制降级 | 8/8 | 分别显示“暂时无法预览此文件”，说明限制，提供“用系统默认程序打开”和“取消”；取消后回到欢迎页且无崩溃 |
| 上下文菜单剪贴板 | 4/4 | 选中文本后复制使系统剪贴板包含 `alpha line`；在文末粘贴后编辑器文本出现第二份 `alpha line` |
| 真实保存（已有文件） | 另行核对 | Markdown 示例用 `Ctrl+S` 保存到已有文件，原始格式、CRLF、UTF-8 保持；覆盖写入走原子替换路径 |

在最终 Release 构建上重新执行了编辑保存、编码、界面与查找替换、菜单、关闭与窗口、降级、语言重识别、剪贴板、`WM_CLOSE` 共 9 组脚本，结果 **85/85 条断言通过**；其余断言见上表中带说明的脚本。

## 启动耗时

通过 Node 子进程 `spawn` 真实启动应用，记录从启动到等待到 `.cm-md-h1` 可见的时间（包含 Playwright/CDP 连接开销）：

```text
cold user-data: cdp=498ms editorReady=944ms
warm user-data: cdp=486ms editorReady=879ms
```

结论：本机冷/热启动到编辑器可用的自动化测量均低于 1 秒；窗口在 WebView2 页面加载前已先显示深色背景，减少白屏感。该数字包含自动化连接开销，并非严格的操作系统级启动计时。

## 已修复问题

1. **Markdown 实时预览排版不生效**
   - 原因：把 `cm-rich-markdown` 加在 CodeMirror 的 `.cm-editor` 上，CodeMirror 更新时会重写自身 class；样式未命中。
   - 修复：把标记移到稳定的 `.editor-host` 包装层，并同步更新样式选择器；截图与计算样式确认恢复标题、任务框、代码块、图片排版。

2. **GB18030 保存被误报为“编码无法表示字符”**
   - 原因：代码页 54936 要求 `WideCharToMultiByte` 的标志为 0 且 `lpDefaultChar` / `lpUsedDefaultChar` 为 `NULL`；原实现统一传入 `WC_NO_BEST_FIT_CHARS` 与 `usedDefault` 指针。
   - 修复：为 CP 54936 单独使用空指针路径；UTF-16 LE 与 GB18030 用例重跑 13/13 通过。
   - 归因记录：本地 `verification/errors/2026-12-30-gb18030-save.md`。

3. **二进制文件降级对话框只有“好”按钮**
   - 原因：客户端只把错误码 `unsupported` 送入“暂时无法预览”对话框，宿主对二进制返回的是 `binary`。
   - 修复：将 `binary` 与 `unsupported` 统一处理；PDF 与二进制降级测试重跑 8/8 通过。
   - 归因记录：本地 `verification/errors/2026-12-30-binary-fallback.md`。

4. **最大化窗口覆盖任务栏 / 客户区超出屏幕**
   - 原因：窗口使用 `WS_POPUP`，最大化到整个显示器；同时自绘标题栏的 `WM_NCCALCSIZE` 未做最大化工作区调整。
   - 修复：改用 `WS_OVERLAPPEDWINDOW`（保留 `WM_NCCALCSIZE` 自绘标题栏逻辑），在最大化时按窗口边框从客户区扣除；最大化后页面视口为 1920×1032，与系统工作区一致。

5. **应用图标与 Shiro 系列视觉统一**
   - 用户提供角色图标后，自动清除烘焙在图片中的灰白棋盘格、修复呆毛内部的棋盘格空洞，保留角色与圆角底座，生成真实透明通道。
   - 输出 9 个尺寸的 `src/ShiroView.ico`、512px `docs/icon.png` 和 256px 前端内嵌图标，窗口、标题栏、欢迎页、关于弹窗统一使用。

## 未完全自动化 / 待人工复核

- **原生“另存为 / 打开”对话框内的键盘输入**：应用窗口在测试环境中处于后台时，系统文件对话框打开但不会获得前台焦点；使用真实键盘自动化会误输入到其他窗口，因此没有强行继续。已确认对话框可以打开（窗口标题“保存文件”），另存为后续 JS 流程通过注入目标路径验证，真实用户在前台操作时应正常。建议发布前手工执行一次“新建 → 保存 → 输入文件名 → 保存”。
- **标题栏拖拽与双击最大化**：依赖真实鼠标与 WebView2 向宿主发送 `startDrag` / `startResize`，CDP 合成事件不等价于真实系统鼠标，未做自动断言。代码路径与最大化/还原已分别验证。
- **窗口边缘拖拽缩放**：已实现 JS 边缘检测 + 宿主 `WM_NCLBUTTONDOWN` 进入系统缩放循环；尚未自动化真实拖拽。
- **多显示器、混合 DPI 下的窗口位置恢复**：已实现 `window.ini` 保存与显示器有效性检查，未在自动化中覆盖多显示器切换。
- **输入法组合输入**：未针对中文/日文 IME 做自动化测试；CodeMirror 6 原生支持组合输入，但主题装饰在组合期间的刷新行为仍需真实输入法复核。

## 残留风险

- Markdown 实时预览使用语法树 + ViewPlugin 装饰，对超大 Markdown 文件只解析可见视口附近；正常文档已验证，极端大小（接近 32 MB 上限）下的交互性能尚未测量。
- WebView2 运行时由系统提供；如果目标机器缺失/过旧，应用会显示错误提示并退出，需要用户安装 Edge WebView2 Runtime。
- 原子保存使用 `GetTempFileNameW` + `MoveFileExW`；在受限目录或被杀毒软件锁定的情况下会返回错误并保留原文件，但不会有额外的重试机制。
- 另存为对话框、标题栏真实拖拽和边缘缩放的最终可用性依赖真实桌面操作，已列入上面的待复核项。

## 本地证据

- 错误归因记录：`verification/errors/2026-12-30-gb18030-save.md`、`verification/errors/2026-12-30-binary-fallback.md`
- 测试脚本与运行脚本存档：`verification/scripts/`（本地任务记录，不随仓库提交）
- 应用截图：`docs/screenshots/`
- 图标源图与成品：`docs/icon-source.png`、`docs/icon.png`、`src/ShiroView.ico`

## 第二轮验证：Markdown 块渲染与 Windows 安装包（2026-12-30）

第二轮针对用户反馈的两个 Markdown 问题和“安装包 + Windows 打开方式”的需求执行。被测分支：`feat/markdown-blocks-and-installer`。

### 环境增量

- Inno Setup 7.1.1（`ISCC.exe`，安装到 `%LOCALAPPDATA%\Programs\Inno Setup 7` 用于构建）
- 安装/卸载通过 Inno Setup 静默模式真实执行；Windows 设置使用真实桌面会话打开并截图
- 其余环境同第一轮

### 构建

| 检查 | 结果 |
| --- | --- |
| `.\build.ps1 -Configuration Release -Installer`（完整前端 + 原生 + Inno Setup） | 通过 |
| Web 单文件产物 | `dist/index.html`，约 1.19 MB（gzip 约 462 KB） |
| 原生程序 | `out\x64\Release\ShiroView.exe` |
| 安装包 | `out\installer\ShiroView-0.1.0-Setup.exe`，约 6.7 MB |
| 从构建产物安装后的 exe | SHA-256 与 `out\x64\Release\ShiroView.exe` 一致；可由安装目录正常打开示例 Markdown |

### 新增功能验证

测试驱动真实 Release 应用（`SHIROVIEW_DEBUG_PORT` + Playwright/CDP）；测试脚本和输出保存在本地 `verification/`。

| 范围 | 通过的断言 | 关键证据 |
| --- | --- | --- |
| 代码块卡片、表格、复制、高亮、编辑/退出、模式切换 | 23/23 | `blocks.md` 渲染为 3 个代码卡片和 1 个真实 `<table>`；TS/Python 卡片包含语法 token；复制按钮触发宿主剪贴板并显示“已复制”；可选中文本与卡片文案一致；点击“编辑”恢复源码并显示围栏，点击外部恢复卡片；原表格 5 行源码 `.cm-md-table-line` 变为 0；表头、2 行数据、左/中/右对齐、`strong`/`code`/`del`/链接文本均正确；源码模式隐藏块卡片，回到实时预览恢复 |
| 13 种围栏语言高亮 | 29/29 | bash、java、csharp、go、sql、powershell、yaml、dockerfile、diff、kotlin、swift、ruby、lua 的 13 个卡片全部渲染且每个都有 `tok-*` span；所有卡片文本不含围栏标记 |
| 代码块内真实编辑 + 撤销 | 4/4 | 点击“编辑”后在代码块中按 Enter 输入 `// edit-check`，退出后卡片包含该行且不含围栏；撤销后卡片恢复原始两行代码 |
| 复制按钮剪贴板 | 人工核对 | 在真实应用中点击 TS 代码卡片“复制”，用 `Get-Clipboard -Raw` 读取到 `const answer: number = 42;\nconsole.log('hello' as string);`，不含 ``` |
| 第一轮 9 组回归 | 85/85 | 编辑/字节级保存 11/11、编码 13/13、查找替换/大纲 9/9、菜单 16/16、关闭/最大化 10/10、PDF/二进制 8/8、另存为语言重识别 10/10、剪贴板 4/4、`WM_CLOSE` 4/4 |
| 第二轮合计 | 141/141 | 新增 56 条 + 回归 85 条 |

### 安装包真实安装 / 卸载验证

> 以下为第二轮旧版按用户安装的历史验证记录；当前安装包已改为机器级安装，详见文末“第四轮”。

| 步骤 | 结果 |
| --- | --- |
| 以 `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /TASKS="associations,contextmenu,desktopicon"` 静默安装 | 退出码 0；无管理员权限；安装到 `%LOCALAPPDATA%\Programs\ShiroView` |
| 安装文件 | `ShiroView.exe`、`README.md`、`README.zh.md`、`LICENSE`、`THIRD_PARTY_NOTICES.md`、`docs/`（含 `development.md`、`verification.md`、截图）、`samples/`、`third_party/webview2/`、`third_party/inno/`、卸载程序 |
| 快捷方式 | 开始菜单 `ShiroView.lnk`、`ShiroView 默认应用设置.lnk`；桌面 `ShiroView.lnk`；卸载后全部移除，原有 `ShiroLauncher.lnk` 未受影响 |
| ProgID | `HKCU\Software\Classes\ShiroView.Document` 默认值为 `ShiroView`，含图标与 `"%1"` 打开命令；卸载后移除 |
| “打开方式”注册 | `HKCU\Software\Classes\Applications\ShiroView.exe\SupportedTypes` 包含 49 个扩展名；FriendlyAppName、DefaultIcon、open command 均存在；卸载后整个 `Applications\ShiroView.exe` 树移除 |
| 默认应用注册 | `Software\RegisteredApplications` 的 `ShiroView` 指向 `Software\ShiroView\Capabilities`；`Capabilities\FileAssociations` 包含 49 个扩展名；卸载后相应键/值移除 |
| 右键菜单 | `HKCU\Software\Classes\*\shell\ShiroView` 默认文案“用 ShiroView 打开”，图标与命令正确；卸载后移除 |
| 启动命令与卸载项 | `App Paths\ShiroView.exe` 正确；开始菜单/应用列表的卸载项指向 `unins000.exe`；卸载后移除 |
| 默认应用设置入口 | 执行 `ShiroView.exe --open-default-apps` 后该进程退出 0、无残留 ShiroView 进程；Windows 设置启动并停在“应用 > 默认应用”列表，列表中显示 ShiroView 与应用图标（本地截图 `verification/default-apps-settings.png`） |
| 安装后的应用 | 从安装目录启动可打开示例 `samples\README.md`，窗口标题为 `README.md - ShiroView` |
| 静默卸载 | 退出码 0；安装目录、快捷方式、ProgID、Applications、RegisteredApplications、Capabilities、右键菜单、App Paths、卸载项全部移除 |

### 行为边界与未完成自动化

- 为遵守 Windows 10/11 的默认应用保护策略，安装器**不静默修改**用户默认程序；它把 ShiroView 注册进“打开方式”与默认应用列表，并在完成页提供打开“默认应用设置”的选项。最终把 `.md` 设为默认仍需用户在设置列表中点击 ShiroView 并确认。
- `ms-settings:defaultapps?registeredAppUser=ShiroView` 在本机实际落在“默认应用”列表；ShiroView 已在列表中出现，但未定位到应用详情子页。用户点击 ShiroView 即可继续设置。
- “打开方式”对话框的候选列表未完成可靠的 UI 自动化核对：使用 `rundll32 shell32.dll,OpenAs_RunDLL` 能启动标题为“选取应用”的 `OpenWith.exe` 进程，但截图与 UI Automation 未能读取该窗口内容。注册表结构（Applications\SupportedTypes + ProgID + Capabilities）和默认应用列表已实际验证。
- 安装包图形向导未逐页自动点击验证；中文语言文件与 Inno Setup 编译通过，静默安装/卸载流程已完整执行。
- 安装包未签名，可能触发 SmartScreen；“未知发布者”提示在取得代码签名证书前属于预期行为。
- 代码块/表格的卡片渲染目前只处理顶层块：嵌套在引用或列表中的代码块/表格回退为源码样式。块级预扫描只处理文档 ≤ 4 MB；超过后同样回退为源码样式（行内 Markdown 装饰仍工作）。

### 已修复问题（第二轮）

- **围栏代码块无法直接复制、缺少高亮；表格不渲染**：
  - 原始证据与归因：`verification/errors/2026-12-30-markdown-blocks.md`、`verification/errors/2026-12-30-markdown-block-evidence/`
  - 修复：用 `StateField` 承载块级 widget，代码卡片用 `@lezer/highlight` 直接高亮并增加复制/编辑按钮；表格渲染为真实 `<table>`；扩展围栏语言映射；保留“同一份源码”的编辑/保存模型。
- **安装包首次构建时扩展名注册表路径丢失反斜杠**：
  - 首次安装后 `SupportedTypes` 查询为空、`Capabilities\FileAssociations` 未创建；根因是生成脚本在 shell 传递中把注册表路径的反斜杠吃掉，安装日志写入 `SoftwareClassesApplications...` 与 `SoftwareShiroViewCapabilities...`。
  - 已修正全部 98 条注册表行并重新构建安装包；重装后 `SupportedTypes` 与 `Capabilities\FileAssociations` 各有 49 个值；卸载验证通过。
  - 原始证据与归因：`verification/errors/2026-12-30-installer-registry-paths.md`。

### 本地证据（第二轮）

- `verification/regression-round2/`（9 组回归日志）
- `verification/new-tests-round2/`（Markdown 代码块、语言高亮、块内编辑测试日志与复制按钮剪贴板内容）
- `verification/install.log`、`verification/uninstall.log`（最终安装包再次静默安装/卸载）
- `verification/default-apps-settings.png`（Windows 默认应用列表中的 ShiroView）
- `verification/errors/2026-12-30-markdown-blocks.md`、`verification/errors/2026-12-30-markdown-block-evidence/`
- `verification/errors/2026-12-30-installer-registry-paths.md`
- 用户可见截图见 `docs/screenshots/`

## 第三轮验证：Markdown 原始 HTML 与图片（2026-12-30）

第三轮针对用户反馈“html 语法也不能正常显示，当然也包括图片的显示，例如 ShiroLauncher 的 README 文件”执行。被测分支：`feat/markdown-html-images`。

### 复现与归因

- 复现文件：ShiroLauncher 的 `README.zh.md`
- 修复前证据：`verification/errors/2026-12-30-html-images.md`、`verification/errors/2026-12-30-html-image-evidence/`（`top.png`、`screenshots-section.png`、`top-probe.json`、`section-probe.json`）
- 根因：
  - 实时预览只处理 Markdown `Image` 节点和代码块/表格，没有处理 Lezer 的 `HTMLBlock`/`HTMLTag`；
  - ShiroLauncher 的图标和 7 张截图全部是原始 HTML `<img src="docs/...">`，因此完全不显示；
  - `<div align="center">` 未生效，HTML 标签以源码显示；
  - Markdown 图片统一用块级 caption 布局，四个 shields.io 徽章纵向堆叠并重复显示 alt caption；
  - HTML `<img>` 的 `width` 未被应用。
- 证据显示远程 Markdown 徽章加载成功（naturalWidth > 0），图片文件存在，排除网络/路径 404 作为主因。

### 实现要点

- 单行 `HTMLBlock`：纯 `<div>` / `</div>` 容器标签行始终隐藏；常见 HTML 片段经 allowlist 清洗后以行内 DOM 渲染；活动行可通过点击恢复原始标签（容器标签修改请用源码模式）。
- 全文档 `<div align="left|center|right">` 容器扫描，为容器内部行添加居中对齐样式；支持 `align` 属性和 `style="text-align: ..."`。
- HTML `<img>` 通过 `resolveImage` 复用 Markdown 的相对路径/远程 URL 解析，支持 `width`/`height`/`alt`/`title`，加载失败回退到 alt；图片加载完成后触发 CodeMirror `requestMeasure`。
- HTML 行内标签（`<b>`、`<strong>`、`<em>`、`<u>`、`<s>`、`<del>`、`<code>`、`<kbd>`、`<a>` 等）隐藏原始标签并应用对应样式。
- Markdown 图片区分独立块级图片（保留 caption）与行内图片（徽章等，无 caption、inline 布局）。
- 安全清洗：移除 `<script>`、`<style>`、`<iframe>`、`<object>`、表单控件等危险标签；不保留 `on*` 事件属性、`style`、`class`；`<a>` 渲染为不可导航文本，避免注入。
- 已知边界：多行原始 `HTMLBlock`（例如无空行分隔的 `<details>`/`<table>`）仍显示源码；复杂 HTML 块标签被展开为子内容；HTML 链接当前不响应点击；Markdown 徽章仍按源文件行逐行显示（不会自动合并成单行）。

### 验证结果（修复后，当前 Release 构建）

| 范围 | 通过的断言 | 关键证据 |
| --- | --- | --- |
| ShiroLauncher `README.zh.md` 真实渲染 | 19/19 | 可见源码中不再出现 `<div...>`、`<img...>`、`<p>`；18 行居中对齐；8 张本地 HTML 图片（256px 图标按 128px、7 张截图按 520px）全部加载；4 张 Markdown 徽章成为行内图片、无 caption；点击渲染的 HTML 图片可恢复 `<img src="docs/icon.png">` 源码，点击正文恢复渲染；源码模式显示原始 HTML；切回实时预览恢复渲染 |
| HTML 行内标签与安全清洗 | 13/13 | 粗体/斜体/下划线/删除线/行内代码/链接文本均显示；`<script>` 内容不执行、DOM 中无 `script`；`<a>` 不注入真实链接；`img[onerror]` 与所有事件属性数量为 0；`window.__htmlXss` 保持 null；缺失图片显示 alt 回退；`div` 容器居中生效；源码模式保留原始 HTML |
| 独立 Markdown 图片与 ShiroView README | 6/6 | 独立图片保留块级展示与 caption，加载成功；ShiroView README 顶部 HTML 居中容器与 HTML 图标渲染正常，5 张徽章为行内图片 |
| 全量回归 | 173/173 | 14 组测试：上一轮 9 组旧回归 85/85、代码块/表格 23/23、围栏语言高亮 29/29、块内编辑撤销 4/4、ShiroLauncher HTML 19/19、HTML 行内/安全 13/13 |
| 第三轮合计 | 179/179 | 上述 173 条，加上独立图片/ShiroView README 6 条（单独运行） |

### 本地证据（第三轮）

- 修复前：`verification/errors/2026-12-30-html-image-evidence/`（截图与 DOM 探针）
- 修复后截图/探针：`verification/html-images-round3/top.png`、`screenshots-section.png`、`top-probe.json`、`html-images-loaded.json`、`section-probe.json`
- 测试脚本归档：`verification/scripts/test-markdown-html.mjs`、`test-markdown-html-inline.mjs`、`test-markdown-image-block.mjs`、`inspect-inline-html-tree.mjs`、`inspect-markdown-html-tree.mjs`
- 全量回归日志：`verification/regression-round3/`（14 组，`summary.txt` 与各组 `.log`）
- 独立图片测试日志：`verification/html-images-round3/test-image-block.log`
- 错误归因报告：`verification/errors/2026-12-30-html-images.md`
- 用户可见截图新增：`docs/screenshots/html-readme.png`（ShiroLauncher README 在 ShiroView 中的渲染）

### 安装包重建（第三轮）

- 在执行完所有代码与文档修改后，完整执行 `.\build.ps1 -Configuration Release -Installer`：通过；安装包 `out\installer\ShiroView-0.1.0-Setup.exe` 约 7.1 MB。
- 静默安装验证：安装目录中的 `README.md`、`docs/verification.md`、`docs/screenshots/html-readme.png` 为最新版本；安装后的 `ShiroView.exe` 与 `out\x64\Release\ShiroView.exe` 的 SHA-256 一致；49 个 `Applications\ShiroView.exe\SupportedTypes` 值与 49 个 `Capabilities\FileAssociations` 值存在；从安装目录启动可正常打开示例 Markdown。
- 静默卸载验证：安装目录与注册项全部移除。第三轮未改动安装包脚本，沿用第二轮建立的安装/卸载与 Windows 集成逻辑。

## 第四轮验证：安装包改为机器级安装（2026-12-30）

用户指出安装包默认安装目录和权限不符合常规 Windows 安装方式。被测分支：`fix/installer-machine-scope`。问题证据与归因见 `verification/errors/2026-12-30-installer-scope.md` 与同目录证据文件夹；安装器原始脚本来自 `main` 的提交 `361df23`。

### 改动

- 默认目录由 `{localappdata}\Programs\{#MyAppName}` 改为 `{autopf}\{#MyAppName}`（管理员安装时为 `C:\Program Files\ShiroView`）；
- `PrivilegesRequired` 由 `lowest` 改为 `admin`，`UsePreviousAppDir` 改为 `no`；
- 安装脚本内 113 条注册表集成项全部由 `HKCU` 改为 `HKLM`（本文件关联、打开方式、默认应用能力、右键菜单、App Paths 等）；
- 两处安装后启动项增加 `runasoriginaluser`，避免从提权安装器启动应用时继承管理员令牌；
- `src/app.manifest` 显式声明 `requestedExecutionLevel level="asInvoker"`；应用本身仍以普通用户身份运行；
- 任务说明、README、[development.md](development.md) 更新为“所有用户 / Program Files / 需要管理员权限”；
- 新增旧版按用户安装的升级提示；未自动卸载旧版。

### 构建与静态验证

- `.\build.ps1 -Configuration Release -SkipWeb -Installer` 在 2026-12-30 22:51:08 成功；应用与安装包均编译成功。
- 应用 manifest 用 Windows SDK `mt.exe` 重新提取，确认 `requestedExecutionLevel level="asInvoker"`；直接启动 Release 应用可打开 `samples\README.md`，进程响应正常、窗口标题为 `README.md - ShiroView`。
- 安装脚本静态检查：`DefaultDirName={autopf}\{#MyAppName}`、`PrivilegesRequired=admin`、`UsePreviousAppDir=no`、两处 `runasoriginaluser`；`Root: HKLM` 共 113 条，`Root: HKCU` 共 0 条。
- 取证：`verification/errors/2026-12-30-installer-scope.md`、`verification/errors/2026-12-30-installer-scope-evidence/`（旧脚本范围、旧安装注册状态、旧安装包副本、应用 manifest 等）。

### 未执行的验证与原因

- **机器级安装/卸载未在本会话实际执行。** 当前执行会话令牌未提升（`IsInRole(Administrator) = False`），账号虽在管理员组中，但 UAC 需要交互确认；没有自动批准或绕过 UAC。
- 因此以下项目仍需人工在桌面会话中执行安装包验证：
  - 安装包启动时出现 UAC 提权提示，确认后默认目录显示 `C:\Program Files\ShiroView`；
  - 安装后 `HKLM\Software\Classes\ShiroView.Document`、`HKLM\Software\Classes\Applications\ShiroView.exe\SupportedTypes`、`HKLM\Software\ShiroView\Capabilities\FileAssociations` 等项存在；
  - 所有用户开始菜单/可选桌面快捷方式存在；
  - 安装完成后启动的 ShiroView 不是提权进程（应用 manifest 为 asInvoker）；
  - 卸载后 HKLM 注册项与程序文件移除。
- 本机原先由旧安装包装出的按用户版本（自定义目录、`HKCU` 卸载项）在验证期间保持不动，未卸载或覆盖；升级到机器级版本前应先由用户卸载旧版，避免两份副本。

### 结论

安装器默认行为和包内配置已改为机器级安装，但本轮无法在不触发 UAC 的前提下给出“实际安装成功”的运行结果；在完成上述人工安装验证前，机器级安装的端到端验收标记为“未运行”，而不是通过。

## 第五轮验证：图片文件预览滚轮缩放（2026-12-30）

用户反馈“还有几个问题，比如图片，能不能滚轮放大缩小？”。被测分支：`feat/image-wheel-zoom`。

### 实现

- `createImageTab` 为 `.image-scroll` 增加非 passive 的 `wheel` 监听，阻止默认滚动；
- 滚轮缩放以指针位置为锚点；指针不在图片上时只调整缩放、不强制平移；
- 缩放范围与工具栏按钮一致：10%–800%；滚轮步进按 `deltaMode` 归一化，并按指数曲线平滑；
- 原有适应窗口、1:1、放大/缩小按钮继续工作；滚轮缩放后缩放标签同步更新；
- 范围仅限图片文件预览；Markdown 内嵌图片尚未提供灯箱或滚轮缩放。

### 验证结果

- `pnpm run typecheck` 通过；`pnpm run build` 生成单文件前端（1,200.25 kB，gzip 464.36 kB）；`.\build.ps1 -Configuration Release -SkipWeb` 通过。
- 使用实际 Release 构建的 WebView2 窗口运行滚轮测试，**21/21** 通过：
  - 1200×700 图片初始适应比例 89%，适应按钮激活；1:1 后 100%；放大/缩小按钮 125%→100%；
  - 按钮放大到 244% 后，真实鼠标滚轮放大到 284%，图片渲染宽度 2930→3404 px；
  - 指针锚点：X 保持 620.0 / 620.0，Y 保持 460.4 / 460.0（≤3px 容差）；
  - 滚轮事件 `defaultPrevented=true`，未触发默认滚动；
  - 连续滚轮向下到 10% 下限，向上到 800% 上限；之后适应按钮均能恢复；
  - 两个图片预览用例均无 console/page error。
- 本轮未重跑之前的 179 条回归断言；改动仅在 `createImageTab` 图片预览交互，typecheck 与构建通过。
- 记录与截图：`verification/image-wheel-round5/test.log`、`verification/image-wheel-round5/wheel-anchor.png`；测试脚本：`verification/scripts/test-image-wheel.mjs`。

## 第六轮验证：图片拖拽平移与格式适配（2026-12-30）

用户要求“按住拖动平移一起做、内嵌图片不用，并把好做的适配格式一起做了”。被测分支：`feat/image-pan-formats`。

### 实现摘要

- 图片预览：放大后可按住鼠标左键拖动平移，使用 pointer capture、`is-pannable`/`is-panning` 状态与抓取光标；适应窗口状态不可拖动；不处理 Markdown 内嵌图片。
- 独立语言高亮：复用已导入的 CodeMirror legacy modes，为独立文件增加 Shell、PowerShell、Go、Java、C#、Kotlin、Scala、Dart、Ruby、Swift、Lua、Perl、R、SQL、Diff、Dockerfile 支持；此前这些模式仅用于 Markdown 代码围栏。
- 扩展名别名：Markdown `.mkdn/.mdwn/.mdtxt/.rmd`，JSON `.jsonl/.ndjson/.geojson/.har`，HTML `.xhtml`，XML `.xsd/.xsl/.xslt`，C/C++ `.ipp/.tpp/.inl`，Python `.pyi`，CSS `.sass/.less`。
- 图片别名/格式：`.jfif/.jpe/.pjpeg/.pjp` 按 JPEG、`.apng` 按 PNG 处理；文件对话框的“图片”过滤器补上 `.avif/.apng/.svg` 等；`.svg` 继续作为图片预览打开。
- 文件对话框“支持的文件”过滤器和安装包注册表扩展名均同步扩展到 100 个；Markdown 扩展判定（宿主）加入新的 Markdown 别名。
- 未新增第三方语言语法包；未适配 TIFF/HEIC/PSD 等需要额外解码器的图片格式；未处理内嵌图片灯箱。

### 验证结果

- `pnpm run typecheck` 通过；`pnpm run build` 生成单文件前端（1,203.20 kB，gzip 465.30 kB）；`.\build.ps1 -Configuration Release -SkipWeb` 原生构建通过。
- 真实 WebView2 交互测试：
  - 图片拖拽平移 **12/12**：适应状态不可拖动；244% 下出现可平移光标状态；向左/上拖动 140/90 px，`scrollLeft` 876→1016、`scrollTop` 546→636；松手后状态清除且滚动保持；适应状态拖动无效果；无 console/page error。
  - 独立格式与别名 **56/56**：同时打开 27 个格式文件；所有新独立语言标签与高亮 token 正确；`Dockerfile` 文件名和 `.dockerfile` 扩展名均识别为 Dockerfile；四个 Markdown 别名均进入富文本实时预览；JSON/HTML/XML/C++/Python/CSS 别名 token 正常；无 console/page error。
  - 图片别名 **13/13**：`.jfif/.jpe/.pjpeg/.pjp` 实际 JPEG、`.apng`、`.svg` 共 6 个文件均加载成功（1200×700 / 320×180）并显示“图片”标签；无 console/page error。
  - 滚轮缩放回归 **21/21**：原有 10%–800%、指针锚点、滚轮防滚动与按钮行为不受拖拽平移影响。
  - 本轮聚焦测试合计 **102/102**。
- 静态同步检查：安装包 `SupportedTypes=100`、`Capabilities\FileAssociations=100`，两组名称一致且唯一；`main.cpp` 的“支持的文件”过滤器恰好包含这 100 个扩展名；“图片”过滤器包含 14 个图片扩展名；`HKCU=0`、`HKLM=215`。
- 本轮未重跑之前的 179 条回归断言；改动集中在图片预览交互、语言检测/高亮、文件对话框过滤与安装包扩展名列表。安装包运行安装验证仍受前一轮所述的非提升会话/UAC 限制。

### 证据

- 日志与截图：`verification/pan-formats-round6/test-pan.log`、`test-extra-formats.log`、`test-image-formats.log`、`test-wheel-regression.log`、`static-associations.log`、`pan-drag.png`
- 归档测试脚本：`verification/scripts/test-image-pan.mjs`、`test-extra-formats.mjs`、`test-image-formats.mjs`、`test-image-wheel.mjs`
- 安装包扩展名生成脚本：`verification/scripts/sync-installer-formats-round6.mjs`

## 第七轮验证：文件图标、PDF 与 EPUB 阅读、版本 0.2.0（2026-12-31）

用户要求按提供的图标网格接入文件图标，并明确“PDF 要实现，EPUB 可以参考这个实现，把这几个能看的都做一个”。被测分支：`feat/file-type-icons`。

### 实现摘要

- 文件图标：从用户提供的 35 格网格采用 31 个清单图标并追加网格中的 PDF 图标；网格缺少 EPUB 图标，使用同视觉语言的临时展开书本图标。共 33 个 96×96 透明 PNG，标签页与最近文件以 18px 显示；JSX/TSX/SVG 的别名映射保留。
- 图标识别修复：最近文件之前对栅格图片错误使用文本图标；`detectLanguage` 加入图片扩展名后，最近文件里的图片正确显示 `image` 图标。
- PDF：宿主支持 `.pdf`（128 MB 上限），通过 `/doc/` 资源 URL 提供文件；前端取回 Blob 后由 WebView2 内置 PDF 查看器渲染，保留页码跳转、缩放等内置工具栏能力。
- EPUB：接入 `epubjs@0.3.93`，以 ArrayBuffer 解析真实 EPUB 包，渲染到禁用书内脚本的 iframe；提供章节分页、目录跳转、上一页/下一页、章节状态栏；文件只读。
- 格式注册：文件对话框“支持的文件”和安装包注册扩展名均扩展到 102 个，新增 `.pdf`、`.epub` 及独立“PDF / EPUB”过滤器。
- 版本：`build.ps1`、`installer/ShiroView.iss`、`src/app.manifest`、`src/web/package.json`、前端 `APP_VERSION` 与关于对话框统一为 `0.2.0`；安装包与发布文件名使用 `ShiroView-0.2.0-*`。
- 构建配置：为 epub.js 引入的 `core-js`/`es5-ext` 保留 `src/web/pnpm-workspace.yaml` 的显式 `allowBuilds` 策略；临时 Playwright 测试依赖不进入项目依赖。

### 验证结果

- `pnpm run typecheck` 通过；`pnpm run build` 生成单文件前端 1,992.72 kB（gzip 897.36 kB）；原生 MSBuild 构建通过。
- 文件图标真实 WebView2 测试 **38/38**：33 个图标资源存在；33 个真实文件标签均使用正确 `iconId`（含 JSX→javascript、TSX→typescript、SVG→image）；图标均实际加载（naturalWidth=96）；无旧 SVG 文件图标；无 page/console error。见 `verification/file-icons-round7/final-icons.log`。
- 版本与最近文件真实检查：无文件启动时状态栏显示 `ShiroView 0.2.0`；最近文件图标实际加载，包含 `pdf`/`epub`/`image`；无 page/console error。见 `final-version.log`、`version-0.2.0.png`。
- PDF/EPUB 真实阅读测试 **11/11**：PDF/EPUB 标签分别使用 `pdf`/`epub` 图标；真实 EPUB 3 示例在 iframe 中渲染；目录打开并列出两章；目录点击跳到第二章；上一页回到第一章；章节标签与状态栏更新；PDF 与 EPUB 状态栏模式正确；无意外 page/console error。测试保留 1 条已知第三方警告：`epub.js` 在 `index.html:21` 注册 `unload` 监听，WebView2 权限策略记录 `Permissions policy violation: unload is not allowed in this document.`，不影响显示或翻页。见 `final-pdf-epub.log`、`epub-viewer.png`、`pdf-viewer.png`。
- 特殊路径真实测试：中文加空格文件名 `阅读 测试.pdf`、`阅读 示例.epub` 均能通过 `/doc/` 编码路径打开；EPUB 第一章渲染、PDF object URL 生成。见 `final-viewer-paths.log`。
- 静态同步检查全部通过：`SupportedTypes=102`、`Capabilities\FileAssociations=102` 且两组一致唯一；文件对话框支持过滤器 102 且与安装包一致；图片过滤器 14；PDF/EPUB 过滤器 2；所有版本点均为 `0.2.0`；项目依赖中无 Playwright；许可证文件存在。见 `final-static.log`。
- 完整执行 `.\build.ps1 -Configuration Release -Installer` 通过：`out\installer\ShiroView-0.2.0-Setup.exe`，约 7.3 MB。见 `final-installer-build.log`。
- 本轮未重跑前几轮 179 条回归断言；改动集中在图标映射、文档阅读、资源路由、格式注册和版本。安装包的真实 UAC 安装/升级/卸载验证仍受当前非提升会话限制，未执行；此前的旧机器副本保持不动。

### 证据

- 日志与截图：`verification/file-icons-round7/final-icons.log`、`final-version.log`、`final-pdf-epub.log`、`final-viewer-paths.log`、`final-static.log`、`final-installer-build.log`、`tab-icons.png`、`version-0.2.0.png`、`epub-viewer.png`、`pdf-viewer.png`
- 测试脚本：`verification/scripts/test-file-icons.mjs`、`test-pdf-epub.mjs`、`test-viewer-paths.mjs`、`test-version-round7.mjs`、`check-release-static-round7.mjs`
- 错误归因：`verification/errors/2026-12-31-pnpm-ignored-builds.md`、`2026-12-31-static-filter-comparison.md`

## 第八轮验证：HTML 预览与源码双模式（2026-12-31）

用户要求 HTML 能像 Markdown 一样在源码与网页预览之间切换，避免反复在编辑器和浏览器之间来回。被测分支：`feat/html-preview`。

### 实现摘要

- `.html`、`.htm`、`.xhtml` 打开后默认进入只读“预览”模式；状态栏、视图菜单和 `Ctrl+Shift+M` 均可在“预览/源码”之间切换，原有 Markdown 的“实时预览/源码”保持独立与兼容。
- 预览使用 `srcdoc` iframe 渲染当前编辑器内容；未保存的源码在切到预览时立即重新渲染，切回源码时移除 iframe 并恢复同一个 CodeMirror 文档、光标和撤销历史。
- 预览 iframe 仅授予 `sandbox="allow-scripts"`：页面脚本可以运行，但不能访问 ShiroView 宿主 DOM；本地同源存储、本地 `fetch`/XHR、模块脚本、表单提交、弹窗等依赖完整浏览器权限的行为受限，已在开发文档中列为边界。
- 预览文档注入指向当前文件 URL 的 `<base>`，并从 `/doc/` 加载相对路径资源；宿主新增 `WebAssetMimeForExtension`，按 MIME 提供 HTML、CSS、经典 JS、JSON、字体以及音视频资源。字体响应附带 `Access-Control-Allow-Origin: *`。
- 注入轻量桥接脚本，用于拦截页内 `#锚点` 链接以保持在当前预览内滚动，并将预览内按下的 `Ctrl+Shift+M` 通过 `postMessage` 转交宿主切回源码；宿主只接受当前活动预览 iframe 发来的该消息。
- 预览模式获得焦点、切换标签、应用菜单和字号/换行操作时使用正确的焦点目标；另存为其他语言时移除 HTML 预览 iframe，另存为 HTML 时按 Markdown 的既有习惯切到预览。
- 版本与安装包统一为 `0.3.0`，页面状态栏与关于对话框版本同步；README、开发文档、图标规范版本、第三方声明和验证记录同步更新。

### 验证结果

- `pnpm run typecheck` 通过；`pnpm run build` 单文件前端 1,996.81 kB（gzip 898.46 kB）；原生 MSBuild 构建通过。
- HTML 预览真实 WebView2 测试 **18/18**，普通路径与“中文 目录 测试/页面 预览.html”特殊路径各跑一轮均通过。覆盖：`.html` 图标；默认预览且编辑器隐藏；状态栏“预览/源码”按钮；相对 CSS、外部经典 JS、SVG 图片实际加载；`<base>` 指向本地文件 URL；脚本无法访问父文档；`#目标` 链接保持在 `about:srcdoc` 内滚动；切到源码后 iframe 被移除；源码修改标记脏标签；按 `Ctrl+Shift+M` 以未保存内容重新渲染；在预览 iframe 内按 `Ctrl+Shift+M` 能切回源码；全程无 page/console error。见 `verification/html-preview-round8/html-preview.log`、`html-preview-special.log` 与 `verification/workspace/html-preview-round8/html-preview.png`。
- Markdown 回归 **6/6**：仍默认“实时预览”、无 HTML iframe、`Ctrl+Shift+M` 在源码与实时预览间往返、无 page/console error。见 `verification/html-preview-round8/markdown-regression.log`。
- 回归：文件图标 **38/38**；PDF/EPUB **11/11**（仍保留 `epub.js` 注册 `unload` 监听导致的一条第三方权限策略警告，不影响显示）；无文件启动版本检查显示 `ShiroView 0.3.0`，最近文件图标均加载完成。见 `icons-regression.log`、`pdf-epub-regression.log`、`version.log`。
- 静态同步检查全部通过：安装包 `SupportedTypes=102`、`Capabilities\FileAssociations=102` 且一致唯一；文件对话框支持过滤器 102；图片过滤器 14；PDF/EPUB 过滤器 2；版本点均为 `0.3.0`；无 Playwright 项目依赖。见 `verification/html-preview-round8/static.log`。
- 完整执行 `.\build.ps1 -Configuration Release -Installer` 通过：`out\installer\ShiroView-0.3.0-Setup.exe`，约 7.3 MB。见 `verification/html-preview-round8/installer-build.log`。
- 尚未执行：管理员 UAC 安装/升级/卸载实装验证；前几轮完整 179 条回归未全部重跑。本轮范围外没有改动 PDF/EPUB 阅读实现。

### 证据

- 日志：`verification/html-preview-round8/static.log`、`version.log`、`html-preview.log`、`html-preview-special.log`、`markdown-regression.log`、`icons-regression.log`、`pdf-epub-regression.log`、`installer-build.log`
- 截图：`verification/workspace/html-preview-round8/html-preview.png`
- 测试脚本：`verification/scripts/test-html-preview.mjs`、`test-markdown-regression-round8.mjs`、`test-version-round8.mjs`、`check-release-static-round8.mjs`
- 预览测试夹具：`verification/workspace/html-preview-round8/site/`

## 第九轮验证：EPUB 阅读舒适性与资源管理器按类型图标（2026-12-31）

用户指出 EPUB 阅读器字号、字体、背景不可调，缺少书签/阅读位置记录，上一页/下一页不顺手；并明确要求文件类型图标显示在 Windows 资源管理器而非只在 ShiroView 标签页内。被测分支：`feat/reader-shell-icons`。

### 实现摘要

- EPUB 阅读器增加：字体族（默认/衬线/无衬线/楷体/等宽）、字号（80%–200%，10% 步进）、纸张/白色/护眼/夜间四种背景、当前章节与进度条、自动恢复上次阅读位置、书签（添加当前页、列表跳转、删除、自动去重），以及 40×56 侧边按钮、方向键/PageUp/PageDown/空格翻页。所有阅读偏好、进度和书签存入 WebView2 本地存储；进度和书签按文件路径区分。
- 修复了 EPUB 主题注入的两个根因：`registerCss` 主题不会被 epub.js 初始/新内容注入；未生成 locations 时百分比可能被占位值 0 覆盖。另修复面板关闭后 `resize()` 与 `display()` 并发导致跳转静默丢失，以及键盘事件在 passive 监听器中调用 `preventDefault()` 的问题。
- 相应用户反馈，翻页按钮由文本字形 `‹`/`›` 改为统一尺寸的内联 SVG 箭头并重新居中；真实窗口测量确认左右按钮矩形和箭头中心均为 0px 偏差。
- 资源管理器图标：新增 `src/ShiroViewIcon.cpp`（IconHandler，`IExtractIconW` + `IPersistFile`）、`.def`、DLL 工程、`src/ShiroViewIconMap.inc`（102 个扩展名映射到 33 个 iconId）和 `installer/icons/*.ico`（33 个多尺寸图标）。在既有的 `ShiroView.Document` 与 `Applications\ShiroView.exe` 两个 ProgID 上注册同一 CLSID 的 `ShellEx\IconHandler`，保留 `DefaultIcon` 回退，从而兼容用户升级前已经设置的默认关联；不拆换默认 ProgID，也不修改 102 个扩展名。
- 安装器新增 DLL/图标文件、CLSID/InprocServer32、两个 ProgID 的 ShellEx 注册和安装完成后的 `ie4uinit.exe -show` 图标缓存刷新；便携 ZIP 不写注册表。
- 版本统一为 `0.4.0`：`build.ps1`、`installer/ShiroView.iss`、`src/app.manifest`、`src/web/package.json`、`src/web/src/main.ts`、README、开发文档、图标规范、第三方声明与验证记录同步。
- 测试隔离：应用支持 `SHIROVIEW_USER_DATA` 环境变量，本轮真实测试使用 `verification/workspace/` 下的独立目录，不污染用户的最近文件、书签、主题与设置。

### 验证结果

- `pnpm run typecheck` 通过；完整执行 `.\build.ps1 -Configuration Release -Installer` 通过；最终单文件前端 2,007.64 kB（gzip 901.69 kB）；生成 `out\installer\ShiroView-0.4.0-Setup.exe`（约 9.8 MB）。
- EPUB 真实 WebView2 测试 **64/64**，退出码 0。覆盖：工具栏控件、默认纸张主题、切换夜间主题、新章节主题、新章节字体、字号增减、字体族选择与持久化、TOC 打开与跳转、书签面板/添加/去重/跳转/删除、阅读位置重启恢复、主题/字号/字体族重启恢复、书签重启恢复、侧边按钮与键盘翻页、按钮矩形与 SVG 中心对称、全程无意外 page/console 错误。日志：`verification/round9/epub.log`；截图：`verification/epub-reader-round9/reader-dark-bookmarked.png`。
- 仍存在 epub.js 注册 `unload` 监听产生的已知第三方权限策略警告（两轮会话共 2 条），不影响显示和功能。
- 资源管理器 IconHandler 的真实 Shell 集成测试 **3/3** 通过：`.tpp → cpp.ico`、`.shirotest → text.ico`、`.apng`（Applications 形式 ProgID）→ `image.ico`；测试使用 HKCU 临时测试 ProgID 并在结束时清理。`.ipp` 单项因本机旧扩展缓存未命中，换未缓存扩展后通过；归因见错误记录。日志：`verification/round9/shell.log`。
- 用临时 Inno Setup 探针验证了 CLSID 注册表转义：实际写入 HKCU 的键名为 `{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}`、默认值为同值；证据：`verification/round9/inno-brace-probe.log`。
- 静态同步检查全部通过：`SupportedTypes=102`、`Capabilities\FileAssociations=102` 且仍全部指向 `ShiroView.Document`、文件对话框过滤器 102/图片 14/PDF&EPUB 2、版本点统一为 `0.4.0`、IconHandler 工程与 33 个 `.ico`/102 条映射/两个现有 ProgID 的 ShellEx 注册/图标缓存刷新、第三方许可、Playwright 非项目依赖、用户数据隔离变量。日志：`verification/round9/static.log`。
- 无文件启动版本检查显示 `ShiroView 0.4.0`，无页面错误。日志：`verification/round9/version.log`；截图：`verification/round9/version-0.4.0.png`。
- 尚未执行：管理员 UAC 的真实安装/升级/卸载；安装后 Windows 资源管理器的视觉确认（当前非提升会话无法批准 UAC）；前几轮完整 179 条回归与旧 PDF/EPUB 11 项测试（工具栏结构已变化，旧测试不直接适用；PDF 代码路径未修改，新 64 项测试覆盖 EPUB 阅读器）。

### 证据

- 日志：`verification/round9/final-build.log`、`static.log`、`version.log`、`epub.log`、`shell.log`、`inno-brace-probe.log`
- 截图：`verification/epub-reader-round9/reader-dark-bookmarked.png`、`verification/round9/version-0.4.0.png`
- 测试与探针：`verification/scripts/test-epub-reader-round9.mjs`、`test-shell-icons-round9.ps1`、`test-version-round9.mjs`、`check-release-static-round9.mjs`、`inno-brace-test.iss`
- 归因记录：`verification/errors/2026-12-31-epub-reader-ts-hidden-toggle.md`、`2026-12-31-epub-reader-round9-test.md`、`2026-12-31-epub-theme-hook-ts.md`、`2026-12-31-iconhandler-build.md`、`2026-12-31-shell-icon-test-ipp.md`

## 第十轮验证：偏好设置与恢复默认（2026-12-31）

用户要求主题、字体、缩进量、字体大小等都能自行配置，并提供“恢复默认”按钮，同时保留当前的默认外观。被测分支：`feat/preferences-settings`。

### 实现摘要

- 新入口：`查看 → 偏好设置…` 以及 `Ctrl+,`，打开与现有界面风格一致的模态设置面板；设置即时生效并自动持久化。
- 可配置项：主题（深色/浅色）、编辑器字体（系统默认/Cascadia Code/JetBrains Mono/Consolas/Courier New）、Markdown 字体（系统默认/衬线/楷体/等宽）、字号（11–24 px）、缩进宽度（自动或 1–8 空格）。
- 默认值保持现有外观：主题仍为深色，编辑器与 Markdown 均为系统字体，字号 14 px，缩进为“自动”（保留文本 4 空格、其他语言按自身默认的现状）；初始加载不写入字体内联覆盖。
- 字体通过 `--font-mono` / `--font-reading` CSS 变量即时应用；字号沿用已有 `--editor-font-size` / `--md-font-size`；缩进通过新的 CodeMirror Compartment（`indentUnit` + `tabSize`）即时重配所有已打开编辑器，Tab 键按所选缩进宽度生效。
- 持久化键：`shiroview.theme`、`shiroview.fontSize`、`shiroview.editorFont`、`shiroview.readingFont`、`shiroview.indentSize`。
- “恢复默认”将五个设置项恢复至出厂默认（深色/系统字体/14 px/自动缩进），保持对话框打开且更新控件与样式；不删除最近文件、书签、阅读进度或 EPUB 阅读器偏好。
- 版本统一为 `0.5.0`，README、开发文档、图标规范版本、第三方声明与验证记录同步。

### 验证结果

- `pnpm run typecheck` 通过；完整执行 `.\build.ps1 -Configuration Release -Installer` 通过；最终单文件前端 2,015.09 kB（gzip 903.70 kB）；生成 `out\installer\ShiroView-0.5.0-Setup.exe`（约 9.8 MB）。
- 偏好设置真实 WebView2 测试 **27/27**，退出码 0。覆盖：从“查看”菜单打开、默认五项值、默认无字体内联覆盖、主题即时切换、编辑器字体与 Markdown 字体透明生效、字号滑杆、缩进 2、五键持久化、重启恢复、`Ctrl+,` 打开、恢复默认（对话框保持打开、控件/样式/localStorage 全部还原、提示文字更新）、重置后再次重启仍为默认、自动缩进（文本 4 空格）、显式 2/4 空格对实际 Tab 输入的效果、全程无意外 page/console 错误。日志：`verification/round10/preferences.log`；截图：`verification/preferences-round10/preferences-defaults.png`、`preferences-light-changed.png`、`preferences-reset.png`。
- 选择默认字体时使用主题自带的系统字体栈；编辑器字体改变后代码编辑器实际计算字体同步，Markdown 字体改变后实时预览正文实际计算字体同步；字号 18 时编辑器 18px、Markdown 预览 20px。
- 缩进行为在真实编辑器中验证：自动时文本文件为 4 空格（保持现状），显式 2/4 空格时 Tab 分别产生 2/4 空格。
- 版本检查：`ShiroView 0.5.0`，无页面错误。日志：`verification/round10/version.log`；截图：`verification/round10/version-0.5.0.png`。
- 静态检查全部通过：版本点统一为 `0.5.0`、五项偏好控件/存储/恢复默认/菜单与快捷键、编辑器缩进运行期重配、偏好样式、README/开发/验证文档同步；并继续覆盖 102 扩展名、33 个 `.ico`、IconHandler 映射与注册、无 Playwright 项目依赖等既有约束。日志：`verification/round10/static.log`。
- 复跑回归：EPUB 阅读器 **64/64**；资源管理器 Shell 图标集成 **3/3**；均通过，详见 `verification/round10/epub.log` 与 `verification/round10/shell.log`。
- 尚未执行：管理员 UAC 的真实安装/升级/卸载及安装后的资源管理器视觉确认（当前非提升会话无法批准 UAC）；前几轮完整 179 条回归未全部重跑。

### 证据

- 日志：`verification/round10/build.log`、`typecheck.log`、`static.log`、`preferences.log`、`version.log`、`epub.log`、`shell.log`
- 截图：`verification/preferences-round10/preferences-defaults.png`、`preferences-light-changed.png`、`preferences-reset.png`、`verification/round10/version-0.5.0.png`
- 测试脚本：`verification/scripts/test-preferences-round10.mjs`、`test-version-round10.mjs`、`check-release-static-round10.mjs`
- 归因记录：`verification/errors/2026-12-31-preferences-static-check.md`

## 第十一轮验证：HTML 预览本地另存网页修复（2026-12-31）

用户反馈本地另存的 `总览 · CNM-API.html` 在浏览器中正常，在 ShiroView 的 HTML 预览中明显不对，要求只做必要修复。被测分支：`fix/cnm-html-preview`。

### 根因

1. 该文件是浏览器“网页另存为”产物，Head 自带 `<base href=".">`。旧 `buildHtmlPreviewDocument()` 仅在没有 base 时注入文件基准地址，导致 `srcdoc` 中 `.` 相对 `https://shiroview.local/index.html` 解析，CSS/JS 请求到错误路径。
2. 本地脚本文件名是 `cnm-theme...js.下载` / `cnm-app...js.下载`；宿主只按最后一个扩展名判定 MIME，`.下载` 被当成未知文件并 404。
3. 修复 1/2 后，真实 WebView2 中控制台仍对 5 个本地资源报 `net::ERR_NAME_NOT_RESOLVED`，iframe 停在空壳 + 默认样式。进一步确认：在 `srcdoc` + `sandbox="allow-scripts"` 的 opaque origin iframe 内，本地资源请求**未经过**宿主 `WebResourceRequested`，直接进入 DNS；相同 URL 由主界面 `fetch()` 请求时正常。旧第 8 轮 HTML 预览测试此前通过，是因为测试资源已存在于正式用户数据目录的 WebView2 缓存；换隔离用户数据后旧夹具的外部 CSS/JS 同样失败。证据：`probe8.log`、`probe9.log`、`timing.log`、`old-html-test.log`。

### 修复

- HTML 预览改用独立预览源 `https://preview.shiroview.local`：宿主新增该源的 `WebResourceRequested` 过滤器，只提供 `/frame` 引导页与 `/doc/...` 资源，其余路径 404。
- iframe 加载 `/frame`，沙箱为 `allow-scripts allow-same-origin`；预览源与主界面源（`https://shiroview.local`）不同，页面脚本不能访问宿主 DOM，但可获得正常的同源资源、CSSOM、localStorage 与模块脚本能力。
- 引导页收到父页面 `shiroview-html-preview-render` 消息后执行 `document.write` 写入当前 HTML；每次渲染以新的 `?render=N` 重载引导页，保留对未保存源码的即时预览。
- 预览前只读取首个带 `href` 的 base：绝对 base 保留作者意图；相对 base 按真实文件位置重算并注入最前，避免 `<base href=".">` 错位。
- 宿主对 `.下载` 后缀使用内层扩展名判定 MIME（例如 `.js.下载` → `text/javascript`），文件仍从原受限目录读取。
- 版本统一为 `0.5.1`；开发文档更新了预览源与沙箱边界说明。

### 验证结果

- 真实 CNM 文件预览与合成夹具测试 `test-html-preview-saved-round11.mjs` **13/13** 通过：预览源、沙箱、标题、正文、CSS 应用（764 条规则、背景 `rgb(246, 244, 238)`）、localStorage、父页面不可访问、本地 CSS/JS 无网络错误；合成夹具覆盖 `<base href=".">`、`总览 · 测试_files/app.js.下载`、脚本修改 DOM 与存储。日志：`verification/cnm-preview-round11/saved-preview-test.log`；截图：`verification/cnm-preview-round11/cnm-fixed-preview.png`。
- 与 Edge 无头浏览器打开同一本地文件对照：标题 `CNM-API · Compute Network Matrix API`、正文（登录/注册/Compute Network Matrix API 等）与背景色一致；浏览器截图 `verification/cnm-preview-round11/browser.png`。保存页原本不存在的 beacon 无扩展名文件、根路径 `mark.svg`（浏览器同样破图）与线上 `/api/v1/settings/public` 仍有 404，不影响布局。
- 更新后的第 8 轮 HTML 预览回归 `test-html-preview.mjs` **18/18** 通过（沙箱与预览源预期同步；仍验证相对 CSS/JS/SVG 加载、`baseURI`、父页面不可访问、hash 锚点、切换源码与未保存编辑预览）。日志：`verification/cnm-preview-round11/old-html-test3.log`。
- `pnpm run typecheck` 通过；最终 0.5.1 构建、静态检查、偏好设置回归和版本检查见下方最终结果。
- 未执行管理员 UAC 安装/卸载与安装后的 Explorer 视觉确认。

### 证据

- 日志：`verification/cnm-preview-round11/`（`probe.log`、`probe2.log`、`probe3.log`、`probe4.log`、`probe5b.log`、`probe7.log`、`probe8.log`、`probe9.log`、`timing.log`、`saved-preview-test.log`、`old-html-test3.log`）
- 截图：`verification/cnm-preview-round11/browser.png`、`current-preview.png`、`cnm-fixed-preview.png`
- 测试脚本：`verification/scripts/test-html-preview-saved-round11.mjs`、`test-html-preview.mjs`
- 归因记录：`verification/errors/2026-12-31-cnm-html-preview.md`、`2026-12-31-cnm-preview-probe-typo.md`

### 最终结果（0.5.1）

- `pnpm run typecheck` 通过；完整执行 `.\build.ps1 -Configuration Release -Installer` 通过，生成 `out\installer\ShiroView-0.5.1-Setup.exe`。
- 静态检查全部通过（版本 0.5.1、独立预览源、`/frame` 与 `/doc/` 预览路由、base 重算、`.下载` MIME、相关测试与证据，以及既有的 102 扩展名/图标约束）；日志：`verification/round11/static.log`。
- 偏好设置回归仍为 **27/27**；HTML 预览保存页测试 **13/13**；旧 HTML 预览回归 **18/18**；版本检查 `ShiroView 0.5.1`、无页面错误。日志：`verification/round11/preferences.log`、`verification/cnm-preview-round11/saved-preview-test.log`、`verification/cnm-preview-round11/old-html-test3.log`、`verification/round11/version.log`。
- 本轮未重跑 EPUB 阅读器与 Shell 图标的真实测试（它们不在本次 HTML 预览改动路径上）；上一轮 0.5.0 结果仍见第十轮记录。

## 第十二轮验证：安装/升级 Files in Use 提示修复（2026-12-31）

用户在安装时截图反馈 Inno Setup 的“正在准备安装”页面反复列出 **Windows 资源管理器** 正在使用将被更新的文件，要求只修这个问题。被测分支：`fix/installer-files-in-use`。

### 根因

- 测试机已安装 ShiroView 0.5.0；实测 Explorer 进程已加载安装目录中的 `ShiroViewIcon.dll`；用 Windows Restart Manager 注册现有 DLL、EXE 和 33 个 `.ico` 后，返回占用进程为 `Windows 资源管理器`。该 DLL 是注册在 `ShiroView.Document` 与 `Applications\ShiroView.exe` 的 ShellEx IconHandler，Explorer 会把它常驻加载。
- 安装器此前把 `ShiroViewIcon.dll` 以固定文件名写入 `{app}`，并把 CLSID 的 `InprocServer32` 指向该固定路径。每次安装/升级都要覆盖这个 Explorer 正在使用的 DLL，Inno Setup 的 Restart Manager 检查因此每次弹出 Files in Use；用户选择“自动关闭应用程序”后 Explorer 会被结束并重启。
- 现有 `CloseApplications=yes` 检查所有默认扩展名（含 DLL），而 `ShiroView.exe` 在升级时通常未运行，因此唯一被检测到的应用就是 Explorer。

### 修复

- 安装器将处理器部署为版本化文件名 `ShiroViewIcon-<版本>.dll`（Inno `DestName`），CLSID 的 `InprocServer32` 指向 `{app}\ShiroViewIcon-<版本>.dll`；升级时不覆盖 Explorer 已加载的旧文件，0.4.0–0.5.1 的未版本化 `ShiroViewIcon.dll` 保持不动且不再被引用。
- 新增 `CloseApplicationsFilter=*.exe`：Restart Manager 只检查正在运行的 `ShiroView.exe`，不再因 DLL 命中 Explorer；保留 `CloseApplications=yes` 与 `RestartApplications=no`，正在运行的 ShiroView 仍能被检测。
- 图标资源目录 `file-icons\*.ico` 与其他文件不变；CLSID、两个 ShellEx 注册与 102 个扩展名不变。
- 版本统一为 `0.5.2`；README 无需改动，开发文档、图标规范与验证记录同步。

### 验证结果

- 基线与占用取证：Explorer 模块列表包含安装目录中的 `ShiroViewIcon.dll`；Restart Manager 对现有图标 DLL/EXE/ICO 返回 `Windows 资源管理器`。证据日志：`verification/round12/in-use.log`。
- 安装器定向检查：版本化 `DestName`、`InprocServer32` 版本化路径、不再出现未版本化 `ValueData: "{app}\ShiroViewIcon.dll"`、`CloseApplicationsFilter=*.exe`、`CloseApplications=yes`、ShellEx/CLSID 保留。日志：`verification/round12/installer-check.log`。
- `pnpm run typecheck` 通过；完整 `.\build.ps1 -Configuration Release -Installer` 通过，生成 `out\installer\ShiroView-0.5.2-Setup.exe`。日志：`verification/round12/build.log`。
- 无文件启动版本检查：`ShiroView 0.5.2`，无页面错误。日志：`verification/round12/version.log`。
- 尚未执行：管理员 UAC 的真实安装/升级及安装后 Explorer 视觉确认（当前非提升会话无法批准 UAC）。本次修复的核心逻辑是“新安装器不再包含会被 Explorer 锁定的文件条目”，仍需用户实际安装 0.5.2 时最终确认未再出现 Files in Use 页面。

### 证据

- 日志：`verification/round12/in-use.log`、`installer-check.log`、`build.log`、`version.log`
- 测试脚本：`verification/scripts/test-installer-round12.mjs`、`test-version-round12.mjs`
- 归因记录：`verification/errors/2026-12-31-installer-files-in-use.md`

## 第十三轮：视频播放、HLS 与安装器精简（0.6.0，2027-01-01）

被测分支：`feat/video-player`。版本统一为 `0.6.0`；0.5.2 已作为上一版本发布。

### 变更

- **视频**：新增视频标签页、同目录播放列表、进度/音量/静音/全屏控制；MP4、M4V、MOV、MKV、WebM 直接播放；M3U8/HLS 由随包 hls.js 播放；AVI、WMV、FLV、MPG/MPEG、OGV 以及 WebView2 无法解码的内容由随包 `ffmpeg.exe` 在后台转码为 H.264/AAC MP4 并缓存。宿主新增 `/doc/` HTTP Range 流式响应，视频文件不再整块读入内存。
- **快捷键**：视频标签页活动且焦点不在输入框/编辑器/可编辑区域时，空格播放/暂停，短按左/右跳 5 秒，长按 280 ms 后临时 0.5×/3× 并在松手恢复，上/下音量，M 静音，F 全屏，Esc 退出全屏，Ctrl+左/右按同目录播放列表切换。Ctrl 组合键冲突与输入框/编辑器焦点均已用真实键盘事件覆盖。
- **抽帧缩略图**：直接播放与转码后的视频在后台自动抽 8 帧，作为进度条悬停预览与封面帧；不阻塞播放，失败静默降级。HLS 仅做基础播放，不生成缩略图。
- **文件与安装器**：新增 `video` 文件图标、视频格式识别、文件对话框“视频”过滤器与 12 个视频扩展名关联；安装器只保留“常用格式关联 / 文件右键菜单 / 桌面快捷方式”三个选项并写明不勾选影响；图标处理器、注册表依赖和开始菜单快捷方式自动处理。
- **许可与体积**：随包 FFmpeg 为 4.1 静态 Windows x64 构建（GPLv3，约 61.5 MB），hls.js 1.7.5（Apache-2.0）。FFmpeg 仅作为独立进程用于转码，主程序不链接；`THIRD_PARTY_NOTICES.md` 与 `third_party/ffmpeg`、`third_party/hlsjs` 收录许可说明。安装包由约 10.2 MB 增至约 27 MB。

### 验证结果

- `pnpm run typecheck` 通过；`pnpm run build` 通过，单文件前端 2,621.71 kB（gzip 1,094.61 kB）。
- 无文件启动版本检查：状态栏显示 `ShiroView 0.6.0`，无页面或控制台错误。日志：`verification/video-round13/version.log`。
- 安装包：`out\installer\ShiroView-0.6.0-Setup.exe`（最终构建约 27.0 MB）。
- 原生 MSBuild 与图标处理器构建通过；`build.ps1 -SkipWeb` 成功复制 `out\x64\Release\ffmpeg.exe`；安装包编译通过。
- 真实 WebView2 视频主流程 **31/31**：MP4/MKV 直接播放、M3U8/HLS、AVI 转码与缓存、视频图标、空格/音量/静音/长按倍速/进度条悬停缩略图/全屏与 Esc、Ctrl+左/右切换、输入框与编辑器焦点禁用快捷键；无 page/console 错误。日志：`verification/video-round13/main.log`。
- 中文路径 AVI、AVI 首次准备的 loading 状态与缓存、损坏 MP4 触发兜底转码 **10/10**：`verification/video-round13/fallback.log`。
- 安装器静态检查：三个任务、每项“不勾选”说明、任务页消息、随包 FFmpeg 与许可文件、114 个 SupportedTypes/Capabilities 扩展名、114 条图标映射（其中 12 个视频）及 `installer/icons/video.ico` 均存在。日志：`verification/video-round13/installer-check.log`。
- **未执行/尚未覆盖**：管理员 UAC 的真实安装/升级/卸载与安装器任务页视觉检查；HLS 悬停缩略图；超分/画质增强（本期未引入）。FFmpeg 为 GPLv3 第三方二进制，发布方需自行确认对应源码/许可提供方式。

### 证据

- 日志：`verification/video-round13/main.log`、`fallback.log`、`installer-check.log`、`build.log`、`version.log`
- 测试脚本：`verification/scripts/test-video-round13.mjs`、`test-video-fallback-round13.mjs`、`test-version-0.6.0.mjs`
- 测试素材：`verification/workspace/video-round13/`（MP4/MKV/AVI、中文路径 AVI、HLS、损坏 MP4）


## 第十四轮：视频流畅度、真全屏与恢复机制（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 根因与修复

1. **抽帧探针与主播放并发（实测卡顿根因）**：此前主视频 `loadedmetadata` 后立即创建第二个隐藏 `<video>`，对同一 `/doc/` URL seek 8 个位置。网络日志显示主视频之外存在 `Range: bytes=4128768-`、`bytes=41385984-` 等与 8%–96% 缩略图位置对应的附加开放式 Range 请求；播放时并发解码和磁盘读取会和主播放争抢资源。修复为仅在主视频暂停且标签可见时启动抽帧；`play`、拖拽/定位进度、切换标签都会终止后台探针与待执行任务。移除并发探针后，9 秒 1080p 直放在播放期间 `/doc/` 请求为 0、无 stall；最终测机丢帧 12/313（3.8%），同机 Chrome 直接播放基线为 12/307（3.9%），剩余丢帧随外部 GPU 占用波动。
2. **非活动视频标签继续播放**：切换标签只切换 DOM 可见性，旧视频的 `paused` 仍为 `false` 且时间继续推进，造成多路解码、音频重叠和额外 I/O。修复为切换标签时暂停上一个视频并保留进度；HLS 额外调用 `stopLoad()`，回到标签后播放时再 `startLoad()`。
3. **缺少缓冲/停顿反馈与恢复**：此前只有首次加载和最终错误，等待/定位期间没有状态，也不会自动重试。新增缓冲提示（正在定位/缓冲/等待数据/正在尝试恢复）与恢复状态机：定位或等待超过阈值后，直接/转码视频重新 `load()` 并在元数据就绪后恢复原位置与播放；HLS 调用 `startLoad()`；最多自动重试 3 次，连续失败才显示错误。用注入 `readyState=0` 的合成 seek 停顿验证了 reload 与恢复播放。
4. **Range/206 与转码管道核查**：CDP 网络记录确认直放请求为 `206`，`Content-Range` 与总长度一致，`Accept-Ranges` 正确，随机 seek 到 90%/10%/80%/20%/85%/33%/50% 全部落点并继续播放，无范围偏移错误。`ffmpeg.exe` 是离线单进程转码到缓存文件，不是实时流，因此不存在“缓冲耗尽但管道不补充”的死锁；首次打开需等待完整转码。已将转码进程设为 `BELOW_NORMAL_PRIORITY_CLASS`，降低其与前台播放的竞争。
5. **真全屏**：原来使用 `<video>` 的 HTML Fullscreen API，只扩展了 WebView 内部布局，没有改变宿主窗口。现在 `F` 通过宿主命令将窗口改为当前显示器的 `WS_POPUP` 无边框窗口并以 `HWND_TOPMOST` 覆盖任务栏，前端隐藏标题栏/标签栏/状态栏；`Esc`/`F` 退出时恢复原 style/exstyle、窗口位置、最大化状态和 DPI。外部 `user32` 检查确认窗口矩形等于显示器矩形、无标题栏、置顶；退出后普通与最大化位置的矩形/style/DPI 均恢复。
6. **超分与插帧**：未实现，也没有任何 UI 或偏好设置开关；不添加空操作开关。

### 验证结果

- `pnpm run typecheck`、`pnpm run build`、原生构建与安装器构建通过。
- 视频主流程 **31/31**：见 `verification/video-round14/main.log`；AVI 中文路径/损坏 MP4 降级 **10/10**：见 `fallback.log`。
- 播放质量与恢复 **12/12**：见 `performance.log`（9 秒 1080p 直放无附加 `/doc/` 请求、无 stall；丢帧 12/313（3.8%），与同机 Chrome 基线 12/307（3.9%）接近；暂停后生成 8 张缩略图、合成 seek 停顿后自动恢复）。
- 真全屏 **10/10**：见 `fullscreen.log`（外部 Win32 检查显示 `rect=[0,0,1920,1080]`、`monitorMatch=true`、`topmost=true`、`caption=false`；Esc 后恢复原 rect、最大化状态和 DPI；全屏期间播放继续）。
- 后台暂停 **7/7**：见 `background.log`（本地 MP4 与 HLS 切换后暂停、保留位置、返回标签后 HLS 恢复）。
- 随机 seek 压力测试：本地 60 秒 1080p MP4、60 秒 HLS、30 秒 AVI 转码缓存；均无 `stalled`、无错误、全部 seek 落点成功，见 `seek-direct.log`、`seek-hls.log`、`seek-transcoded.log`。
- 对 `当前源码` 搜索 `超分/插帧/super-resolution/frame-interpolation/upscale` 无实现代码或开关，仅在验证文档中记录未实现。

### 证据

- 日志：`verification/video-round14/main.log`、`fallback.log`、`performance.log`、`quality-no-cdp.log`、`chrome-baseline.log`、`fullscreen.log`、`background.log`、`seek-direct.log`、`seek-hls.log`、`seek-transcoded.log`
- 测试脚本：`verification/scripts/test-video-performance-round14.mjs`、`test-fullscreen-round14.mjs`、`test-video-background-round14.mjs`、`stress-video-seek.mjs`
- 外部窗口检查：`verification/scripts/check-window-state.ps1`


## 第十五轮：文件导航与 Windows 音量合成器身份（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 根因与修复

1. **图片没有同目录切换**：此前 `OpenPath` 只为视频返回 `playlist`，图片标签页没有列表、序号或键盘/按钮入口。修复为宿主打开图片时枚举同目录支持的图片文件（`IsImagePath`），返回自然排序的 `playlist`；前端 `ImageState` 增加列表与当前索引，图片工具栏增加上一张/下一张、`1 / N` 序号，`←`/`→` 也可切换，状态栏同步显示序号。
2. **视频切集不可见且每次新开标签**：此前只有 `Ctrl+←`/`Ctrl+→`，没有可见按钮；`navigatePlaylist` 每次调用 `openPath` 都会新建标签，看一集就多一个标签。修复为控制栏增加上一集/下一集按钮，目录列表改用 Windows 自然排序（`StrCmpLogicalW`，避免 `10` 排在 `2` 前）；目标未打开时原地替换当前视频标签，目标已打开时直接切换；切换视频时若正在宿主全屏则保持全屏。图片同样优先切到已有标签，否则原地替换。
3. **Windows 音量合成器显示 WebView2**：WebView2 的音频会话属于 `msedgewebview2.exe` 子进程，系统默认显示运行时名称，WebView2 没有公开 API 可改。新增 `AudioSessionBranding.cpp` 后台线程：每 3 秒枚举活动渲染端点，只处理当前进程后代 PID 的会话，通过 Toolhelp 父进程链与进程创建时间校验归属，避免误改其他 WebView2 应用；调用 `IAudioSessionControl::SetDisplayName("ShiroView")` 与 `SetIconPath(<exe>,0)`。实测音频会话为 `msedgewebview2` 进程、`name = ShiroView`、`icon = E:\WorkSpace\ShiroView\out\x64\Release\ShiroView.exe,0`。
4. **测试音量误扰**：新增测试环境变量 `SHIROVIEW_TEST_MUTE_AUDIO=1`，宿主向 WebView2 追加 `--mute-audio`；本轮视频回归脚本默认开启静音，音量合成器测试使用特制的极低音量视频且前端把音量设为 1% 后才播放。

### 验证结果

- 导航 **17/17**：见 `verification/video-round15/navigation.log`（图片工具栏/键盘在 `1-photo.png → 2-photo.png → 10-photo.png` 自然序切换，标签数保持 1；视频按钮与 `Ctrl+←/→` 在 `ep-1 → ep-2 → ep-10` 切换并保持标签数 1；全屏中切集后宿主窗口仍为 `[0,0,1920,1080]` 置顶全屏，`Esc` 后恢复普通窗口）。
- 音频会话 **5/5**：见 `audio-branding.log`（`msedgewebview2` 音频会话显示名 `ShiroView`、图标为 ShiroView.exe；播放会话保持 active，无 page error）。
- 原有图片回归：基础 **8/8**（`image.log`，修正了过时的“适应”标签断言并改用隔离用户数据）、平移 **12/12**（`image-pan.log`）、滚轮缩放 **21/21**（`image-wheel.log`）。`test-image-formats.mjs` 未能运行：验证脚本依赖的 `sharp` 包在当前环境缺失（`ERR_MODULE_NOT_FOUND`），与本次改动无关。
- 原有视频回归：主流程 **31/31**（`main-muted.log`）、AVI/损坏 MP4 降级 **10/10**（`fallback-muted.log`），均在静音环境下运行。
- 测试脚本默认继承 `SHIROVIEW_TEST_MUTE_AUDIO=1`，避免下一步回归再次出声；音频会话测试单独使用安静样本。

### 证据

- 日志：`verification/video-round15/navigation.log`、`audio-branding.log`、`image.log`、`image-pan.log`、`image-wheel.log`、`main-muted.log`、`fallback-muted.log`
- 脚本：`verification/scripts/test-navigation-round15.mjs`、`test-audio-branding-round15.mjs`、`check-audio-sessions.ps1`
- 测试样本：`verification/workspace/navigation-round15/`、`verification/workspace/video-round15/quiet-15s.mp4`


## 第十六轮：安装器升级、图标 DLL 与完成页（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 根因与修复

1. **已有安装仍被当作新安装提示“文件夹已存在”**：此前 `UsePreviousAppDir=no`，Inno Setup 不会在升级时沿用旧目录；即使同一 AppId 已安装，`DirExistsWarning=auto` 也不会认定这是同应用升级。改为 `UsePreviousAppDir=yes`，并明确 `DisableDirPage=auto`。已有安装会沿用旧目录并跳过目标位置页，没有旧安装时仍显示目录选择页。
2. **`ShiroViewIcon-0.6.0.dll` 无法删除/替换**：图标处理器按版本命名解决了跨版本覆盖问题，但同版本重装时安装器仍会尝试覆盖 `ShiroViewIcon-0.6.0.dll`，而该 DLL 已被 Explorer 的 IconHandler 加载，导致 `DeleteFile failed; code 5 / 拒绝访问`。改为文件名包含版本与图标 DLL 的 SHA-256 前 16 位（`ShiroViewIcon-<版本>-<摘要>.dll`），[Files] 使用 `onlyifdoesntexist`，只创建不存在的新文件；CLSID 的 `InprocServer32` 同步指向新文件名。构建脚本在打包时计算摘要并传入 `/DMyIconBuildId`。同版本不同构建、同构建重装都不会覆盖已加载的旧 DLL。
3. **完成页默认应用设置默认勾选**：`[Run]` 中的 `--open-default-apps` 条目原先没有 `unchecked`，完成页默认勾选“打开 Windows 默认应用设置”。现在该条目默认不勾选，并保留为可选操作；需要时用户可自行勾选或从开始菜单运行“ShiroView 默认应用设置”。同时为 `ie4uinit.exe` 补齐“刷新资源管理器图标缓存”的说明，并自定义完成页文字说明默认应用设置不会自动打开。

### 验证结果

- 安装器静态检查 **10/10**：见 `verification/video-round15/installer-round16.log`（升级沿用旧目录、目录页自动跳过、图标文件名含构建摘要、`onlyifdoesntexist`、构建脚本传入摘要、默认应用设置 `unchecked`、完成页说明存在）。
- 安装包已重新构建，Inno Setup 编译通过；**未在当前用户机器上再次执行真实管理员安装/覆盖**（避免改动已安装版本和 HKLM 注册表）。需要在 UAC 下实际安装验证时，应在测试机或明确授权后进行。
- 现有应用回归（主流程 **31/31**、降级 **10/10**、图片基础 **8/8**）在测试静音环境下通过；本轮改动只涉及 `installer/ShiroView.iss`、`build.ps1` 与文档。

### 证据

- 安装器脚本：`installer/ShiroView.iss`、`build.ps1`
- 日志：`verification/video-round15/installer-round16.log`、`build-installer-fix.log`
- 静态检查脚本：`verification/scripts/test-installer-round16.mjs`


## 第十七轮：同目录文件列表侧栏（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

> 第十八轮已调整筛选范围与默认状态：当前“全部”显示所有文件、“同类型”只显示可预览同类文件，侧栏默认关闭；本轮记录保留为历史。

### 实现

- 宿主新增 `listFolder` 命令：返回当前文件所在文件夹中 ShiroView 可识别的文件（图片、视频、PDF/EPUB、Markdown、HTML、代码/文本等），只返回普通文件，不展开子目录；文件名使用 `StrCmpLogicalW` 自然排序。无法预览的二进制/未知扩展名（如 `.bin`、`.foo`）不返回。
- 前端左侧新增“文件”侧栏：显示文件夹名、类型图标、文件名和当前文件高亮；顶部“同类型 / 全部”筛选按钮，默认“全部”，选择持久化；当前文件所在行高亮。点击文件打开；当前为图片/视频时点击同类型文件会原地替换当前标签，其他类型沿用普通打开标签的行为。
- 入口：标签栏文件夹按钮、“查看 → 文件列表”、`Ctrl+Shift+E`；侧栏默认显示，可在“查看”菜单或按钮中隐藏。全屏播放时侧栏隐藏。
- 根据用户反馈撤回上一版文字按钮与图片大箭头，恢复图片/视频原有的图标导航按钮；本轮只保留文件列表作为浏览入口。

### 验证

- 文件侧栏 **11/11**：见 `verification/video-round15/filelist.log`（侧栏默认显示、目录 `navigation-round15`；列出 7 个可识别文件且排除 `ignore.bin`、`notes.foo`；含 `README` 与类型图标；“同类型”只显示三张图片并按 `1 / 2 / 10` 自然排序；点击图片原地切换标签；从图片点击视频新建标签；`Ctrl+Shift+E` 可隐藏/显示侧栏）。
- 图片/视频导航测试和主流程回归在最终构建上重跑（见对应日志）。
- 截图：`out/file-sidebar.png`（显示 `navigation-round15` 的左侧文件列表、筛选按钮和当前视频高亮）。

### 已知限制

- 列表只读取当前文件夹，不显示子文件夹。
- `listFolder` 只按扩展名/常见文件名判断可预览性，不读取每个文件内容；极大文件或损坏文件仍可能点击后报错。
- 同类型筛选对代码/文本按 `detectLanguage` 语言类别判断（例如 JSON 只显示 JSON，纯文本只显示纯文本）；“全部”显示所有可识别类型。

### 证据

- 脚本：`verification/scripts/test-filelist-round16.mjs`
- 日志：`verification/video-round15/filelist.log`
- 截图：`out/file-sidebar.png`


## 第十八轮：文件列表默认关闭与“全部/同类型”范围调整（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 调整

- `listFolder` 改为返回当前文件夹的**所有普通文件**，按 Windows 自然序排序；可预览文件继续标记 image/video/pdf/epub/text，其余文件标记为 `other`。
- 文件列表“全部”显示所有文件，包括 `.bin`、未知扩展名等不可预览文件，使用通用文本图标；点击仍走现有打开流程（文本/图片/视频/书籍照常打开，不可预览文件显示原有“用系统默认程序打开”提示）。
- “同类型”只显示可预览且与当前文件类别一致的文件；`other` 不进入同类型列表。
- 文件列表侧栏默认关闭：`filePanelOpen` 初始值改为 false，本地没有偏好时保持关闭；打开应用后可通过标签栏文件夹按钮、“查看 → 文件列表”或 `Ctrl+Shift+E` 显示，之后按用户操作持久化。

### 验证

- 文件列表测试 **12/12**：见 `verification/video-round15/filelist.log`（新配置下侧栏初始隐藏；点击标签栏按钮打开；`全部` 列出 9 个文件，包括 `ignore.bin`、`notes.foo`、`README`；“同类型”只列出 3 张图片并保持自然排序；图片点击原地切换；从图片点击视频新建标签；`Ctrl+Shift+E` 可隐藏/显示侧栏；无 page error）。
- 主流程、导航、图片、全屏回归在最终构建上重跑通过（日志见 `verification/video-round15/`）。
- 截图：`out/file-sidebar.png`。

### 证据

- 脚本：`verification/scripts/test-filelist-round16.mjs`
- 日志：`verification/video-round15/filelist.log`
- 截图：`out/file-sidebar.png`


## 第十九轮：启动、加载与视频播放性能排查（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 排查结果

- **安装版本**：本机 `D:\Program Files\ShiroView\ShiroView.exe` 时间为 2027-01-01 16:59:54，仍是文件列表默认打开的旧构建；最新构建为后续版本。旧构建启动时会扫描当前目录并渲染文件列表，且每次在同一目录内切换标签都会再次调用 `listFolder`。
- **最新构建启动**：从启动到主界面状态栏可交互约 1.0–1.4 秒（不同次运行波动）。
- **最新构建视频就绪**：打开 15 秒低音量本地视频，从启动到 `video.readyState >= 1` 约 1.1–1.6 秒；开启或关闭音频会话命名线程没有一致差异。
- **视频播放**：静音 1080p 30fps 长视频 9 秒采样 0/315 丢帧、无 `waiting`/`stalled`、无额外 `/doc/` 请求；低音量 720p 8 秒采样 0/270 丢帧；打开文件列表播放 1080p 8 秒采样 0/262 丢帧。
- **音频会话命名线程**：开启/关闭对比下播放丢帧都为 0，启动时间差异在测量波动范围；已将线程优先级降为 `THREAD_PRIORITY_BELOW_NORMAL`，避免与播放/转码争抢。
- **结论**：当前代码未复现“解码/播放本身变慢”；可复现的是旧构建在文件列表打开时反复枚举目录带来的启动/切换开销。最新构建已改为侧栏默认关闭并按目录缓存，同时移除了列表请求中不必要的逐文件 `file_size` 读取，并用 `DocumentFragment` 一次性渲染。

### 本轮优化

- `refreshFileList` 增加按目录缓存：同目录切换标签只更新高亮，不再重新请求 `listFolder`；打开侧栏时强制刷新。
- 宿主 `listFolder` 不再为列表项读取文件大小；前端一次性插入列表片段。
- 音频会话命名线程设置为低于普通优先级；测试可用 `SHIROVIEW_TEST_DISABLE_AUDIO_BRANDING=1` 关闭。
- 文件列表侧栏保持默认关闭（新偏好键），可用标签栏文件夹按钮、“查看 → 文件列表”或 `Ctrl+Shift+E` 打开。

### 验证

- 文件列表 **12/12**：见 `verification/video-round15/filelist.log`。
- 视频性能与恢复 **12/12**：见 `verification/video-round15/perf-current.log`（9 秒 1080p 直放 0/315 丢帧，无停顿）。
- 播放性能审计：见 `verification/video-round15/perf-audit.log`、`perf-installed.log`、`perf-latest.log`、`perf-sidebar-playback.log`。
- 未执行真实管理员覆盖安装以更新本机已安装旧版本；需要更新时请运行最新 `ShiroView-0.6.0-Setup.exe`。

### 后续确认

如果更新到最新构建后仍觉得某个具体视频播放慢，请提供该视频的格式/编码/分辨率（例如 MP4/H.264、HEVC、AVI、HLS、4K）以及是否打开了文件列表；这能区分是解码能力、首次转码还是界面列表开销。


## 第二十轮：全部模式下的子文件夹树（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 调整

- `listFolder` 同时返回子文件夹和文件；文件夹排在文件前，文件夹与文件均按 `StrCmpLogicalW` 自然排序；文件夹项 `kind = "folder"`。
- “全部”显示文件夹树：根目录子文件夹行带展开箭头，点击后通过同一 `listFolder` 命令懒加载子项，再点击收起；子文件夹内继续递归展示；子项有独立缓存，不重复请求已加载目录。
- “同类型”保持根目录可预览文件的筛选逻辑，**不显示子文件夹**（也不展开子项），保留用户当前类型浏览方式。
- 文件列表仍默认关闭；打开方式、缓存与默认设置保持第十九轮行为。当前目录切换后树状态重置。

### 验证

- 文件侧栏测试 **13/13**：见 `verification/video-round15/filelist.log`（全部模式显示 `subfolder` 且位于文件前；点击后懒加载出 `sub-photo.png`；同类型仍只显示 `1 / 2 / 10` 三张图片；其余默认关闭、9 个文件、图标、点击打开、快捷键显隐均通过）。
- 截图：`out/file-sidebar.png`。

### 已知限制

- 树只在当前文件所在目录下展开；点击子文件夹中的文件后，文件列表根目录会切换到该文件所在目录。
- 同类型不扫描子文件夹；需要跨文件夹浏览时请使用“全部”。


## 第二十一轮：Release README 与宣传截图（0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 更新

- `README.md` / `README.zh.md` 增加独立的 **Video Playback / 视频播放** 章节，覆盖直接播放格式、FFmpeg 兼容转码与缓存、HLS、播放快捷键、上下集、真全屏、暂停后缩略图、缓冲恢复、音量合成器会话名、格式边界、FFmpeg 4.1 GPLv3 与 hls.js Apache-2.0。
- 明确写入：超分辨率与帧插值未实现，不提供无效开关；HLS 不显示悬停缩略图；HEVC/HDR/高分辨率依赖 WebView2 和系统解码器。
- 截图章节新增真实应用截图：`docs/screenshots/video.jpg`（视频播放和控制栏）与 `docs/screenshots/file-list.jpg`（左侧文件树、子文件夹展开和“同类型/全部”筛选）。
- 安装章节补充 0.6.0 原地更新行为和完成页“默认应用设置”默认不勾选。
- README 体积描述与最新安装包（约 26.2 MiB 安装包 / 约 61.5 MiB FFmpeg 二进制）对齐。

### 验证

- README 中的视频/文件列表截图路径存在，截图来自真实应用窗口。
- 安装包重新构建后仍通过 10/10 安装器静态检查。
- 视频主流程、文件列表树、播放性能回归沿用第十九/二十轮日志。

### 证据

- `README.md`、`README.zh.md`
- `docs/screenshots/video.jpg`、`docs/screenshots/file-list.jpg`
- 发布安装包：`out/installer/ShiroView-0.6.0-Setup.exe`


## 第二十二轮：第三方许可内嵌 exe（0.6.0，2027-01-01）

> 后续第二十三轮改为不随包分发 FFmpeg；本节关于 FFmpeg 的内嵌许可/源码提供事项仅保留为历史记录，当前发布包不再包含 FFmpeg 二进制。

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 调整

- `src/ShiroView.rc` 新增 `RCDATA` 资源：`THIRD_PARTY_NOTICES.md`、MIT `LICENSE`、FFmpeg GPLv3 许可与源码说明、hls.js Apache-2.0、WebView2 SDK 许可与声明、epub.js BSD-2-Clause、localforage Apache-2.0、Inno Setup 许可。
- 宿主新增 `getLicenses` 命令，读取 exe 资源文本并返回；前端“帮助 → 第三方许可”打开可分节展开的许可窗口，支持滚动查看。
- `THIRD_PARTY_NOTICES.md` 说明这些文本同时内嵌于 exe；README 中英文补充“内嵌第三方许可”。
- 许可窗口截图：`out/licenses.png`。

### 验证

- `verification/scripts/test-licenses-round22.mjs` **7/7**：帮助菜单显示“第三方许可”；窗口打开并列出 10 个许可/声明章节；首个第三方声明展开；窗口文本包含 GPLv3、Apache-2.0、MIT 以及 FFmpeg 4.1 源码说明。
- 许可窗口无页面错误。

### 仍需人工满足的合规项

- GPLv3 要求分发 FFmpeg 二进制时提供对应源码或有效书面要约；内嵌许可文本不能替代该义务。当前发布包通过 `third_party/ffmpeg/NOTICE.md` 标明上游源码来源，正式发布时应确保源码可获取或提供书面要约。
- 内嵌许可是开源合规措施，不构成法律意见；正式发布前建议按实际分发范围复核。


## 第二十三轮：发布包移除 FFmpeg（B 方案，0.6.0，2027-01-01）

被测分支：`feat/video-player`，版本保持 `0.6.0`。

### 调整

- `build.ps1` 不再复制 FFmpeg，并删除开发输出中的旧 `ffmpeg.exe`；安装包与便携包不包含 `ffmpeg.exe`。
- 安装器移除 `out\x64\Release\ffmpeg.exe` 和 `third_party\ffmpeg` 的打包项。
- exe 移除 FFmpeg GPLv3 许可资源和 FFmpeg 源码声明资源；应用仍支持直接播放、HLS、缩略图、全屏、上下集等全部视频功能。
- `FfmpegPath()` 查找顺序：`SHIROVIEW_FFMPEG`（文件或目录）→ `ShiroView.exe` 同目录 `ffmpeg.exe` → `PATH` 中的 `ffmpeg.exe`。
- AVI/WMV/FLV/MPG 等格式在未找到 FFmpeg 时显示明确提示；视频错误区新增“下载 FFmpeg”按钮（打开 ffmpeg.org 下载页），保留“用系统播放器打开”。
- README、开发文档、`THIRD_PARTY_NOTICES.md` 均改为“FFmpeg 不随包分发，用户可自行安装”；移除 `third_party/ffmpeg`。
- 许可窗口仍保留 MIT、hls.js、WebView2、epub.js、localforage、Inno Setup 等 8 个章节。

### 验证

- 视频主流程 **31/31**：在测试环境通过 `SHIROVIEW_FFMPEG` 指向外部 FFmpeg，保证 AVI 兼容转码回归仍覆盖；视频直接播放、HLS、fullscreen 等通过。
- 兼容回退 **10/10**：外部 FFmpeg 转码正常。
- 缺少 FFmpeg 提示 **4/4**：AVI 显示安装/路径提示，“下载 FFmpeg”和“系统播放器”可用，无页面错误；见 `verification/video-round15/no-ffmpeg.log`。
- PATH 检测 **2/2**：只将外部 FFmpeg 所在目录加入 `PATH`，AVI 成功转码并播放；见 `verification/video-round15/ffmpeg-path.log`。
- 直接播放性能 **12/12**：无随包 FFmpeg 时 1080p 直接播放、恢复流程通过；见 `verification/video-round15/perf-current.log`。
- 许可窗口 **6/6**：8 个章节；不再包含 GPLv3 文本，Apache/MIT 仍保留；见 `verification/video-round15/licenses.log`。
- 安装器静态检查 **11/11**：安装器不包含 FFmpeg；安装包约 10.91 MiB，便携 ZIP 约 9.38 MiB；便携 ZIP 已确认不含 `ffmpeg.exe` 与 `third_party/ffmpeg`。
- 开发输出中 `out\x64\Release\ffmpeg.exe` 已不存在。

### 合规结论

当前 ShiroView 发布包不再分发 FFmpeg 二进制，因此 ShiroView 发布本身不再触发 FFmpeg 的 GPLv3 对应源码提供义务。用户自行安装的 FFmpeg 由其安装者/分发者按 FFmpeg 许可证处理；应用只调用用户环境中的可执行文件。

### 已知影响

- AVI、WMV、FLV、MPG/OGV 等需要兼容转码的格式不再是开箱即用；用户可在安装 FFmpeg 后使用。
- 直接播放的现代格式和 HLS 不受影响。
- 开发者首次 `pnpm install` 仍会拉取测试用的 FFmpeg devDependency；它不进入发布包。


## 第二十四轮：发布前合规与仓库卫生审计（0.6.0，2027-01-01）

被测分支：`feat/video-player`。本轮只做审计、文档与素材整理，不改变应用行为。

### 检查项与处理

- **GPL/FFmpeg**：发布包不携带 `ffmpeg.exe`、`third_party/ffmpeg` 或 FFmpeg 许可/源码资源；应用只检测用户自行安装的 FFmpeg。ShiroView 发布本身不再触发 FFmpeg GPLv3 源码提供义务。
- **第三方许可**：补齐 ISC 与 Zlib 许可文本、CodeMirror 辅助包版权行，以及 epub.js 运行时依赖的版权声明；`THIRD_PARTY_NOTICES.md` 继续内嵌在 exe。
- **素材来源**：README 的 `video.jpg` / `file-list.jpg` 改用自生成的 Mandelbrot 演示视频和自生成 SVG 图片（`verification/workspace/release-shots-safe`）；不再使用来源不明的第三人视频画面。测试媒体位于被忽略的 `verification/`，不进入仓库或发布包。
- **仓库卫生**：`.gitignore` 新增本地视频/日志/崩溃/编译中间文件规则；`out/`、`verification/`、`packages/`、`src/web/node_modules/`、`src/web/dist/` 继续忽略；发布包和许可证目录保留在源码树。
- **路径脱敏**：修正 `docs/verification.md` 中的本机 `outd` 路径笔误。
- **发布说明**：新增 `docs/release-notes-0.6.0.md`。

### 验证

- 许可窗口 **6/6**（8 个章节，无 GPLv3 文本）；日志 `verification/video-round15/licenses.log`。
- 视频主流程 **31/31**（外部 FFmpeg 回归）、兼容回退 **10/10**、缺少 FFmpeg **4/4**、PATH 检测 **2/2**、直接播放性能 **12/12**。
- 安装器静态检查 **11/11**；安装包约 10.68 MiB，便携 ZIP 约 9.16 MiB；便携 ZIP 与安装器均无 FFmpeg。
- `git status` 仅包含本次源码/文档/截图变更；未跟踪的测试媒体和日志均位于已忽略目录。

### 残余说明

本审计是工程层面的发布前检查，不构成法律意见。运行时第三方组件均为 MIT / BSD-2-Clause / Apache-2.0 / ISC / Zlib（以及 Microsoft WebView2 SDK 与 Inno Setup 各自条款）；第三方许可/版权文本已随 exe 和发布包保留。正式商业分发前如需更严格审查，建议由发布者按实际分发范围复核。


## 第二十五轮：Markdown 相对链接跳转（0.6.0，2027-01-01）

被测分支：`feat/video-player`。问题现场：README 顶部的 `<a href="README.zh.md">简体中文</a>` 点击后仍停留在 `README.md`；复现日志 `verification/video-round15/markdown-links-before.log`。

### 调整

- `ShiroEditor` 将外部链接回调扩展为 `openLink`；实时预览中的普通 Markdown 链接单次点击即可打开，源码模式保留 Ctrl/Cmd+点击。
- `openMarkdownLink` 以当前文件目录为基准解析相对路径（支持 `../`、`./`、空格/百分号编码），本地文件通过宿主 `openPath` 打开；HTTP(S)/mailto 交给系统；同时支持 `#` 标题锚点的近似滚动。
- Markdown 表格链接和原始 HTML `<a>` 的渲染结果写入 `data-href`；表格 widget 允许鼠标事件进入编辑器，因此表格内链接也可点击；HTML 片段继续支持。
- 增加链接指针样式；README、开发文档、Release notes 同步说明。

### 验证

- `test-markdown-links-round25.mjs` **2/2**：README 顶部“简体中文”跳转到 `README.zh.md`，无页面错误；日志 `verification/video-round15/markdown-links.log`。
- `test-markdown-links-fixture-round25.mjs` **4/4**：表格链接跳转 `THIRD_PARTY_NOTICES.md`、普通 Markdown 相对链接跳转 `README.md`、原始 HTML 锚点跳转 `README.zh.md`，无页面错误；日志 `verification/video-round15/markdown-links-fixture.log`。

### 未覆盖

- 页内锚点采用标题文本近似匹配，尚未按 GitHub 的精确 slug 规则处理重复标题和复杂标点。
- 相对链接仅对已保存的本地文件生效；未保存文档会提示先保存。
