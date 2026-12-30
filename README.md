<div align="center">

<img src="docs/icon.png" alt="ShiroView" width="112">

# ShiroView

**一款启动迅速、界面简洁的 Windows 文件查看与编辑工具。**

像 Sublime Text 一样轻快 · 像 Typora 一样编辑 Markdown · 打开文件就能看、就能改

![Platform](https://img.shields.io/badge/Platform-Windows%20x64-blue)
![Language](https://img.shields.io/badge/Language-C%2B%2B20-blue)
![UI](https://img.shields.io/badge/UI-Win32%20%2B%20WebView2-purple)
![Editor](https://img.shields.io/badge/Editor-CodeMirror%206-5b8def)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

---

## 界面预览

| 欢迎界面 | Markdown 实时预览 |
| --- | --- |
| ![欢迎界面](docs/screenshots/welcome.png) | ![Markdown 实时预览](docs/screenshots/markdown-live.png) |
| **Markdown 代码块与表格（本次修复）** | **Markdown 源码模式** |
| ![Markdown 代码块与表格](docs/screenshots/markdown-blocks.png) | ![Markdown 源码模式](docs/screenshots/markdown-source.png) |
| **普通代码编辑** | **浅色主题** |
| ![代码编辑](docs/screenshots/code.png) | ![浅色主题](docs/screenshots/light.png) |
| **图片预览** | **HTML README（ShiroLauncher）** |
| ![图片预览](docs/screenshots/image.png) | ![HTML README](docs/screenshots/html-readme.png) |

除 ShiroLauncher README 截图外，其余截图来自本仓库 `samples/` 中文件在真实应用窗口中的渲染结果；更多截图见 [docs/screenshots/](docs/screenshots/)。

## 核心功能

### Markdown 双模式

- Markdown 文件默认进入**实时预览**，也可以随时通过状态栏或 `Ctrl+Shift+M` 切换到**源码模式**。
- 两种模式操作的是**同一份 Markdown 源码**：实时预览只隐藏标记并排版内容，光标所在行仍显示原始标记，方便直接编辑。
- 切换模式不会重建文档，因此光标、编辑状态和撤销历史可以保留。
- 保存时直接写回原始源码，不会经过 Markdown AST 重新序列化；无关内容、空行、列表标记、引用写法等不会被重排。
- 实时预览覆盖常用 GFM 语法：标题、粗体、斜体、删除线、行内代码、链接、图片、引用、无序/有序列表、任务列表、围栏代码块、表格、分割线；支持点击任务复选框，支持相对路径本地图片。
- 围栏代码块显示为代码卡片：按语言语法高亮；可直接选择文本，也可点击“复制”复制围栏内的代码（不包含围栏标记）；点击“编辑”回到原始 Markdown 源码。未识别的语言仍可复制和编辑。
- 表格显示为真正的表格：支持表头、列对齐，以及单元格内的粗体、斜体、删除线、行内代码和链接文本；点击“编辑”回到原始 Markdown 表格。
- 围栏代码块支持 TS/JS、JSX/TSX、JSON、YAML、TOML、Python、Rust、C/C++、CSS、HTML/XML/SVG、Bash/Shell、PowerShell、Java、C#、Kotlin、Scala、Swift、Go、SQL、Ruby、Dockerfile、Diff、Lua、R 等语言。
- 原始 HTML：渲染 README 中常见的 `<div align="center">` / `</div>` 居中容器、`<p>`、`<a>`、`<img>`（支持 `width`/`height`/`alt`）以及 `<b>` / `<strong>` / `<em>` / `<u>` / `<s>` / `<del>` / `<code>` / `<kbd>` / `<mark>` / `<sup>` / `<sub>` 等行内标签。
- HTML `<img>` 使用与 Markdown 图片相同的相对路径、远程 URL 与本地 `/doc/` 解析，支持 `width`/`height`；加载失败时显示 `alt` 文本。Markdown 行内图片（例如徽章）使用行内布局，不再显示重复的 `alt` caption。
- 所有原始 HTML 均经安全 allowlist 处理：不执行脚本，不保留 `on*` 事件属性、`style`、`iframe` 等危险内容；未支持的块标签会展开其子内容而不是显示原始标签。
- 大纲、字数统计、Markdown 模式切换、自动换行。

> 说明：实时预览仍然是“同一份源码上的排版层”。代码块和表格通过“编辑”按钮回到源码编辑，表格暂未实现逐单元格直接编辑；代码块和表格的块级渲染针对顶层块，嵌套在引用或列表中的块会回退到源码样式。

### 通用文本与代码编辑

- 自动识别语言与文件类型：
  - Markdown：`.md`、`.markdown`、`.mdown`、`.mkd`、`.mdx`
  - JSON / YAML / TOML
  - JavaScript / TypeScript / JSX / TSX
  - Python / Rust / C / C++
  - HTML / CSS / XML / SVG（SVG 作为可编辑标记文本打开）
  - 普通文本：TXT、LOG 及未知扩展名
- 语法高亮、行号、代码折叠、缩进、括号匹配、括号自动闭合、基础自动补全。
- 基于 CodeMirror 的查找与替换，支持区分大小写、正则、全词匹配。
- 多标签页、标签未保存指示、`Ctrl+Tab` 切换、关闭前未保存确认。
- 深色 / 浅色主题、字号调节、自动换行切换、状态栏光标位置与字符/字数统计。
- 右键上下文菜单（撤销、重做、剪切、复制、粘贴、全选、查找、替换）。

### 文件与编码

- 自动识别 UTF-8、UTF-8 BOM、UTF-16 LE、UTF-16 BE、GB18030 / 系统 ANSI 回退。
- 状态栏可查看当前编码与换行符，并手动切换保存编码或换行符（UTF-8 / UTF-8 BOM / UTF-16 LE / UTF-16 BE / GB18030；CRLF / LF / CR）。
- 保存时保留原编码、BOM 与换行风格；写入使用“临时文件 + 原子替换”，避免写入失败时破坏原文件。
- 超过当前编码可表示范围的字符会提示，并支持一键改用 UTF-8 保存。
- 图片预览：PNG、JPG/JPEG、WebP、GIF、BMP、ICO、AVIF；支持适应窗口、1:1、缩放。
- 遇到 PDF 或二进制文件时给出明确提示，可选择交给系统默认程序打开，不会崩溃或误当文本加载。

### 轻量界面

- 原生 Win32 窗口 + WebView2 渲染，冷启动窗口先出现，前端打包为单个内嵌 HTML。
- 无默认侧边栏和文件树；大纲面板按需显示。
- 自绘标题栏、紧凑标签栏、底部状态栏、主题切换与窗口控制。
- 应用图标延续 Shiro 系列的白发角色视觉；原图与处理后的图标见 [docs/icon-source.png](docs/icon-source.png) 与 [docs/icon.png](docs/icon.png)。

## 支持范围与当前边界

| 能力 | 状态 |
| --- | --- |
| Markdown 实时预览 / 源码双模式 | ✅ 已实现 |
| Markdown 代码块卡片（高亮、复制、编辑） | ✅ 已实现 |
| Markdown 表格渲染（表头、对齐、行内格式） | ✅ 已实现；编辑需回到源码 |
| Markdown 原始 HTML（居中容器、行内格式、HTML 图片） | ✅ 已实现（安全 allowlist 清洗） |
| TXT / LOG / 常见代码与配置文件 | ✅ 已实现 |
| 查找替换、行号、折叠、多标签 | ✅ 已实现 |
| UTF-8 / UTF-16 / GB18030 编码识别与保存 | ✅ 已按字节级用例验证 |
| 图片预览（PNG/JPG/WebP/GIF 等） | ✅ 已实现 |
| 大纲、主题、字号、自动换行 | ✅ 已实现 |
| Windows 安装包、文件关联注册、卸载 | ✅ 已提供（Inno Setup 7） |
| PDF 预览 | ⏳ 规划中，目前提示后用系统程序打开 |
| CSV / Office / 音视频 | ⏳ 未实现 |
| 文件树 / 工作区 | ⏳ 当前不做，保持简洁 |
| 拖放打开文件、外部文件变更监听 | ⏳ 未实现 |
| 多窗口 | ⏳ 当前为单窗口多标签 |

其他边界：

- 文本文件上限 32 MB，图片文件上限 64 MB（避免大文件拖慢启动，后续可按需调整）。
- 混合换行文件会按最多的换行风格归一化保存；常见单风格文件（全部 CRLF 或全部 LF）按原样保留。
- 实时预览是“源码上的排版层”，不是完整的 Markdown AST 编辑器；脚注、数学公式不会做特殊渲染，原始 HTML 仅安全渲染常见子集，`<table>`、`<details>` 等复杂 HTML 块不会完整还原。
- 多行原始 HTML 块（行间没有空行分隔的 `<details>`、`<table>` 等）目前仍按源码显示；常见单行 HTML 标签、`<div align="...">` 容器和 `<img>` 已渲染。
- 实时预览中的纯 `<div>` / `</div>` 容器标签行始终隐藏（不随光标显示源码），修改容器标签请切换到源码模式；`<img>`、`<p>` 等其他原始 HTML 行在被选中/点击时会恢复原始标签便于编辑。
- 原始 HTML 的 `<a>` 当前只显示链接文本与 `title`，不触发页面跳转；`<script>`、`<style>`、`on*` 事件属性、`iframe` 等会被清洗。
- 代码块与表格的块级渲染目前只处理顶层块；嵌套在引用或列表容器内的代码块/表格回退为源码样式显示，内容不丢失。
- 代码块/表格卡片预扫描上限为 4 MB 文档；超过上限后回退为源码样式（仍可正常编辑；行内 Markdown 装饰继续生效）。
- 表格暂不支持在卡片内直接修改单元格；点击卡片上的“编辑”或切换到源码模式即可修改。
- 没有外部变更监控：文件在别的程序中被修改时，ShiroView 不会自动合并或提示。
- 应用自身不包含遥测，也不会上传文件内容；如果 Markdown 中包含 `http(s)` 远程图片，WebView2 会按浏览器行为加载它们。

## 快速开始

仓库包含可直接打开的示例文件：

- [samples/README.md](samples/README.md) — Markdown 示例（标题、任务、引用、代码块、表格、图片、链接）
- [samples/config.json](samples/config.json) — JSON
- [samples/view-mode.ts](samples/view-mode.ts) — TypeScript
- [samples/tab-model.cpp](samples/tab-model.cpp) — C++
- [samples/banner.png](samples/banner.png) — 图片预览示例

构建完成后运行：

```powershell
.\out\x64\Release\ShiroView.exe
```

也可以直接带文件启动：

```powershell
.\out\x64\Release\ShiroView.exe .\samples\README.md .\samples\config.json
```

### 安装（推荐）

运行构建生成的安装包即可（使用 Inno Setup 7 构建）：

```powershell
.\out\installer\ShiroView-0.1.0-Setup.exe
```

- 默认安装到当前用户的 `%LOCALAPPDATA%\Programs\ShiroView`，不需要管理员权限；创建开始菜单快捷方式和卸载项。
- 可选任务：创建桌面快捷方式；在“打开方式”和 Windows 默认应用列表中注册 ShiroView；在文件右键菜单中添加“用 ShiroView 打开”（Windows 11 位于“显示更多选项”）。
- 安装器不会静默篡改系统默认应用。安装完成页可打开 Windows“默认应用”设置，在列表中选择 ShiroView 后设置 `.md` 等扩展名的默认程序；也可以随时通过 ShiroView 的“帮助 → 默认应用设置…”或开始菜单中的“ShiroView 默认应用设置”重新打开。
- 卸载请在 Windows 设置 → 应用 → 已安装的应用中卸载 ShiroView，或运行安装目录下的 `unins000.exe`。应用设置（主题、字号、最近文件）位于 `%LOCALAPPDATA%\ShiroView`，卸载时默认保留。
- 安装包当前未做代码签名，Windows SmartScreen 可能显示“未知发布者”；需要代码签名证书才能消除该提示。

## 构建

### 环境要求

- Windows 10 / 11 x64
- Microsoft Edge WebView2 Runtime（Windows 10/11 通常已内置）
- Visual Studio 2026（项目使用 `PlatformToolset v145`、Windows SDK `10.0.26100.0`）
  - 如使用 Visual Studio 2022，请在 [src/ShiroView.vcxproj](src/ShiroView.vcxproj) 中把平台工具集改为 `v143`，并选择本机已安装的 Windows SDK
  - 安装“使用 C++ 的桌面开发”工作负载
- Node.js 20+ 与 pnpm（仅在重新构建前端时需要）
- Inno Setup 7（仅在构建安装包时需要；已测试 7.1.1，`ISCC.exe` 默认安装位置或 `-IsccPath` 指定路径）
- Git Bash / PowerShell 均可用于运行构建脚本

### 一键构建

只构建应用：

```powershell
.\build.ps1 -Configuration Release
```

同时构建 Windows 安装包：

```powershell
.\build.ps1 -Configuration Release -Installer
```

脚本会依次：

1. 检查 `packages/Microsoft.Web.WebView2.1.0.4402.50/`，缺失时自动从 NuGet 下载 WebView2 SDK；
2. 运行 `pnpm install --frozen-lockfile` 与 `pnpm run build`，把编辑器打成单文件前端的 `src/web/dist/index.html`；
3. 调用 MSBuild 构建 `src/ShiroView.vcxproj`，把前端和图标嵌入资源；
4. 输出：`out\x64\Release\ShiroView.exe`；
5. 指定 `-Installer` 时，调用 Inno Setup 编译 [installer/ShiroView.iss](installer/ShiroView.iss)，输出 `out\installer\ShiroView-0.1.0-Setup.exe`。

可选参数：

- `-Configuration Debug`（安装包仅支持 Release）
- `-SkipWeb`：复用已经生成的 `src/web/dist/index.html`
- `-SkipBootstrap`：禁止自动下载 WebView2 SDK
- `-Installer`：同时生成 Windows 安装包
- `-IsccPath <path>`：指定 Inno Setup 的 `ISCC.exe`
- 调试 WebView2 可设置环境变量 `SHIROVIEW_DEBUG_PORT=9333`，应用会开启本地 CDP 端口，便于自动化验证

重新生成图标（需要 `docs/icon-source.png`）：

```powershell
cd src\web
pnpm run icon
```

## 常用快捷键

| 操作 | 快捷键 |
| --- | --- |
| 新建 Markdown / 新建纯文本 | `Ctrl+N` / `Ctrl+Alt+N` |
| 打开文件 | `Ctrl+O` |
| 保存 / 另存为 | `Ctrl+S` / `Ctrl+Shift+S` |
| 关闭标签页 | `Ctrl+W` |
| 切换标签页 | `Ctrl+Tab` / `Ctrl+Shift+Tab` |
| 撤销 / 重做 | `Ctrl+Z` / `Ctrl+Y` |
| 查找 / 替换 | `Ctrl+F` / `Ctrl+H` |
| 实时预览 / 源码模式 | `Ctrl+Shift+M` |
| 自动换行 | `Alt+Z` |
| 显示 / 隐藏大纲 | `Ctrl+Shift+O` |
| 切换主题 | `Ctrl+Shift+T` |
| 字号增大 / 减小 / 重置 | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` |
| 快捷键一览 | `F1` |

## 设计说明

### 技术栈

- **原生层**：C++20 / Win32 / WebView2 SDK
  - 窗口、标题栏、系统对话框、WebView2 宿主
  - 文件读取、编码探测与转换、原子保存
  - 通过 `WebResourceRequested` 提供内嵌 HTML 与 Markdown 相对路径图片
  - 单窗口、多标签、无外部进程通信
- **前端**：TypeScript + Vite + CodeMirror 6
  - 每个标签持有独立 `EditorView`，切换标签不丢失撤销状态
  - Markdown 实时预览通过 CodeMirror `StateField` 块级装饰（代码卡片/表格）与 `ViewPlugin` 行内装饰实现
  - 单文件内嵌产物约 1.20 MB，前端无独立运行时，直接复用系统 WebView2

### 为什么 Markdown 双模式不会重排格式

实时预览和源码模式共用同一个 CodeMirror 文档。所谓“所见即所得”不是把 Markdown 解析成 HTML 再反向序列化，而是：

1. 用 Markdown 语法树定位标题、强调、链接、代码块、任务列表等节点；
2. 用替换装饰隐藏当前光标行之外的标记符号，用行/文本装饰添加排版样式；
3. 顶层围栏代码块和表格由 `StateField` 临时渲染为代码卡片/真实表格，点击“编辑”或把光标移入原始范围后自动恢复 Markdown 源码；
4. 保存时直接取当前文档文本写回文件。

因此保存路径上不存在 Markdown → HTML → Markdown 的往返，列表符号、缩进、空行、引用 `>` 的写法等都不会被重排。实现在 [src/web/src/markdownLive.ts](src/web/src/markdownLive.ts)。

### 编码与保存

- 读取时检测 BOM、严格 UTF-8、UTF-16，再回退到系统 ANSI 代码页（CP936 环境下按 GB18030 处理）。
- 内部编辑器文档统一为 UTF-16 JS 字符串 + LF 换行；保存时按标签的编码、BOM、换行设置重新编码。
- 写入使用同目录临时文件、`FlushFileBuffers` 和 `MoveFileExW(REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`。

相关源码：[src/FileService.cpp](src/FileService.cpp)、[src/main.cpp](src/main.cpp)。

## 目录结构

```text
ShiroView/
├─ src/
│  ├─ main.cpp              # Win32 窗口、WebView2 宿主、消息桥与文件操作调度
│  ├─ FileService.cpp/.h    # 编码探测、转换、原子保存
│  ├─ ShiroView.rc / .ico   # 图标与内嵌前端资源
│  ├─ ShiroView.vcxproj
│  └─ web/
│     ├─ src/
│     │  ├─ main.ts         # 应用状态、标签、菜单、状态栏、模态、最近文件
│     │  ├─ editor.ts       # CodeMirror 配置与双模式切换
│     │  ├─ markdownLive.ts # Markdown 实时预览装饰
│     │  ├─ languages.ts    # 语言识别与语法支持
│     │  ├─ theme.ts        # 高亮与编辑器主题
│     │  └─ styles.css      # 界面主题与排版
│     ├─ scripts/generate-icon.mjs
│     └─ package.json
├─ installer/ShiroView.iss  # Inno Setup Windows 安装包脚本
├─ samples/                 # 可直接打开的示例文件
├─ docs/                    # 图标、截图与验证记录
├─ third_party/             # WebView2 与 Inno Setup 许可全文
├─ build.ps1
├─ ShiroView.sln
├─ THIRD_PARTY_NOTICES.md
└─ LICENSE
```

## 验证记录

详细验证过程、环境、结果与残留风险见 [docs/verification.md](docs/verification.md)。

最新一轮（Markdown 原始 HTML 与图片）验证结果：

- `ShiroLauncher/README.zh.md` 在真实应用中的渲染验证 **19/19** 通过：HTML 容器/标签不再显示为源码，内容居中，8 张本地 HTML 图片（图标 + 7 张截图）全部加载并按 `width` 显示，4 张 Markdown 徽章作为无 caption 的行内图片加载成功；点击 HTML 图片可恢复源标签编辑，回到源码/实时预览均正确。
- HTML 行内标签与安全清洗 **13/13** 通过：粗体、斜体、下划线、删除线、行内代码、链接文本正确显示；`<script>` 不执行，`on*` 事件属性、`javascript:` 链接和脚本/样式标签被清洗。
- 独立 Markdown 图片与 ShiroView README 渲染 **6/6** 通过：独立图片保留块级展示与 caption；ShiroView README 的 HTML 图标与居中布局正常。
- 14 组全量回归（上一轮 9 组旧回归 + 代码块/表格 56 条 + 原始 HTML 32 条）**173/173** 通过；加上独立图片用例，本轮共 **179** 条断言通过。
- 安装包重建并复测：最终安装包约 7.1 MB；静默安装后安装目录中的 README、验证记录、HTML 截图均为最新版本，安装后的 exe 与 Release SHA-256 一致；49 个 `SupportedTypes`、49 个默认应用映射和安装后的启动均正常；静默卸载后目录与注册项清理干净。

上一轮（代码块/表格与安装包）验证结果：

- 新增 Markdown 断言 **56/56** 通过：
  - 代码块卡片、一键复制、语法高亮、文本可选、编辑与撤销、模式切换 23/23；
  - 13 种围栏语言（bash、java、csharp、go、sql、powershell、yaml、dockerfile、diff、kotlin、swift、ruby、lua）全部生成高亮 token 29/29；
  - 在卡片“编辑”中实际输入、点击退出并撤销 4/4。
- 原有 9 组回归（Markdown 字节级保存、UTF-16/GB18030、查找替换、菜单、关闭流程、`WM_CLOSE`、PDF/二进制降级、语言重识别、剪贴板）**85/85** 通过。
- 复制按钮复制的代码经 Windows 剪贴板核对，结果为围栏内代码（不含 ```）。
- 安装包：完整执行 `build.ps1 -Configuration Release -Installer` 成功；静默安装到 `%LOCALAPPDATA%\Programs\ShiroView`，开始菜单/桌面快捷方式创建成功；安装后的 exe 与构建产物 SHA-256 一致，可正常打开示例文件。
- Windows 集成：安装后 49 个扩展名进入 `Applications\ShiroView.exe\SupportedTypes` 与默认应用 `Capabilities\FileAssociations`，ProgID、右键菜单、App Paths、卸载项均存在；在 Windows“默认应用”列表中已出现 ShiroView（`ShiroView.exe --open-default-apps` 实际打开设置页并截图确认）。
- 卸载：静默卸载后安装目录、桌面/开始菜单快捷方式、ProgID、Applications、Capabilities、右键菜单、App Paths、`RegisteredApplications` 项和卸载项全部移除；未影响其它应用快捷方式。

启动耗时（首轮自动化测量，含 Playwright/CDP 连接开销）：从进程启动到编辑器可用约 **0.9 秒**（冷、热用户数据目录均低于 1 秒）。

未完全自动化验证的部分：原生“另存为 / 打开”文件对话框内的路径选择、标题栏拖拽/双击最大化的真实鼠标手感、原生边缘拖拽缩放、多显示器混合 DPI 下的窗口位置恢复、Windows“打开方式”选择框中的候选逐项核对、安装包图形向导逐页点击、把 ShiroView 手动设为 `.md` 默认程序的最终用户确认。这些逻辑已实现或已注册，但需要在真实桌面交互中人工复核。

## 后续方向

- PDF 预览（优先）
- Markdown 表格单元格内直接编辑、嵌套在引用/列表中的块级渲染
- 多行原始 HTML 块、`<details>` / `<table>` 等复杂 HTML 布局与 HTML 链接点击导航
- 文件树 / 大纲增强、外部文件变更提示
- 拖放打开文件、更多编码选择（如 Big5、Shift_JIS、EUC-KR）
- CSV / Office / 音视频按需扩展
- 与 ShiroLauncher、ShiroAgent 的联动（先保持 ShiroView 独立完整）

## 许可证

项目采用 [MIT License](LICENSE)。第三方组件与许可全文见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
