# 文件类型图标规范

状态：方案待确认。本文约定稳定的图标 ID、格式映射和生成规格；图标美术可以迭代，ID 与映射尽量不再变化。

## 1. 现状

### 应用内

应用内目前只有 **4 个通用文件字形**，全部内联在 [icons.ts](../src/web/src/icons.ts) 中，并由 `languageColor(language)` 着色：

| 字形 | 当前用于 | 说明 |
| --- | --- | --- |
| `fileText` | Markdown、纯文本及未识别文本 | Markdown 与普通文本无法区分 |
| `fileBrackets` | JSON、YAML、TOML | 三种数据格式共用一个字形 |
| `fileCode` | 27 个代码类语言 ID | JavaScript/TypeScript/JSX/TSX、Python、Rust、C/C++、HTML、CSS、XML、SVG 及所有新增代码语言共用 |
| `image` | 所有图片 | PNG/JPEG/WebP/GIF/BMP/ICO/AVIF/APNG/SVG 共用 |

- 出现位置：标签页（15px）、最近文件列表（16px）。
- 图标颜色由 `languageColor` 决定；语言名称在状态栏单独显示。
- 窗口、工具栏和菜单的 UI 图标不属于本清单。

### Windows 资源管理器

当前安装器只注册一个文件 ProgID `ShiroView.Document`，它的 `DefaultIcon` 指向 `ShiroView.exe,0`；`Applications\ShiroView.exe` 也只有一个 DefaultIcon。100 个关联扩展名都指向同一份图标，因此资源管理器里的 ShiroView 文件也全部显示同一个程序图标。

如果希望资源管理器也按格式区分图标，需要在生成图标后把单一 ProgID 拆成按图标分组的多份 ProgID，并为每组提供多尺寸 `.ico`。这是本规范之外的额外集成步骤。

## 2. 稳定图标清单（31 个）

- 30 个图标对应当前格式；`code` 是未来新增代码语言的统一回退图标。
- 建议字标最多 1–2 个字符；颜色为建议值，可在生成前统一调整。
- 图标 ID 是代码和资源文件使用的稳定契约；字标/图形是美术建议。

### 通用与媒体

| iconId | 覆盖的当前格式 | 建议字标/图形 | 建议颜色 |
| --- | --- | --- | --- |
| `markdown` | `.md`、`.markdown`、`.mdown`、`.mkd`、`.mdx`、`.mkdn`、`.mdwn`、`.mdtxt`、`.rmd` | `MD` | `#6AB7FF` |
| `text` | `.txt`、`.log` 及其他纯文本 | `≡` | `#96A0B0` |
| `image` | `.png`、`.apng`、`.jpg`、`.jpeg`、`.jfif`、`.jpe`、`.pjpeg`、`.pjp`、`.webp`、`.gif`、`.bmp`、`.ico`、`.avif`、`.svg` | 图片图形 | `#A8B3C4` |
| `code` | 未来未单独配图的代码语言（当前保留） | `<>` | `#7F8C9F` |

### 数据与 Web

| iconId | 覆盖的当前格式 | 建议字标/图形 | 建议颜色 |
| --- | --- | --- | --- |
| `json` | JSON、JSONC、JSON5、JSONL、NDJSON、GeoJSON、HAR | `{}` | `#F0B35A` |
| `yaml` | YAML、YML | `Y` | `#D48BFF` |
| `toml` | TOML | `T` | `#FF9A6A` |
| `html` | HTML、HTM、XHTML | `H` | `#FF8B7C` |
| `css` | CSS、SCSS、Sass、Less | `#` | `#6EC9FF` |
| `xml` | XML、XAML、PLIST、XSD、XSL、XSLT | `X` | `#B9A7FF` |

### 代码

| iconId | 覆盖的当前格式 | 建议字标/图形 | 建议颜色 |
| --- | --- | --- | --- |
| `javascript` | JS、MJS、CJS、JSX | `JS` | `#F2D05C` |
| `typescript` | TS、MTS、CTS、TSX | `TS` | `#5AA7FF` |
| `python` | PY、PYW、PYI | `PY` | `#79B8FF` |
| `rust` | RS | `RS` | `#FF9B6A` |
| `cpp` | C/C++：C、H、CC、CPP、CXX、HPP、HH、HXX、INO、IPP、TPP、INL | `C` | `#8BA7FF` |
| `csharp` | CS | `C#` | `#B48CFF` |
| `java` | JAVA | `J` | `#E8A33D` |
| `kotlin` | KT、KTS | `K` | `#C08CFF` |
| `scala` | SCALA、SC、SBT | `S` | `#E06C75` |
| `dart` | DART | `D` | `#4BB7D6` |
| `go` | GO | `G` | `#63D0E3` |
| `ruby` | RB、RAKE、GEMSPEC | `RB` | `#FF6B6B` |
| `swift` | SWIFT | `SW` | `#FF9D6C` |
| `lua` | LUA | `L` | `#6A9CFF` |
| `perl` | PL、PM | `P` | `#7DA7D9` |
| `r` | R | `R` | `#6DB3F2` |
| `shell` | SH、BASH、ZSH、KSH | `SH` | `#89E051` |
| `powershell` | PS1、PSM1、PSD1 | `PS` | `#7AA7FF` |
| `sql` | SQL | 数据库圆柱图形 | `#E6C07B` |
| `diff` | DIFF、PATCH | `±` | `#B8C7D9` |
| `dockerfile` | Dockerfile、Containerfile、`.dockerfile` | 容器/箱体图形（避免直接使用商标图形） | `#3FA9F5` |

## 3. 映射规则

- `iconId` 原则上与 `LanguageId` 同名；以下映射固定：
  - `jsx` → `javascript`
  - `tsx` → `typescript`
  - `svg` → `image`（宿主将 `.svg` 作为图片预览打开）
  - 未单独配图的新代码语言 → `code`
- C 与 C++ 共用 `cpp` 语言 ID 和一个 `C` 图标。如果要拆成两个图标，需要先把语言识别拆成 C/C++ 两个 ID。
- 所有扩展名别名共用所属语言的图标，不为单个扩展名单独建图标。
- 未来新增代码格式默认映射到 `code`；只有明确决定增加专用图标时才新增 iconId。
- 当前 100 个扩展名全部通过语言检测归入上述图标；不新增其他文件图标。

## 4. AI 生成规格（建议）

### 推荐形式

**统一的彩色圆角方形字标徽章**：同一形状、同一圆角、同一字体，用颜色和 1–2 个字符的图形/字标区分格式。15–16px 显示时，这种形式比复杂标志或纯线条更容易辨认。

- 每个图标单独生成：512×512 PNG，透明背景。
- 徽章主体为正方形并居中，建议占画布约 86%；圆角半径统一、无描边、无渐变、无阴影、无纹理。
- 主色使用上表；字标使用高对比度单色（浅色底用深色字，深色底用白字）。
- 字标最多 2 个字符，粗体无衬线字体，居中；图形类（图片、SQL、Dockerfile、通用代码）使用简洁图标，线宽和风格统一。
- 全套图标使用同一个模板/提示词结构；生成后必须缩到 16px 检查是否还能分辨。
- `dockerfile`、`sql` 不使用真实厂商商标（例如 Docker 鲸鱼、Oracle 标志），改用通用容器/数据库图形。

### AI 生成注意事项

AI 图像模型对精确字母的处理经常不稳定。更稳妥的做法是：

1. 让 AI 生成无字底板或整体风格参考；
2. 字标用统一的 SVG 字体在代码或矢量工具中叠加，保证 31 个图标字形一致；
3. 或者逐个生成后人工检查并重做字符不正确的图标。

如果采用纯单色线框风格（沿用现有 UI 线性图标），也可以沿用 `languageColor` 着色，但 31 个图标在 15px 下的一致性更难保证，不推荐作为首选。

### 提示词模板

```text
为 ShiroView 设计一枚文件类型图标，图标 ID：{iconId}。
覆盖格式：{formats}
字标/图形：{mark}
主色：{color}
风格：整套图标统一使用扁平圆角方形徽章；512×512 透明 PNG；
主体居中，圆角、留白、字体、线宽全部与同套其他图标一致；
纯色平涂，无渐变、无阴影、无纹理、无描边高光；
字标最多两个字符，粗体无衬线，颜色与底色对比清晰；
不要使用厂商商标，不要添加额外文字或装饰。
```

## 5. 集成与版本计划

- 图标文件建议按 ID 命名，例如 `file-<iconId>.png` 或 `file-<iconId>.svg`；代码中保留一个语言 → iconId 的映射，之后新增语言只改映射。
- 应用内接入：替换 `fileIcon` 的 4 个通用字形；标签页/最近文件图标按新资源显示；必要时把 15px 图标提升到 16px。
- Windows 资源管理器接入（可选）：为每个 iconId 生成多尺寸 `.ico`，生成独立 ProgID 和扩展名映射；目前安装包里的 100 个扩展名仍共用 `ShiroView.Document` 程序图标。
- Markdown 内嵌图片、窗口/工具栏 UI 图标不在此清单内。
- 版本号：当前应用、setup、manifest、README 仍为 `0.1.0`。图标落地后建议统一切到 `0.2.0`，同步 `build.ps1`、`installer/ShiroView.iss`、`src/app.manifest` 和发布文件名。
