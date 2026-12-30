# ShiroView 开发与构建说明

[README](../README.md) 只保留产品概览，本文记录构建、安装包、架构、快捷键和已知边界。验证过程与结果见 [verification.md](verification.md)。

## 环境要求

- Windows 10 / 11 x64
- Microsoft Edge WebView2 Runtime（Windows 10/11 通常已内置）
- Visual Studio 2026（项目使用 `PlatformToolset v145`、Windows SDK `10.0.26100.0`）
  - 使用 Visual Studio 2022 时，在 [ShiroView.vcxproj](../src/ShiroView.vcxproj) 中把平台工具集改为 `v143`，并选择本机已安装的 Windows SDK
  - 需要“使用 C++ 的桌面开发”工作负载
- Node.js 20+ 与 pnpm（重新构建前端时需要）
- Inno Setup 7（构建安装包时需要；已测试 7.1.1）
- 安装/卸载 ShiroView 需要管理员权限；安装后的 ShiroView 本身以普通用户身份运行
- Git Bash 或 PowerShell 均可运行构建脚本

## 构建

只构建应用：

```powershell
.\build.ps1 -Configuration Release
```

同时构建 Windows 安装包：

```powershell
.\build.ps1 -Configuration Release -Installer
```

脚本依次完成：

1. 检查 `packages/Microsoft.Web.WebView2.1.0.4402.50/`，缺失时从 NuGet 下载 WebView2 SDK；
2. 运行 `pnpm install --frozen-lockfile` 与 `pnpm run build`，生成 `src/web/dist/index.html`；
3. 调用 MSBuild 构建 `src/ShiroView.vcxproj`，把前端和应用图标嵌入资源；
4. 调用 MSBuild 构建 `src/ShiroViewIcon.vcxproj`，生成资源管理器图标处理器；
5. 输出 `out\x64\Release\ShiroView.exe` 与 `out\x64\Release\ShiroViewIcon.dll`；
6. 指定 `-Installer` 时调用 Inno Setup 编译 `installer/ShiroView.iss`，输出 `out\installer\ShiroView-0.5.2-Setup.exe`。

可选参数：

- `-Configuration Debug`
- `-SkipWeb`：复用已有的 `src/web/dist/index.html`
- `-SkipBootstrap`：禁止自动下载 WebView2 SDK
- `-Installer`：同时生成 Windows 安装包（仅 Release）
- `-IsccPath <path>`：指定 Inno Setup 的 `ISCC.exe`

重新生成应用图标（需要 `docs/icon-source.png`）：

```powershell
cd src\web
pnpm run icon
```

## 安装与 Windows 集成

- 安装程序默认请求管理员权限（UAC），安装到 `C:\Program Files\ShiroView`（`{autopf}\ShiroView`），为所有用户创建开始菜单快捷方式和可选的桌面快捷方式。
- 安装时可选择为所有用户把 ShiroView 加入“打开方式”和默认应用列表，以及添加文件右键菜单“用 ShiroView 打开”；Windows 11 的该右键项位于“显示更多选项”。相关注册表项位于 `HKLM`。
- 选择关联任务时同时安装按版本命名的 `ShiroViewIcon-<版本>.dll` 与 `file-icons\*.ico`，并把 CLSID 的 `InprocServer32` 指向当前版本 DLL；在 `ShiroView.Document` 和 `Applications\ShiroView.exe` 两个既有 ProgID 下注册同一个 IconHandler，因此无需改动用户已选择的默认 ProgID，即可让已由 ShiroView 打开的格式在资源管理器中按类型显示图标。版本化部署避免升级时覆盖 Explorer 已加载的旧 DLL；`CloseApplicationsFilter=*.exe` 使 Restart Manager 只检查正在运行的 `ShiroView.exe`。安装器不静默更改其他应用的文件类型默认关联。
- 安装器不会静默修改默认程序。完成页可打开 Windows“默认应用”设置；应用内“帮助 → 默认应用设置…”和开始菜单“ShiroView 默认应用设置”也会打开同一设置入口，默认文件类型需在设置中确认。安装完成时安装器会以原用户运行 `ie4uinit.exe -show`，尝试刷新 Shell 图标缓存。
- 卸载需要管理员权限，可从 Windows 设置或运行安装目录中的 `unins000.exe`；用户设置位于 `%LOCALAPPDATA%\ShiroView`，卸载时默认保留。
- 安装后的 `ShiroView.exe` 以普通用户权限运行，不默认请求管理员；仅在编辑受保护位置的文本文件时，才需要用户主动选择“以管理员身份运行”。
- 旧版本（默认安装在 `%LOCALAPPDATA%\Programs\ShiroView` 的按用户版本）与新机器级版本使用同一个 AppId；升级前建议先从 Windows 设置卸载旧版本，避免留下两份副本。
- 安装包当前未签名，Windows SmartScreen 可能显示“未知发布者”。

## 运行与调试

```powershell
.\out\x64\Release\ShiroView.exe
.\out\x64\Release\ShiroView.exe .\samples\README.md .\samples\config.json
```

设置环境变量 `SHIROVIEW_DEBUG_PORT=9333` 后，WebView2 会开启本地 CDP 端口，便于自动化验证。设置 `SHIROVIEW_USER_DATA=<目录>` 可把设置、最近文件与 WebView2 用户数据隔离到指定目录，便于测试且不影响正式用户数据。应用也支持 `--open-default-apps` 启动参数，直接打开 Windows 默认应用设置。

## 架构

- **原生层**：C++20 / Win32 / WebView2 SDK。负责窗口、标题栏、系统对话框、文件读取、编码探测与转换、原子保存，以及通过 `WebResourceRequested` 提供内嵌前端、Markdown 相对路径图片、PDF/EPUB 阅读资源和 HTML 预览的本地静态资源。
- **前端**：TypeScript + Vite + CodeMirror 6 + epub.js。每个文本标签页持有独立 `EditorView`；前端打包为单个内嵌 HTML 文件，直接复用系统的 WebView2 运行时。
- **Markdown 双模式**：实时预览和源码模式编辑同一个 CodeMirror 文档。行内元素由 `ViewPlugin` 装饰；顶层代码块与表格由 `StateField` 渲染为 block widget；切换模式只重配 compartment，不重建文档，因此光标和撤销历史保留。
- **保存保真**：保存直接取当前文档文本写回，不做 Markdown → HTML → Markdown 的往返转换。代码卡片、表格和原始 HTML 是显示层，不修改源文本。
- **原始 HTML**：单行 `HTMLBlock` 经 allowlist 清洗后渲染为 DOM；`<div align="...">` 容器通过全文档扫描为内部行应用居中对齐；行内 `HTMLTag` 隐藏并应用对应样式。`<script>`、`<style>`、`<iframe>`、表单控件、`on*` 事件属性和 `style` 会被移除。
- **图片**：Markdown 图片和 HTML `<img>` 共用相对路径、远程 URL 与本地 `/doc/` 解析；支持 HTML `width`/`height`，加载失败显示 `alt` 回退。
- **HTML 预览**：`.html`、`.htm`、`.xhtml` 默认打开网页预览，`Ctrl+Shift+M` 在预览与源码之间切换；预览在独立预览源 `https://preview.shiroview.local` 中运行（宿主通过 `WebResourceRequested` 提供 `/frame` 引导页与 `/doc/` 资源）。父页面用 `postMessage` 把当前编辑器 HTML 交给引导页，由 `document.write` 渲染，因此未保存修改仍可即时预览；iframe 沙箱为 `allow-scripts allow-same-origin`，与主界面源不同，脚本拥有自己的同源 CSS/JS、CSSOM、localStorage 与 ES 模块能力，但不能访问宿主 DOM。预览前解析首个带 `href` 的 `<base>`：绝对 base 保留，相对 base 按真实文件地址重算并注入最前；浏览器“网页另存为”的 `.js.下载` 等资源按内层扩展名提供 MIME。切换回源码会移除 iframe 并停止页面脚本。
- **偏好设置**：`查看 → 偏好设置…`（`Ctrl+,`）统一配置主题、编辑器字体（系统默认/Cascadia Code/JetBrains Mono/Consolas/Courier New）、Markdown 字体（系统默认/衬线/楷体/等宽）、字号（11–24 px）与缩进宽度（自动或 1–8 空格）。设置通过 `localStorage` 持久化，字体由 CSS 变量即时生效，缩进通过 CodeMirror Compartment 即时重配所有已打开编辑器；“恢复默认”重置上述偏好，不删除最近文件、书签、阅读进度或 EPUB 阅读器偏好。
- **PDF 与 EPUB**：宿主把 PDF/EPUB 作为只读文档返回 `/doc/` 资源 URL；PDF 在前端取回为 Blob 后交给 WebView2 内置 PDF 查看器；EPUB 由 epub.js 解析为只读分页阅读器，提供目录、字号（80%–200%）与字体族（默认/衬线/无衬线/楷体/等宽）、纸张/白色/护眼/夜间背景、自动恢复阅读位置、书签（添加/跳转/删除）、侧边与键盘翻页，书内脚本被禁用。EPUB 设置、进度和书签保存在 WebView2 的本地存储中，按文件路径区分书籍。
- **资源管理器图标**：`ShiroViewIcon.dll` 是 Windows Shell IconHandler（`IPersistFile` + `IExtractIconW`），按扩展名/特殊文件名返回同目录 `file-icons\<iconId>.ico`；通过 `ShellEx\IconHandler` 挂到既有 ProgID 上，兼容 `ShiroView.Document` 与 `Applications\ShiroView.exe` 的已有 UserChoice。安装器将其部署为版本化文件名 `ShiroViewIcon-<版本>.dll`，避免升级覆盖 Explorer 正在加载的文件。
- **编码与保存**：读取时检测 BOM、UTF-8、UTF-16 和 ANSI/GB18030 回退；保存时按标签的编码、BOM 和换行设置重新编码，使用同目录临时文件、`FlushFileBuffers` 和 `MoveFileExW(REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`。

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
| 预览 / 源码模式（Markdown、HTML） | `Ctrl+Shift+M` |
| 自动换行 | `Alt+Z` |
| 显示 / 隐藏大纲 | `Ctrl+Shift+O` |
| 切换主题 | `Ctrl+Shift+T` |
| 偏好设置 | `Ctrl+,` |
| 字号增大 / 减小 / 重置 | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` |
| 快捷键一览 | `F1` |

> 图片预览额外支持鼠标滚轮缩放（10%–800%，以指针位置为锚点，缩放时阻止默认滚动）和放大后按住鼠标左键拖动平移；工具栏仍提供适应窗口、1:1、放大与缩小，也可使用滚动条查看周边。

## 支持的文件类型

- **Markdown**：`.md`、`.markdown`、`.mdown`、`.mkd`、`.mdx`、`.mkdn`、`.mdwn`、`.mdtxt`、`.rmd`
- **图片**：`.png`、`.apng`、`.jpg`、`.jpeg`、`.jfif`、`.jpe`、`.pjpeg`、`.pjp`、`.webp`、`.gif`、`.bmp`、`.ico`、`.avif`、`.svg`
- **PDF 与 EPUB**：`.pdf`、`.epub`，只读预览
- **配置与数据**：JSON/JSONC/JSON5/JSONL/NDJSON/GeoJSON/HAR、YAML/YML、TOML、XML/XAML/PLIST/XSD/XSL/XSLT、HTML/HTM/XHTML、CSS/SCSS/Sass/Less
- **代码**：JavaScript/TypeScript/JSX/TSX、Python/PYI、Rust、C/C++（含 IPP/TPP/INL）、C#、Java、Kotlin、Scala、Dart、Go、Ruby、Swift、Lua、Perl、R、Shell、PowerShell、SQL、Diff/Patch、Dockerfile
- **文本**：`.txt`、`.log` 及任意其他文本文件

安装包注册了上述 102 个扩展名（`.svg` 按图片预览打开）。未识别的文本文件仍按纯文本打开。

## 已知边界

- PDF 阅读依赖 WebView2 Runtime 的内置 PDF 查看器；EPUB 阅读器基于 epub.js，当前只读，禁用书内脚本，尚未对加密/DRM 电子书和全部 EPUB 3.3 特性做完整验证；CSV、Office 和音视频尚未支持；TIFF、HEIC、PSD、JPEG XL 等需要额外解码器的图片格式尚未适配。
- 资源管理器图标只对当前默认打开程序为 ShiroView 的文件类型生效，不改变其他应用已经选定的默认程序；便携 ZIP 不写注册表，因此不注册按类型图标。管理员 UAC 真实安装/升级/卸载和安装后的 Explorer 视觉确认尚未在当前非提升会话执行，需要在安装机上确认。
- 偏好设置中的字体选项依赖系统已安装字体，缺少时按 CSS 回退栈显示。缩进的“自动”保持现有规则（文本文件 4 空格，其他语言按自身默认）；显式 1–8 空格会统一覆盖所有代码编辑器。恢复默认只作用于偏好设置面板中的项目，不影响 EPUB 阅读器自己的字体/主题/字号、书签、阅读进度与最近文件。
- SVG 以图片预览打开，暂不提供源码编辑切换。
- HTML 预览默认只读，需切到源码编辑；预览会为当前未保存内容重建页面。预览在独立的 `https://preview.shiroview.local` 源中运行并采用 `allow-scripts allow-same-origin` 沙箱，页面脚本拥有该预览源下的同源存储、相对资源 `fetch`/XHR 与 ES 模块能力，但仍无法访问主界面 DOM；表单提交、弹窗与顶层导航仍受沙箱限制，依赖线上站点登录态、远程 API 或浏览器扩展的页面不等同于浏览器中的完整会话。
- 新增的独立语言高亮复用已打包的 CodeMirror legacy modes，未新增 PHP、CMake、LaTeX 等语法包。
- Markdown 代码块和表格的卡片渲染只处理顶层块，嵌套在引用或列表中的块回退为源码样式；表格暂不支持直接编辑单元格。
- 原始 HTML 的块级渲染只处理单行块；跨多行、无空行分隔的 HTML 块仍显示源码。复杂 HTML 块标签会被展开为子内容，HTML `<a>` 只显示文本与 `title`，不触发导航。
- Markdown 徽章等行内图片按源文件行显示，不会自动合并成 GitHub 风格的单行。
- 块级预扫描上限为 4 MB 文档；超过后代码块/表格回退为源码样式，仍可编辑。
- 文本文件上限 32 MB，图片文件上限 64 MB，PDF/EPUB 上限 128 MB。
- 没有外部文件变更监控、拖放打开或多窗口；目前为单窗口多标签。
- 应用自身不含遥测，也不会上传文件内容；Markdown 中的 `http(s)` 远程图片会按 WebView2 默认行为加载。

验证记录和已知问题的证据见 [verification.md](verification.md)；第三方许可见 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。
