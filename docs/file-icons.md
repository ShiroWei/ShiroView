# 文件类型图标规范

状态：已接入应用内文件图标（ShiroView 0.3.0）。Windows 资源管理器仍共用 `ShiroView.exe` 程序图标，按类型区分资源管理器图标尚未接入。

## 1. 当前实现

- 图标资源位于 `src/web/src/assets/file-icons/<iconId>.png`，统一为 96×96 透明 PNG；代码中的稳定映射在 [icons.ts](../src/web/src/icons.ts)。
- 标签页与最近文件都使用 `fileIcon(language, 18)`，图标显示为 18px；图标使用自己的淡蓝色发光文件页底色与粉/蓝渐变图形，不再由 `languageColor` 着色。
- 采用用户提供的 35 格图标网格：31 个清单图标全部采用，并额外采用网格最后一格的 `pdf` 图标，共 32 个。网格中剩余的 3 个重复备选（2 个通用代码、1 个图片）未使用。
- 网格没有 EPUB 图标，`epub.png` 为按同一视觉语言生成的临时图标；后续只需替换同名 PNG，不修改映射。
- 文件识别：`.pdf`、`.epub` 由宿主返回对应 kind，语言检测识别为 `pdf`/`epub`；`detectLanguage` 同时识别栅格图片扩展名，保证最近文件中的图片显示图片图标。
- 本轮格式列表现有 102 个已注册扩展名；应用内图标共 33 个（31 个清单图标 + `pdf` + `epub`）。

## 2. 稳定图标清单（33 个）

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

## 5. 资源管理器与版本

- Windows 资源管理器当前仍只为所有扩展名注册一个 ProgID `ShiroView.Document`，其 `DefaultIcon` 指向 `ShiroView.exe,0`；102 个关联扩展名共享该图标。
- 若以后也要在资源管理器中按类型显示图标，需要为每个 iconId 生成多尺寸 `.ico`，拆分为按图标分组的 ProgID，并同步扩展名映射；这是独立于本轮应用内图标的改动。
- 图标、应用、安装包与 manifest 版本已统一为 `0.3.0`。
