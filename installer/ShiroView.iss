; ShiroView Windows 安装包（Inno Setup 7）
; 构建： build.ps1 -Configuration Release -Installer
; 输出： out\installer\ShiroView-0.6.0-Setup.exe

#define MyAppName "ShiroView"
#ifndef MyAppVersion
  #define MyAppVersion "0.6.0"
#endif
#ifndef MyIconBuildId
  #define MyIconBuildId "local"
#endif
#define MyAppPublisher "Shiro_Wei"

[Setup]
AppId={{BCF3337D-3404-4AA0-B884-5313924FE1C8}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppCopyright=Copyright (c) 2026 Shiro_Wei
VersionInfoVersion={#MyAppVersion}.0
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}.0
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} 安装程序
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
DisableWelcomePage=no
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\out\installer
OutputBaseFilename=ShiroView-{#MyAppVersion}-Setup
SetupIconFile=..\src\ShiroView.ico
UninstallDisplayIcon={app}\ShiroView.exe
UninstallDisplayName={#MyAppName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern dynamic
CloseApplications=yes
; 图标处理器按版本和内容摘要命名，安装时只创建不存在的新文件，不覆盖 Explorer 已加载的旧 DLL。
CloseApplicationsFilter=*.exe
RestartApplications=no
ChangesAssociations=yes
; 检测到同一 AppId 的旧安装时沿用旧目录并跳过目录页；没有旧安装时仍可正常选择目录。
UsePreviousAppDir=yes
DisableDirPage=auto
UsePreviousTasks=yes

[Languages]
Name: "zhcn"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Tasks]
Name: "associations"; Description: "常用格式关联 — 加入“打开方式”和默认应用列表（不勾选：不改现有打开方式）"; GroupDescription: "按需选择（其余组件会自动安装）："
Name: "contextmenu"; Description: "文件右键菜单 — 添加“用 ShiroView 打开”（不勾选：不添加到右键菜单）"; GroupDescription: "按需选择（其余组件会自动安装）："
Name: "desktopicon"; Description: "桌面快捷方式 — 在桌面创建快捷方式（不勾选：仍可从开始菜单启动）"; GroupDescription: "快捷方式："; Flags: unchecked

[Messages]
WizardSelectTasks=选择安装选项
SelectTasksDesc=只保留常用选项，其余组件会自动安装。
SelectTasksLabel2=按需选择以下常用功能；不勾选也不会影响基础使用，完成后点击“下一步”。
FinishedLabel=ShiroView 已安装完成。可以直接双击文件打开，或从开始菜单启动。默认应用设置不会自动打开；需要时请勾选下方的“打开 Windows 默认应用设置”，或稍后运行开始菜单中的“ShiroView 默认应用设置”。
FinishedLabelNoIcons=ShiroView 已安装完成。可以直接双击文件打开，或从开始菜单启动。默认应用设置不会自动打开；需要时请勾选下方的“打开 Windows 默认应用设置”，或稍后运行开始菜单中的“ShiroView 默认应用设置”。

[Files]
Source: "..\out\x64\Release\ShiroView.exe"; DestDir: "{app}"; Flags: ignoreversion
; 文件名包含版本和图标 DLL 的 SHA-256 前 16 位；onlyifdoesntexist 保证同内容重装时不会尝试覆盖 Explorer 正在使用的文件。
Source: "..\out\x64\Release\ShiroViewIcon.dll"; DestDir: "{app}"; DestName: "ShiroViewIcon-{#MyAppVersion}-{#MyIconBuildId}.dll"; Flags: onlyifdoesntexist
Source: "..\installer\icons\*"; DestDir: "{app}\file-icons"; Flags: ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\README.zh.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\THIRD_PARTY_NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\docs\*"; DestDir: "{app}\docs"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\samples\*"; DestDir: "{app}\samples"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\third_party\webview2\*"; DestDir: "{app}\third_party\webview2"; Flags: ignoreversion
Source: "..\third_party\inno\*"; DestDir: "{app}\third_party\inno"; Flags: ignoreversion
Source: "..\third_party\epubjs\*"; DestDir: "{app}\third_party\epubjs"; Flags: ignoreversion
Source: "..\third_party\localforage\*"; DestDir: "{app}\third_party\localforage"; Flags: ignoreversion
Source: "..\third_party\hlsjs\*"; DestDir: "{app}\third_party\hlsjs"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\ShiroView"; Filename: "{app}\ShiroView.exe"; IconFilename: "{app}\ShiroView.exe"; Comment: "启动 ShiroView"
Name: "{autoprograms}\ShiroView 默认应用设置"; Filename: "{app}\ShiroView.exe"; Parameters: "--open-default-apps"; IconFilename: "{app}\ShiroView.exe"; Comment: "在 Windows 设置中将 ShiroView 设为 Markdown 等文件的默认程序"; Tasks: associations
Name: "{autodesktop}\ShiroView"; Filename: "{app}\ShiroView.exe"; IconFilename: "{app}\ShiroView.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\ShiroView.exe"; Description: "启动 ShiroView"; Flags: nowait postinstall skipifsilent runasoriginaluser
Filename: "{app}\ShiroView.exe"; Parameters: "--open-default-apps"; Description: "打开 Windows 默认应用设置（可选；将 ShiroView 设为 Markdown 等文件的默认程序）"; Flags: nowait postinstall skipifsilent runasoriginaluser unchecked; Tasks: associations
Filename: "{sys}\ie4uinit.exe"; Parameters: "-show"; Description: "刷新资源管理器图标缓存"; Flags: runhidden waituntilterminated postinstall skipifsilent runasoriginaluser skipifdoesntexist

[Registry]
; 文件 ProgID（用于默认应用列表）
Root: HKLM; Subkey: "Software\Classes\ShiroView.Document"; ValueType: string; ValueName: ""; ValueData: "ShiroView"; Flags: uninsdeletekey; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\ShiroView.Document\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\ShiroView.exe,0"; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\ShiroView.Document\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\ShiroView.exe"" ""%1"""; Tasks: associations

; 资源管理器按格式显示的图标处理器（同时兼容已有的 ShiroView.Document 与 Applications\ShiroView.exe 默认关联）
Root: HKLM; Subkey: "Software\Classes\CLSID\{{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}"; ValueType: string; ValueName: ""; ValueData: "ShiroView File Icon Handler"; Flags: uninsdeletekey; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\CLSID\{{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}\InprocServer32"; ValueType: string; ValueName: ""; ValueData: "{app}\ShiroViewIcon-{#MyAppVersion}-{#MyIconBuildId}.dll"; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\CLSID\{{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}\InprocServer32"; ValueType: string; ValueName: "ThreadingModel"; ValueData: "Apartment"; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\ShiroView.Document\ShellEx\IconHandler"; ValueType: string; ValueName: ""; ValueData: "{{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}"; Flags: uninsdeletekey; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\ShellEx\IconHandler"; ValueType: string; ValueName: ""; ValueData: "{{AAF7FAFC-328E-4A47-ACE6-C066B609A42E}"; Flags: uninsdeletekey; Tasks: associations

; 可执行文件注册（用于“打开方式”）
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "ShiroView"; Flags: uninsdeletekey; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\ShiroView.exe,0"; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\ShiroView.exe"" ""%1"""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".md"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".markdown"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mdown"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mkd"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mdx"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".txt"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".log"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".json"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jsonc"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".json5"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".yaml"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".yml"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".toml"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".js"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mjs"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".cjs"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jsx"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ts"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mts"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".cts"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".tsx"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".py"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pyw"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".rs"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".c"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".h"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".cc"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".cpp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".cxx"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".hpp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".hh"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".hxx"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ino"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".html"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".htm"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".css"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".scss"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".xml"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".xaml"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".plist"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".svg"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".png"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jpg"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jpeg"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".webp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".gif"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".bmp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ico"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".avif"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mkdn"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mdwn"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mdtxt"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".rmd"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jsonl"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ndjson"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".geojson"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".har"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".xhtml"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".xsd"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".xsl"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".xslt"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ipp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".tpp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".inl"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pyi"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".sass"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".less"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jfif"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".jpe"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pjpeg"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pjp"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".apng"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".sh"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".bash"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".zsh"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ksh"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ps1"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".psm1"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".psd1"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".go"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".java"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".cs"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".kt"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".kts"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".scala"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".sc"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".sbt"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".dart"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".rb"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".rake"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".gemspec"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".swift"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".lua"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pl"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pm"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".r"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".sql"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".diff"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".patch"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".dockerfile"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".pdf"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".epub"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".m3u8"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".m4v"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mkv"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mov"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mp4"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mpeg"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".mpg"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".ogv"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".avi"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".flv"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".webm"; ValueData: ""; Tasks: associations
Root: HKLM; Subkey: "Software\Classes\Applications\ShiroView.exe\SupportedTypes"; ValueType: string; ValueName: ".wmv"; ValueData: ""; Tasks: associations

; 默认应用（Capabilities）
Root: HKLM; Subkey: "Software\ShiroView"; ValueType: string; ValueName: "InstallVersion"; ValueData: "{#MyAppVersion}"; Flags: uninsdeletekey; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "ShiroView"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "启动迅速、界面简洁的 Windows 文件查看与编辑工具"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities"; ValueType: string; ValueName: "ApplicationIcon"; ValueData: "{app}\ShiroView.exe,0"; Tasks: associations
Root: HKLM; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "ShiroView"; ValueData: "Software\ShiroView\Capabilities"; Flags: uninsdeletevalue; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".md"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".markdown"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mdown"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mkd"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mdx"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".txt"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".log"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".json"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jsonc"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".json5"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".yaml"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".yml"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".toml"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".js"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mjs"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".cjs"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jsx"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ts"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mts"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".cts"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".tsx"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".py"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pyw"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".rs"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".c"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".h"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".cc"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".cpp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".cxx"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".hpp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".hh"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".hxx"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ino"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".html"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".htm"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".css"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".scss"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xml"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xaml"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".plist"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".svg"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".png"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jpg"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jpeg"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".webp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".gif"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".bmp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ico"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".avif"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mkdn"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mdwn"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mdtxt"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".rmd"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jsonl"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ndjson"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".geojson"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".har"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xhtml"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xsd"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xsl"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xslt"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ipp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".tpp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".inl"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pyi"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".sass"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".less"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jfif"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".jpe"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pjpeg"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pjp"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".apng"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".sh"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".bash"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".zsh"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ksh"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ps1"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".psm1"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".psd1"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".go"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".java"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".cs"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".kt"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".kts"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".scala"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".sc"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".sbt"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".dart"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".rb"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".rake"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".gemspec"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".swift"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".lua"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pl"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pm"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".r"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".sql"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".diff"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".patch"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".dockerfile"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pdf"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".epub"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".m3u8"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".m4v"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mkv"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mov"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mp4"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mpeg"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".mpg"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ogv"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".avi"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".flv"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".webm"; ValueData: "ShiroView.Document"; Tasks: associations
Root: HKLM; Subkey: "Software\ShiroView\Capabilities\FileAssociations"; ValueType: string; ValueName: ".wmv"; ValueData: "ShiroView.Document"; Tasks: associations

; 命令行可通过 ShiroView 启动
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\App Paths\ShiroView.exe"; ValueType: string; ValueName: ""; ValueData: "{app}\ShiroView.exe"; Flags: uninsdeletekey

; 文件右键菜单“用 ShiroView 打开”
Root: HKLM; Subkey: "Software\Classes\*\shell\ShiroView"; ValueType: string; ValueName: ""; ValueData: "用 ShiroView 打开"; Flags: uninsdeletekey; Tasks: contextmenu
Root: HKLM; Subkey: "Software\Classes\*\shell\ShiroView"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\ShiroView.exe,0"; Tasks: contextmenu
Root: HKLM; Subkey: "Software\Classes\*\shell\ShiroView\command"; ValueType: string; ValueName: ""; ValueData: """{app}\ShiroView.exe"" ""%1"""; Tasks: contextmenu
