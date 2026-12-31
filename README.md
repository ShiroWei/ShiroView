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

**Open Files · Edit Markdown · Read PDF/EPUB · Preserve Source · Start Instantly**

</div>

---

## ✨ Features

- **Markdown Live Preview** — Markdown opens in a clean rich view with headings, lists, tasks, links, images, raw HTML, code blocks and tables.
- **Markdown Source Mode** — Switch between live preview and source with `Ctrl+Shift+M`. Both modes edit the same document, so cursor and undo history are preserved and saving never reformats the Markdown.
- **Code Cards & Tables** — Fenced code blocks render as syntax-highlighted cards with selectable text, a copy button and a source-edit button. Tables render with headers, alignment and inline formatting.
- **HTML READMEs** — Raw HTML used by README layouts, including centered containers, inline styling and `<img>` tags, renders safely. Relative images and `width`/`height` attributes are supported.
- **HTML Preview** — `.html`, `.htm` and `.xhtml` files open in preview by default. Use `Ctrl+Shift+M` or the status bar to switch between preview and source. Relative CSS, scripts, images and fonts load from the document's folder, and unsaved source edits are rendered as soon as preview is shown.
- **Preferences** — Open “View → Preferences…” or press `Ctrl+,` to configure the light/dark theme, editor font, Markdown font, font size (11–24 px) and indent width (auto or 1–8 spaces). Changes apply immediately and are saved automatically; “Restore Defaults” resets the theme, fonts, size and indentation without deleting recent files, bookmarks or reading progress.
- **General Code Editing** — Syntax highlighting, line numbers, folding, auto-indent, bracket matching and find/replace for Markdown, JSON, YAML, TOML, JavaScript/TypeScript, Python, Rust, C/C++, C#, Java, Kotlin, Scala, Dart, Go, Ruby, Swift, Lua, Perl, R, Shell, PowerShell, SQL, Diff, Dockerfile, HTML, CSS, XML and more.
- **Encoding & Save Fidelity** — Detects UTF-8, UTF-16 LE/BE and GB18030, preserves BOMs and line endings, and saves through atomic file replacement.
- **Image Preview** — View PNG, JPEG (including JFIF/JPE/PJPEG/PJP), WebP, GIF, BMP, ICO, AVIF, APNG and SVG images with fit, 1:1, toolbar zoom, pointer-anchored mouse-wheel zoom (10%–800%) and drag-to-pan when zoomed. Other binary formats still use the existing prompt.
- **PDF & EPUB Readers** — A built-in PDF viewer handles pages, zoom and page navigation. The EPUB reader offers chapter pagination and a table of contents, adjustable font family and size, paper/white/eye-care/night backgrounds, automatic reading-position resume, bookmarks (add, jump, delete), side controls and arrow-key navigation. Both are read-only and never modify the source file.
- **Windows Integration** — The installer adds Start Menu and optional desktop shortcuts for all users, an “Open with ShiroView” right-click entry, registration in Windows Open With and Default Apps, and distinct Explorer file icons for formats whose default app is ShiroView (compatible with default associations set before upgrading).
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

**PDF reader**

<img src="docs/screenshots/pdf-reader.png" alt="PDF reader" width="520">

**EPUB reader**

<img src="docs/screenshots/epub-reader.png" alt="EPUB reader" width="520">

**Preferences**

<img src="docs/screenshots/preferences.png" alt="Preferences" width="520">

</div>

## 📥 Installation

Download the latest release from [GitHub Releases](https://github.com/ShiroWei/ShiroView/releases). Extract the archive to any directory and run `ShiroView.exe`.

A portable ZIP is also included; extract it and run the executable without installation. It uses the system WebView2 Runtime.

For Start Menu shortcuts and Windows integration, run the installer included in the release. It requires administrator privileges, installs for all users under Program Files, registers ShiroView in Open With and the Default Apps list, registers per-type Explorer file icons, and can be uninstalled from Windows Settings. ShiroView itself runs as a standard user. Default file types are confirmed in Windows Settings; Explorer icons only apply to file types currently opened with ShiroView, and the portable ZIP does not write system associations.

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
