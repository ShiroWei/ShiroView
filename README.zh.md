<div align="center">

<img src="docs/icon.png" alt="ShiroView" width="128">

<p>简体中文 | <a href="README.md">English</a></p>

# ShiroView

**一款快速、专注的 Windows 文件查看与编辑工具**

**轻量 · 快速 · 忠实原文 · 原生优先**

![Platform](https://img.shields.io/badge/Platform-Windows%20x64-blue)
![Language](https://img.shields.io/badge/Language-C%2B%2B20-blue)
![UI](https://img.shields.io/badge/UI-Win32%20%2B%20WebView2-purple)
![Editor](https://img.shields.io/badge/Editor-CodeMirror%206-5b8def)
![License](https://img.shields.io/badge/License-MIT-green)

**打开即看 · 编辑 Markdown · 阅读 PDF/EPUB · 播放视频 · 保留原文 · 启动即用**

</div>

---

## ✨ 核心功能

- **Markdown 实时预览** — Markdown 默认进入清爽的实时预览：标题、列表、任务、链接、图片、原始 HTML、代码块和表格直接排版显示。相对链接、表格链接和原始 HTML `<a>` 可直接在 ShiroView 内打开本地文件；外部链接交给浏览器。
- **Markdown 源码模式** — 使用 `Ctrl+Shift+M` 在实时预览与源码之间切换。两种模式编辑同一份文档，光标和撤销历史保留，保存时不会重排 Markdown。
- **代码块与表格** — 围栏代码块显示为带语法高亮的卡片，可选中文本、一键复制或切回源码编辑；表格支持表头、列对齐与单元格行内格式。
- **HTML README** — 安全渲染 README 常用的原始 HTML，包括居中容器、行内标签和 `<img>`；支持相对路径图片与 `width`/`height` 属性。
- **HTML 预览** — 打开 `.html`、`.htm`、`.xhtml` 时默认显示网页预览；使用 `Ctrl+Shift+M` 或状态栏在“预览”和“源码”之间切换。预览从文件所在目录加载相对路径的 CSS、脚本、图片和字体，未保存的源码修改在切换时立即重新渲染。
- **偏好设置** — 在“查看 → 偏好设置…”或按 `Ctrl+,` 打开统一设置：可配置浅色/深色主题、编辑器字体、Markdown 字体、字号（11–24 px）和缩进宽度（自动或 1–8 空格）。修改即时生效并自动保存；“恢复默认”一键还原主题、字体、字号与缩进，不会删除最近文件、书签或阅读进度。
- **通用代码编辑** — 支持 Markdown、JSON、YAML、TOML、JavaScript/TypeScript、Python、Rust、C/C++、C#、Java、Kotlin、Scala、Dart、Go、Ruby、Swift、Lua、Perl、R、Shell、PowerShell、SQL、Diff、Dockerfile、HTML、CSS、XML 等语言的语法高亮、行号、折叠、自动缩进、括号匹配和查找替换。
- **编码与保存保真** — 自动识别 UTF-8、UTF-16 LE/BE、GB18030，保留 BOM 与换行符，并通过原子替换写入。
- **图片预览** — 支持 PNG、JPEG（含 JFIF/JPE/PJPEG/PJP）、WebP、GIF、BMP、ICO、AVIF、APNG 与 SVG，提供适应窗口、1:1、工具栏缩放、以指针为锚点的鼠标滚轮缩放（10%–800%），放大后可按住拖动平移；同目录图片可通过工具栏按钮或 ←/→ 在当前位置切换上一张/下一张；其他二进制格式仍通过现有提示处理。
- **文件列表侧栏** — 左侧文件树展示当前文件夹的子文件夹和全部文件，无法预览的文件使用通用图标；“全部”显示文件夹和文件，子文件夹可展开/收起；“同类型”只显示当前类型中可预览的文件，不显示子文件夹。侧栏默认关闭；可通过文件夹按钮、“查看”菜单或 Ctrl+Shift+E 打开，点击文件即可打开。
- **PDF 与 EPUB 阅读** — 内置 PDF 查看器支持页面显示、缩放与页码跳转；EPUB 阅读器支持章节分页与目录、字体族与字号调节、纸张/白色/护眼/夜间背景、自动保存阅读位置、书签的新增/跳转/删除，以及侧边按钮和方向键翻页。两者都以只读方式打开，不修改原文件。
- **视频播放** — MP4、M4V、MOV、MKV、WebM 直接在标签页中播放；安装了独立 FFmpeg 时，AVI、WMV、FLV、MPG/MPEG 以及 WebView2 无法解码的内容可转码并缓存。FFmpeg 不随包分发；M3U8/HLS 使用随包 hls.js。支持空格播放/暂停、←/→ 短按跳转 5 秒、长按 ←/→ 临时 0.5×/3× 并在松手后恢复、↑/↓ 调节音量、M 静音、F/Esc 进入或退出覆盖任务栏的宿主级无边框全屏，Ctrl+←/→ 或工具栏按钮在原标签内切换同目录上一集/下一集并在全屏时保持全屏；输入框或编辑器聚焦时禁用视频快捷键。Windows 音量合成器会把播放会话显示为 ShiroView，而不是 WebView2 运行时。暂停后会自动抽帧并在进度条悬停时显示预览缩略图；切换标签会暂停非活动视频，缓冲或卡顿时显示状态并自动尝试恢复。hls.js 为 Apache-2.0（详见第三方声明）。
- **内嵌第三方许可** — MIT、第三方声明以及 hls.js、WebView2 SDK、epub.js、localforage、Inno Setup 的许可原文均内嵌在 `ShiroView.exe` 中。可在应用内“帮助 → 第三方许可”查看；安装包和便携包同时保留 `third_party/` 原始文件。
- **Windows 集成** — 安装包只保留三个常用勾选项：常用格式关联、文件右键菜单“用 ShiroView 打开”、桌面快捷方式；每项都说明不勾选的影响，图标处理器和注册表依赖自动处理。开始菜单快捷方式始终创建；关联项会把 ShiroView 加入支持格式的“打开方式”和默认应用列表，但不会静默修改现有默认程序；当前默认程序为 ShiroView 的格式会在资源管理器中显示按类型区分的文件图标。
- **轻量原生外壳** — C++/Win32 宿主加单个内嵌 WebView2 前端，不强制显示侧边栏或文件树，让文档始终处于界面中心。
- **标签页、查找与大纲** — 多标签、最近文件、文档大纲和查找替换直接可用，不额外占用窗口。

## 🖼️ 界面预览

<div align="center">

**Markdown 实时预览**

<img src="docs/screenshots/markdown-blocks.png" alt="Markdown 实时预览" width="520">

**HTML README 渲染**

<img src="docs/screenshots/html-readme.png" alt="HTML README 渲染" width="520">

**HTML 预览**

<img src="docs/screenshots/html-preview.png" alt="HTML 预览" width="520">

**Markdown 源码模式**

<img src="docs/screenshots/markdown-source.png" alt="Markdown 源码模式" width="520">

**代码编辑**

<img src="docs/screenshots/code.png" alt="代码编辑" width="520">

**浅色主题**

<img src="docs/screenshots/light.png" alt="浅色主题" width="520">

**图片预览**

<img src="docs/screenshots/image.png" alt="图片预览" width="520">

**视频播放**

<img src="docs/screenshots/video.jpg" alt="视频播放" width="520">

**文件列表侧栏**

<img src="docs/screenshots/file-list.jpg" alt="文件列表侧栏" width="520">

**PDF 阅读**

<img src="docs/screenshots/pdf-reader.png" alt="PDF 阅读" width="520">

**EPUB 阅读**

<img src="docs/screenshots/epub-reader.png" alt="EPUB 阅读" width="520">

**偏好设置**

<img src="docs/screenshots/preferences.png" alt="偏好设置" width="520">

</div>


## 🎬 视频播放

ShiroView 提供独立的视频标签页：可直接播放的格式和 HLS 开箱即用；AVI 等兼容格式可在用户自行安装 FFmpeg 后转码。FFmpeg 不随包分发。

| 能力 | 说明 |
| --- | --- |
| 直接播放 | MP4、M4V、MOV、MKV、WebM 在 WebView2 视频标签页中直接播放。 |
| 兼容转码（可选） | 安装了独立 FFmpeg 时，AVI、WMV、FLV、MPG/MPEG、OGV 以及 WebView2 无法解码的内容可离线转码为缓存的 H.264/AAC MP4；首次打开会等待完整转码，后续直接使用缓存。FFmpeg 不随 ShiroView 分发。 |
| 流媒体 | M3U8/HLS 使用随包 hls.js 播放。 |
| 播放控制 | `空格` 播放/暂停；`←`/`→` 短按前后 5 秒；长按 `←`/`→` 临时 0.5×/3×，松手恢复；`↑`/`↓` 调节音量；`M` 静音；`F`/`Esc` 全屏。 |
| 上下集 | `Ctrl+←`/`Ctrl+→` 或工具栏按钮切换同目录上一个/下一个视频或剧集；可在当前标签内切换时保留标签，并保持宿主全屏。 |
| 真全屏 | `F` 将宿主窗口切换为覆盖当前显示器和任务栏的无边框置顶窗口；`Esc` 恢复原窗口位置、样式和最大化状态。 |
| 播放体验 | 暂停后生成进度条悬停缩略图；切换标签暂停非活动视频；缓冲/卡顿显示状态并自动重试恢复；Windows 音量合成器把播放会话显示为 **ShiroView**，而不是 WebView2 运行时。 |
| 格式边界 | HEVC/HDR 与高分辨率解码依赖 WebView2 和系统已安装的解码器；不支持的视频可在安装独立 FFmpeg 后走兼容转码。HLS 不显示悬停缩略图。超分辨率（超分）和帧插值（插帧）未实现，也不暴露无效开关。 |
| 依赖与体积 | 不随包分发 FFmpeg，安装包保持约 10.7 MiB；hls.js 为 Apache-2.0，详见 [第三方声明](THIRD_PARTY_NOTICES.md)。 |

可选的兼容转码需要用户自行安装 FFmpeg：把 `ffmpeg.exe` 所在目录加入 `PATH`，或把 `ffmpeg.exe` 放到 `ShiroView.exe` 同目录，或设置 `SHIROVIEW_FFMPEG`，然后重启 ShiroView。直接播放格式和 HLS 不依赖 FFmpeg。缺少组件时应用会给出提示和下载链接。

## 📥 安装

前往 [GitHub Releases](https://github.com/ShiroWei/ShiroView/releases) 下载最新版本。下载后解压至任意目录，运行 `ShiroView.exe` 即可。

发布包同时提供便携 ZIP，解压后运行 `ShiroView.exe` 即可，无需安装；运行需要系统已安装 WebView2 Runtime。发布包不包含 FFmpeg；直接播放格式和 HLS 无需它即可使用，AVI 等可选兼容转码在缺少独立 FFmpeg 时会给出提示。

如需开始菜单快捷方式和 Windows 集成，请运行发布包中的安装程序。安装程序需要管理员权限，会为所有用户安装到 Program Files，将 ShiroView 注册到 Windows“打开方式”和默认应用列表，并注册资源管理器的按类型文件图标；可从 Windows 设置中卸载。ShiroView 本身以普通用户身份运行。具体默认文件类型仍需在 Windows 设置中确认；资源管理器图标只对当前由 ShiroView 默认打开的文件类型生效，便携 ZIP 不写入系统关联。

已有 0.6.0 安装会原地更新：安装程序会检测旧安装、沿用原目录并跳过目标位置页。完成页的“打开 Windows 默认应用设置”默认不勾选，只有想立即设置默认程序时才需要勾选。

## 🏗️ 设计理念

ShiroView 围绕三个核心原则构建：

**快速 · 专注 · 忠实原文**

- **快速优先** — 启动和交互尽量干脆。原生 Win32 外壳在 Web 界面加载前先显示窗口，编辑器被打包为单个内嵌 HTML 文件。
- **专注于文档** — 编辑区域是界面主体。Markdown 标记只在正在编辑的行出现，代码块和表格显示为可读的卡片，不强制显示侧边栏或文件树。
- **忠实于源码** — 实时预览只是同一份 Markdown 文档上的渲染层。保存时写回原始文本；代码卡片、表格和原始 HTML 不会被 AST 重建。

**目标不是支持所有可能的文档，而是让文本编辑感觉迅速、可信。**

## 🙏 鸣谢

ShiroView 从以下优秀项目中获得启发：

- [ShiroLauncher](https://github.com/ShiroWei/ShiroLauncher) — README 结构、产品展示和 Windows 集成方式。
- [CodeMirror](https://codemirror.net/) / [Lezer](https://lezer.codemirror.net/) — 编辑器框架、Markdown 解析与语法高亮。
- [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) — 原生宿主中的 Web 界面与内嵌 PDF 查看器。
- [epub.js](https://github.com/futurepress/epub.js) — EPUB 解析与渲染。
- [Vite](https://vite.dev/) — 单文件前端构建。
- [Inno Setup](https://jrsoftware.org/isinfo.php) — Windows 安装程序。

感谢这些项目带来的启发。除另有说明外，所有实现均为独立开发。第三方许可与声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 🛠️ 开发信息

- **语言：** C++20
- **平台：** Windows x64
- **界面：** Win32 / WebView2
- **编辑器：** TypeScript + CodeMirror 6
- **工具链：** MSVC v145 / Windows SDK 10.0.26100.0
- **构建：** `.\build.ps1 -Configuration Release -Installer`

构建环境、架构说明、快捷键和验证记录见 [docs/development.md](docs/development.md) 与 [docs/verification.md](docs/verification.md)。

## 📄 许可证

本项目采用 [MIT License](LICENSE)。
