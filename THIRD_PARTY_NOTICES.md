# Third-Party Notices

ShiroView 自身采用 MIT 许可证（见 [LICENSE](LICENSE)）。发布的可执行文件包含以下第三方组件。

## Microsoft Edge WebView2 SDK

- 组件：Microsoft.Web.WebView2 SDK 1.0.4402.50（随程序链接的 SDK；WebView2 Runtime 由系统单独安装）
- 许可：Microsoft 提供的 WebView2 SDK 许可条款
- 完整条款与声明见 [third_party/webview2/LICENSE.txt](third_party/webview2/LICENSE.txt) 与 [third_party/webview2/NOTICE.txt](third_party/webview2/NOTICE.txt)

## CodeMirror 与 Lezer

ShiroView 的 Web 编辑器打包了以下 MIT 许可的包。CodeMirror/Lezer 的版权声明为：

```text
Copyright (C) 2018-2021 by Marijn Haverbeke <marijn@haverbeke.berlin> and others
Copyright (C) 2018 by Marijn Haverbeke <marijn@haverbeke.berlin> and others
```

包含的包：

- `@codemirror/autocomplete` 6.20.4
- `@codemirror/commands` 6.11.2
- `@codemirror/lang-cpp` 6.0.3
- `@codemirror/lang-css` 6.3.1
- `@codemirror/lang-html` 6.4.12
- `@codemirror/lang-javascript` 6.2.5
- `@codemirror/lang-json` 6.0.2
- `@codemirror/lang-markdown` 6.5.3
- `@codemirror/lang-python` 6.2.1
- `@codemirror/lang-rust` 6.0.2
- `@codemirror/lang-yaml` 6.1.4
- `@codemirror/language` 6.13.1
- `@codemirror/legacy-modes` 6.5.5
- `@codemirror/lint` 6.9.8
- `@codemirror/search` 6.7.3
- `@codemirror/state` 6.7.6
- `@codemirror/streamparser` 6.0.0
- `@codemirror/view` 6.44.5
- `@lezer/common` 1.5.7
- `@lezer/cpp` 1.1.6
- `@lezer/css` 1.3.9
- `@lezer/highlight` 1.2.5
- `@lezer/html` 1.3.14
- `@lezer/javascript` 1.5.8
- `@lezer/json` 1.0.3
- `@lezer/lr` 1.4.14
- `@lezer/markdown` 1.8.3
- `@lezer/python` 1.1.22
- `@lezer/rust` 1.0.3
- `@lezer/yaml` 1.1.0
- `@marijn/find-cluster-break` 1.0.4
- `crelt` 1.0.7
- `style-mod` 4.1.5
- `w3c-keyname` 2.2.8

上述 MIT 包适用以下许可文本：

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## EPUB.js 与 EPUB 阅读依赖

ShiroView 的 EPUB 阅读器打包了 epub.js 0.3.93（BSD-2-Clause，Copyright (c) 2013, FuturePress）及其运行时依赖：

- MIT：`@xmldom/xmldom` 0.7.13、`core-js` 3.52.0、`core-util-is` 1.0.3、`es6-iterator` 2.0.3、`immediate` 3.0.6、`isarray` 1.0.0、`jszip` 3.10.2（按 MIT 选项使用）、`lie` 3.1.1、`lodash` 4.18.1、`marks-pane` 1.0.9、`path-webpack` 0.0.3、`process-nextick-args` 2.0.1、`readable-stream` 2.3.8、`safe-buffer` 5.1.2、`setimmediate` 1.0.5、`string_decoder` 1.1.1、`util-deprecate` 1.0.2
- ISC：`d` 1.0.2、`es5-ext` 0.10.64、`es6-symbol` 3.1.4、`esniff` 2.0.1、`event-emitter` 0.3.7、`ext` 1.7.0、`inherits` 2.0.4、`next-tick` 1.1.0、`type` 2.7.3
- Apache-2.0：`localforage` 1.10.0
- MIT AND Zlib：`pako` 1.0.11

epub.js 的 BSD-2-Clause 许可原文见 [third_party/epubjs/LICENSE.txt](third_party/epubjs/LICENSE.txt)，localforage 的 Apache-2.0 原文见 [third_party/localforage/LICENSE.txt](third_party/localforage/LICENSE.txt)。上述 MIT 包适用本文件前部的 MIT 许可文本。

## Inno Setup（安装包）

- 安装包 `ShiroView-0.3.0-Setup.exe` 使用 Inno Setup 7.1.1 构建，安装程序包含 Inno Setup 的安装引擎。
- Copyright (C) 1997-2026 Jordan Russell；Portions Copyright (C) 2000-2026 Martijn Laan。保留所有权利。
- 许可全文见 [third_party/inno/LICENSE.txt](third_party/inno/LICENSE.txt)；项目地址：<https://jrsoftware.org/isinfo.php>。

## 构建期工具

- Vite（MIT）、vite-plugin-singlefile（MIT）、TypeScript（Apache-2.0）、sharp（Apache-2.0）、pnpm（MIT）
- 这些工具只在构建和开发阶段使用，不会作为运行时组件打包进 `ShiroView.exe`
- WebView2 运行时（Microsoft Edge WebView2 Runtime）由系统提供，不随 ShiroView 分发

## 字体与图标

- 编辑器和界面使用系统字体（如 Segoe UI、Cascadia Code、Consolas、Microsoft YaHei UI），不随项目分发字体文件。
- 应用图标沿用 Shiro 系列角色视觉，源图由项目作者提供；处理后的图标与源图位于 [docs/icon.png](docs/icon.png) 与 [docs/icon-source.png](docs/icon-source.png)。
