<div align="center">

<img src="docs/icon.png" alt="ShiroView" width="128">

<p><a href="README.zh.md">简体中文</a> | English</p>

# ShiroView

**A fast, focused Windows file viewer and editor**

**Lightweight · Fast · Faithful · Native-first**

![Platform](https://img.shields.io/badge/Platform-Windows%20x64-blue)
![Language](https://img.shields.io/badge/Language-C%2B%2B20-blue)
![UI](https://img.shields.io/badge/UI-Win32%20%2B%20WebView2-purple)
![Editor](https://img.shields.io/badge/Editor-CodeMirror%206-5b8def)
![License](https://img.shields.io/badge/License-MIT-green)

**Open Files · Edit Markdown · Read PDF/EPUB · Play Video · Preserve Source · Start Instantly**

</div>

---

## ✨ Features

- **Markdown Live Preview** — Markdown opens in a clean rich view with headings, lists, tasks, links, images, raw HTML, code blocks and tables. Relative links, table links and raw HTML anchors open local files in ShiroView; external links open in the browser.
- **Markdown Source Mode** — Switch between live preview and source with `Ctrl+Shift+M`. Both modes edit the same document, so cursor and undo history are preserved and saving never reformats the Markdown.
- **Code Cards & Tables** — Fenced code blocks render as syntax-highlighted cards with selectable text, a copy button and a source-edit button. Tables render with headers, alignment and inline formatting.
- **HTML READMEs** — Raw HTML used by README layouts, including centered containers, inline styling and `<img>` tags, renders safely. Relative images and `width`/`height` attributes are supported.
- **HTML Preview** — `.html`, `.htm` and `.xhtml` files open in preview by default. Use `Ctrl+Shift+M` or the status bar to switch between preview and source. Relative CSS, scripts, images and fonts load from the document's folder, and unsaved source edits are rendered as soon as preview is shown.
- **Preferences** — Open “View → Preferences…” or press `Ctrl+,` to configure the light/dark theme, editor font, Markdown font, font size (11–24 px) and indent width (auto or 1–8 spaces). Changes apply immediately and are saved automatically; “Restore Defaults” resets the theme, fonts, size and indentation without deleting recent files, bookmarks or reading progress.
- **General Code Editing** — Syntax highlighting, line numbers, folding, auto-indent, bracket matching and find/replace for Markdown, JSON, YAML, TOML, JavaScript/TypeScript, Python, Rust, C/C++, C#, Java, Kotlin, Scala, Dart, Go, Ruby, Swift, Lua, Perl, R, Shell, PowerShell, SQL, Diff, Dockerfile, HTML, CSS, XML and more.
- **Encoding & Save Fidelity** — Detects UTF-8, UTF-16 LE/BE and GB18030, preserves BOMs and line endings, and saves through atomic file replacement.
- **Image Preview** — View PNG, JPEG (including JFIF/JPE/PJPEG/PJP), WebP, GIF, BMP, ICO, AVIF, APNG and SVG images with fit, 1:1, toolbar zoom, pointer-anchored mouse-wheel zoom (10%–800%) and drag-to-pan when zoomed. Previous/next images in the same folder are available from the toolbar or ←/→, switching in place. Other binary formats still use the existing prompt.
- **File List Sidebar** — A VS Code-like left file tree lists the current folder’s subfolders and every file; unsupported files use a generic icon. “All” shows folders and files, with subfolders expandable and collapsible; “Same type” shows only viewable files of the current type and no folders. The sidebar is closed by default; open it with the folder button, View menu, or Ctrl+Shift+E, then click a file to open it.
- **PDF & EPUB Readers** — A built-in PDF viewer handles pages, zoom and page navigation. The EPUB reader offers chapter pagination and a table of contents, adjustable font family and size, paper/white/eye-care/night backgrounds, automatic reading-position resume, bookmarks (add, jump, delete), side controls and arrow-key navigation. Both are read-only and never modify the source file.
- **Video Playback** — MP4, M4V, MOV, MKV and WebM play directly in a dedicated tab; AVI, WMV, FLV, MPG/MPEG and content WebView2 cannot decode can be transcoded and cached when a separately installed FFmpeg is available. FFmpeg is not bundled. M3U8/HLS uses the bundled hls.js. Supports Space play/pause, ←/→ short-press ±5 seconds, hold ←/→ for temporary 0.5×/3× speed (restored on release), ↑/↓ volume, M mute, F/Esc borderless monitor fullscreen (the window covers the taskbar), and Ctrl+←/→ or toolbar buttons for previous/next episode in the same folder, switching in place and keeping fullscreen; video shortcuts are disabled while an input or editor has focus. Windows per-app volume mixer shows playback as ShiroView rather than the WebView2 runtime. Hovering the progress bar shows preview frames generated after pausing; inactive video tabs are paused and stalls show a buffering state with automatic recovery. hls.js is Apache-2.0 (see Third-Party Notices).
- **Embedded Third-Party Licenses** — MIT, third-party notices and the full license texts for hls.js, the WebView2 SDK, epub.js, localforage and Inno Setup are embedded in `ShiroView.exe`. Open **Help → Third-party licenses** to read them inside the app; the installer and portable package also keep `third_party/`.
- **Windows Integration** — The installer keeps three plain-language choices: common format associations, an “Open with ShiroView” context-menu entry, and a desktop shortcut. Each option states what is skipped when unchecked; icon handlers and registry dependencies are handled automatically. A Start Menu shortcut is always created, supported formats can be selected in Open With and Default Apps without silently changing existing defaults, and Explorer shows type-specific icons when ShiroView is the current default app.
- **Lightweight Shell** — A native Win32 host with a single embedded WebView2 UI. No sidebars or file tree are forced; the document stays in front.
- **Tabs, Search and Outline** — Multiple tabs, recent files, document outline and find/replace are available without extra windows.

## 🖼️ Screenshots

<div align="center">

**Markdown live preview**

<img src="docs/screenshots/markdown-blocks.png" alt="Markdown live preview" width="520">

**HTML README rendering**

<img src="docs/screenshots/html-readme.png" alt="HTML README rendering" width="520">

**HTML preview**

<img src="docs/screenshots/html-preview.png" alt="HTML preview" width="520">

**Markdown source mode**

<img src="docs/screenshots/markdown-source.png" alt="Markdown source mode" width="520">

**Code editing**

<img src="docs/screenshots/code.png" alt="Code editing" width="520">

**Light theme**

<img src="docs/screenshots/light.png" alt="Light theme" width="520">

**Image preview**

<img src="docs/screenshots/image.png" alt="Image preview" width="520">

**Video playback**

<img src="docs/screenshots/video.jpg" alt="Video playback" width="520">

**File list sidebar**

<img src="docs/screenshots/file-list.jpg" alt="File list sidebar" width="520">

**PDF reader**

<img src="docs/screenshots/pdf-reader.png" alt="PDF reader" width="520">

**EPUB reader**

<img src="docs/screenshots/epub-reader.png" alt="EPUB reader" width="520">

**Preferences**

<img src="docs/screenshots/preferences.png" alt="Preferences" width="520">

</div>


## 🎬 Video Playback

ShiroView includes a dedicated video tab. Direct-play formats and HLS work out of the box; AVI and other compatibility formats can use a separately installed FFmpeg when one is available. FFmpeg is not bundled.

| Capability | Details |
| --- | --- |
| Direct playback | MP4, M4V, MOV, MKV and WebM open directly in the WebView2 video tab. |
| Compatibility fallback (optional) | If a separate FFmpeg is installed, AVI, WMV, FLV, MPG/MPEG, OGV and files WebView2 cannot decode are transcoded offline to a cached H.264/AAC MP4. The first open waits for the full transcode; later opens reuse the cache. FFmpeg is not bundled with ShiroView. |
| Streaming | M3U8/HLS streams use the bundled hls.js. |
| Playback controls | `Space` play/pause; `←`/`→` short press ±5 seconds; hold `←`/`→` for temporary 0.5×/3× speed (restored on release); `↑`/`↓` volume; `M` mute; `F`/`Esc` fullscreen. |
| Episode navigation | `Ctrl+←`/`Ctrl+→`, or the toolbar buttons, move between previous/next videos or episodes in the same folder. Navigation reuses the current tab where possible and keeps host fullscreen active. |
| True fullscreen | `F` switches the host window to a borderless topmost window covering the current monitor and taskbar; `Esc` restores the window placement, style and maximized state. |
| Playback polish | Preview thumbnails are generated after pausing, inactive video tabs pause, stalls show a buffering state with automatic recovery, and the Windows per-app volume mixer shows the session as **ShiroView** rather than the WebView2 runtime. |
| Formats and limits | HEVC/HDR and high-resolution decoding depend on WebView2 and installed system codecs; unsupported content can use a separately installed FFmpeg when available. HLS has no hover thumbnails. Super-resolution and frame interpolation are not implemented, and no no-op switches are exposed. |
| Dependencies | No FFmpeg binary is bundled, so the compact installer stays around 10.7 MiB. hls.js is Apache-2.0. See [Third-Party Notices](THIRD_PARTY_NOTICES.md). |

Optional compatibility transcoding requires your own FFmpeg installation: add `ffmpeg.exe` to `PATH`, place it beside `ShiroView.exe`, or set `SHIROVIEW_FFMPEG`, then restart ShiroView. Direct-play formats and HLS do not need FFmpeg. The app offers a direct download link and a clear prompt when the component is missing.

## 📥 Installation

Download the latest release from [GitHub Releases](https://github.com/ShiroWei/ShiroView/releases). Extract the archive to any directory and run `ShiroView.exe`.

A portable ZIP is also included; extract it and run the executable without installation. It uses the system WebView2 Runtime. No FFmpeg is bundled; direct-play formats and HLS work without it, and optional AVI/legacy transcoding reports when a separate FFmpeg is missing.

For Start Menu shortcuts and Windows integration, run the installer included in the release. It requires administrator privileges, installs for all users under Program Files, registers ShiroView in Open With and the Default Apps list, registers per-type Explorer file icons, and can be uninstalled from Windows Settings. ShiroView itself runs as a standard user. Default file types are confirmed in Windows Settings; Explorer icons only apply to file types currently opened with ShiroView, and the portable ZIP does not write system associations.

Existing 0.6.0 installations update in place: the installer detects the previous installation, reuses its directory, and skips the destination page. On the finish page, “Open Windows default apps settings” is unchecked by default; enable it only when you want to choose default programs immediately.

## 🏗️ Design Philosophy

ShiroView is built around three core principles:

**Fast · Focused · Faithful**

- **Fast by Default** — Keep startup and interaction snappy. The native Win32 shell paints the window before the web UI loads, and the editor is bundled into a single embedded HTML file.
- **Focused on the Document** — The editor is the main surface. Markdown markup reveals itself only on the line being edited; code blocks and tables become readable cards; no sidebar or file tree is forced on the workspace.
- **Faithful to the Source** — Live preview is a rendering layer over the same Markdown document. Saving writes the original text back; code cards, tables, raw HTML and surrounding formatting are not reconstructed through an AST.

**The goal is not to support every possible document, but to make editing text feel instant and trustworthy.**

## 🙏 Acknowledgements

ShiroView draws inspiration from several excellent projects:

- [ShiroLauncher](https://github.com/ShiroWei/ShiroLauncher) — README structure, product presentation, and Windows integration patterns.
- [CodeMirror](https://codemirror.net/) / [Lezer](https://lezer.codemirror.net/) — Editor framework, Markdown parser and syntax highlighting.
- [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) — Native-hosted web UI and embedded PDF viewer.
- [epub.js](https://github.com/futurepress/epub.js) — EPUB parsing and rendering.
- [Vite](https://vite.dev/) — Single-file frontend build.
- [Inno Setup](https://jrsoftware.org/isinfo.php) — Windows installer.

These projects have inspired parts of ShiroView. All implementations are independently developed unless otherwise stated. Third-party license texts and notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## 🛠️ Development

- **Language:** C++20
- **Platform:** Windows x64
- **UI:** Win32 / WebView2
- **Editor:** TypeScript + CodeMirror 6
- **Toolchain:** MSVC v145 / Windows SDK 10.0.26100.0
- **Build:** `.\build.ps1 -Configuration Release -Installer`

Build prerequisites, architecture notes, shortcuts and the test record are in [docs/development.md](docs/development.md) and [docs/verification.md](docs/verification.md).

## 📄 License

This project is licensed under the [MIT License](LICENSE).
