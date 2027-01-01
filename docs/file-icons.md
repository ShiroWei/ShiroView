# 文件类型图标规范

状态：已接入应用内文件图标与 Windows 资源管理器按格式图标（ShiroView 0.6.0；资源管理器图标自 0.4.0 引入）。

## 1. 当前实现

- 图标资源位于 `src/web/src/assets/file-icons/<iconId>.png`，统一为 96×96 透明 PNG；代码中的稳定映射在 [icons.ts](../src/web/src/icons.ts)。
- 标签页与最近文件都使用 `fileIcon(language, 18)`，图标显示为 18px；图标使用自己的淡蓝色发光文件页底色与粉/蓝渐变图形，不再由 `languageColor` 着色。
- 采用用户提供的 35 格图标网格：31 个清单图标全部采用，并额外采用网格最后一格的 `pdf` 图标，共 32 个。网格中剩余的 3 个重复备选（2 个通用代码、1 个图片）未使用。
- 网格没有 EPUB 与视频图标，`epub.png` 与 `video.png` 为按同一视觉语言生成的图标；后续只需替换同名 PNG，不修改映射。
- 文件识别：`.pdf`、`.epub`、视频由宿主返回对应 kind，语言检测识别为 `pdf`/`epub`/`video`；`detectLanguage` 同时识别栅格图片扩展名，保证最近文件中的图片显示图片图标。
- 本轮格式列表现有 114 个已注册扩展名；应用内图标共 34 个（31 个清单图标 + `pdf` + `epub` + `video`）。
- Windows 资源管理器按类型图标由 `ShiroViewIcon.dll` 的 IconHandler 提供，按扩展名返回对应 `.ico`，详见第 5 节。

## 2. 稳定图标清单（34 个）

`code` 是未来新增代码语言的统一回退图标，目前不对应单独扩展名。PDF 与 EPUB 为只读查看。

### 通用与文档

| iconId | 覆盖的当前格式 | 图形 |
| --- | --- | --- |
| `markdown` | `.md`、`.markdown`、`.mdown`、`.mkd`、`.mdx`、`.mkdn`、`.mdwn`、`.mdtxt`、`.rmd` | `MD` |
| `text` | `.txt`、`.log` 及其他纯文本 | 三横线 |
| `image` | `.png`、`.apng`、`.jpg`、`.jpeg`、`.jfif`、`.jpe`、`.pjpeg`、`.pjp`、`.webp`、`.gif`、`.bmp`、`.ico`、`.avif`、`.svg` | 山峰与太阳 |
| `code` | 未来未单独配图的代码语言 | `<>` |
| `pdf` | `.pdf` | 粉蓝渐变 Acrobat 风格标志 |
| `epub` | `.epub` | 粉蓝渐变展开书本（临时图标） |
| `video` | `.mp4`、`.m4v`、`.mov`、`.mkv`、`.webm`、`.avi`、`.wmv`、`.flv`、`.mpg`、`.mpeg`、`.ogv`、`.m3u8` | 粉蓝渐变播放器与播放三角 |

### 数据与 Web

| iconId | 覆盖的当前格式 | 图形 |
| --- | --- | --- |
| `json` | JSON、JSONC、JSON5、JSONL、NDJSON、GeoJSON、HAR | `{}` |
| `yaml` | YAML、YML | `Y` |
| `toml` | TOML | `T` |
| `html` | HTML、HTM、XHTML | `H` |
| `css` | CSS、SCSS、Sass、Less | `#` |
| `xml` | XML、XAML、PLIST、XSD、XSL、XSLT | `X` |

### 代码

| iconId | 覆盖的当前格式 | 图形 |
| --- | --- | --- |
| `javascript` | JS、MJS、CJS、JSX | `JS` |
| `typescript` | TS、MTS、CTS、TSX | `TS` |
| `python` | PY、PYW、PYI | Python 标志 |
| `rust` | RS | Rust 齿轮 R 标志 |
| `cpp` | C/C++：C、H、CC、CPP、CXX、HPP、HH、HXX、INO、IPP、TPP、INL | `C++` |
| `csharp` | CS | `C#` |
| `java` | JAVA | 咖啡杯 |
| `kotlin` | KT、KTS | Kotlin 标志 |
| `scala` | SCALA、SC、SBT | Scala 标志 |
| `dart` | DART | Dart 标志 |
| `go` | GO | `GO` |
| `ruby` | RB、RAKE、GEMSPEC | 红宝石 |
| `swift` | SWIFT | Swift 飞鸟 |
| `lua` | LUA | 圆形 Lua 标志 |
| `perl` | PL、PM | Perl 骆驼 |
| `r` | R | `R` |
| `shell` | SH、BASH、ZSH、KSH | `>_` |
| `powershell` | PS1、PSM1、PSD1 | `PS` |
| `sql` | SQL | 数据库圆柱 |
| `diff` | DIFF、PATCH | `±` |
| `dockerfile` | Dockerfile、Containerfile、`.dockerfile` | 鲸鱼与容器图形 |

## 3. 映射规则

- `iconId` 原则上与 `LanguageId` 同名；固定别名：
  - `jsx` → `javascript`
  - `tsx` → `typescript`
  - `svg` → `image`（宿主将 `.svg` 作为图片预览打开）
  - 未单独配图的新代码语言 → `code`
- C 与 C++ 共用 `cpp` 语言 ID 和一个 `C++` 图标。若要拆成两个图标，需要先把语言识别拆成 C/C++ 两个 ID。
- 所有扩展名别名共用所属语言的图标，不为单个扩展名单独建图标。
- 未来新增代码格式默认映射到 `code`；只有明确决定增加专用图标时才新增 iconId。
- PDF 与 EPUB 各自使用独立 kind、标签页和只读阅读器，不进入代码语言高亮映射。

## 4. 资源规范

- 使用 96×96 透明 PNG；从原始网格的 168×168 裁切区域缩放而来，保持发光边界和透明圆角。
- 文件名必须等于 iconId；新增图标只需放入同名 PNG 并在 `icons.ts` 的 `FILE_ICON_IDS`、`FILE_ICON_URLS` 和 `LANGUAGE_FILE_ICONS` 中加入。
- 图标主体保持统一视觉语言；替换 EPUB 临时图标时优先复用同一尺寸、留白与底色。
- 这套图标使用用户提供的实际美术，早期规范中的纯色扁平建议与配色方案已被替换。
- Markdown 内嵌图片与窗口/工具栏 UI 图标不在此清单内。
- `installer/icons/<iconId>.ico` 是资源管理器用多尺寸图标，包含 16/20/24/32/40/48/64/128/256 像素尺寸，由同名 96px PNG 生成；安装后位于 `{app}\file-icons`。

## 5. 资源管理器按格式图标（0.4.0 引入）

- **实现**：`src/ShiroViewIcon.cpp` 实现 `IPersistFile` + `IExtractIconW`，由 `src/ShiroViewIcon.vcxproj` 构建为 `out\x64\Release\ShiroViewIcon.dll`。CLSID 为 `{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}`。
- **兼容已有默认关联**：不改写扩展名的默认 ProgID，也不要求用户重新选择默认应用。安装器在既有 `ShiroView.Document` 与 `Applications\ShiroView.exe` 的 `ShellEx\IconHandler` 下注册同一 CLSID，并保留 `DefaultIcon` 作为回退。因此已有 UserChoice 指向 `ShiroView.Document` 的格式（如 `.md`、`.txt`、`.png`、`.jpg`、`.epub`）和指向 `Applications\ShiroView.exe` 的 `.pdf` 都直接获得按类型图标；`Capabilities\FileAssociations` 与 `SupportedTypes` 扩展到 114 个扩展名（含 12 个视频格式）。
- **映射**：`src/ShiroViewIconMap.inc` 从 `languages.ts` 与 `icons.ts` 的固定映射生成，114 个扩展名对应 34 个 iconId（如 `.tpp` → `cpp`、`.apng` → `image`、`.mp4` → `video`，未识别扩展名回退 `text`）。`Dockerfile`、`Containerfile`、`Gemfile`、`Rakefile`、`Vagrantfile` 按文件名映射；与 `detectLanguage` 保持一致。
- **资源解析**：DLL 按自身所在目录查找 `file-icons\<iconId>.ico`；`.ico` 缺失时回退到同目录 `ShiroView.exe` 的程序图标。
- **安装注册**：`installer/ShiroView.iss` 安装按版本和图标 DLL 内容摘要命名的 `ShiroViewIcon-<版本>-<构建摘要>.dll` 与 `file-icons`，并在 `HKLM\Software\Classes\CLSID\{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}`、`ShiroView.Document\ShellEx\IconHandler`、`Applications\ShiroView.exe\ShellEx\IconHandler` 写入；未选择“打开方式和默认应用列表”任务时不写注册表。安装完成后以原用户运行 `ie4uinit.exe -show` 刷新图标缓存（`skipifdoesntexist`）。
- **升级兼容**：自 0.6.0 起图标处理器文件名包含版本和内容摘要；自 0.5.2 起 CLSID 的 `InprocServer32` 指向版本化文件，当前指向 `{app}\ShiroViewIcon-<版本>-<构建摘要>.dll`，安装器不再覆盖 0.4.0–0.5.1 的未版本化 `ShiroViewIcon.dll`，并把 `CloseApplicationsFilter` 设为 `*.exe`；因此升级时无需关闭或重启 Windows 资源管理器，也不会出现 Explorer 占用 DLL 的 Files in Use 提示。旧未版本化 DLL 不再被引用，可留在安装目录；当前安装器只创建不存在的摘要文件名，避免同版本重装覆盖 Explorer 已加载 DLL。正在运行的 `ShiroView.exe` 仍由 Restart Manager 正常检测。
- **便携版**：便携 ZIP 包含 DLL 与图标目录，但不写注册表，因此默认不改变资源管理器图标。
- **限制**：资源管理器图标只对当前默认打开程序为 ShiroView 的文件类型生效；若某格式默认仍由其他应用打开，资源管理器继续显示该应用的图标。图标缓存刷新依赖 Windows Shell；如个别旧图标未刷新，可重启资源管理器。
- **验证**：HKCU 临时测试 ProgID 的真实 Shell 集成测试 3/3 通过：`.tpp → cpp.ico`、`.shirotest → text.ico`、`.apng`（Applications 形式 ProgID）→ `image.ico`；见 `verification/icon-handler-round9/shell-test.log`。`.ipp` 单项因本机旧扩展缓存返回空图标，改用未缓存扩展后通过，归因见 `verification/errors/2026-12-31-shell-icon-test-ipp.md`。管理员 UAC 真实安装与资源管理器视觉确认受当前非提升会话限制，尚未执行，待安装验证。
- **版本**：图标资源与 IconHandler 自 0.4.0 引入并持续兼容；当前应用、安装包与 manifest 版本为 `0.6.0`。
