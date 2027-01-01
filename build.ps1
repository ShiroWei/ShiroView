[CmdletBinding()]
param(
    [ValidateSet('Debug', 'Release')]
    [string]$Configuration = 'Release',
    [switch]$SkipWeb,
    [switch]$SkipBootstrap,
    [switch]$Installer,
    [string]$IsccPath
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$appVersion = '0.6.0'
$webViewVersion = '1.0.4402.50'
$webViewFolder = Join-Path $root "packages\Microsoft.Web.WebView2.$webViewVersion"
$webProject = Join-Path $root 'src\web'
$distIndex = Join-Path $webProject 'dist\index.html'

function Find-MSBuild {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    $install = $null
    if (Test-Path $vswhere) {
        $install = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1
    }
    if (-not $install) {
        throw '未找到 Visual Studio 的 C++ 生成工具。请安装 Visual Studio 2022/2026 的“使用 C++ 的桌面开发”工作负载。'
    }
    $candidates = @(
        (Join-Path $install 'MSBuild\Current\Bin\amd64\MSBuild.exe'),
        (Join-Path $install 'MSBuild\Current\Bin\MSBuild.exe')
    )
    foreach ($candidate in $candidates) {
        if (Test-Path $candidate) { return $candidate }
    }
    throw "在 $install 中找不到 MSBuild.exe。"
}

function Find-Iscc {
    param([string]$Explicit)
    if ($Explicit) {
        if (Test-Path $Explicit) { return (Resolve-Path $Explicit).Path }
        throw "指定的 ISCC.exe 不存在：$Explicit"
    }
    if ($env:ISCC -and (Test-Path $env:ISCC)) { return $env:ISCC }
    $command = Get-Command ISCC.exe -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 7\ISCC.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 7\ISCC.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
        (Join-Path $env:ProgramFiles 'Inno Setup 7\ISCC.exe'),
        (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe')
    )
    foreach ($candidate in $candidates) {
        if (Test-Path $candidate) { return $candidate }
    }
    throw '未找到 Inno Setup 编译器 ISCC.exe。请安装 Inno Setup 7，或通过 -IsccPath 指定 ISCC.exe 路径。'
}

Push-Location $root
try {
    if (-not (Test-Path $webViewFolder)) {
        if ($SkipBootstrap) {
            throw "缺少 WebView2 SDK：$webViewFolder。去掉 -SkipBootstrap 后重试，或手动放置 NuGet 包。"
        }
        Write-Host '正在获取 Microsoft.Web.WebView2 SDK ...'
        New-Item -ItemType Directory -Force -Path (Split-Path $webViewFolder -Parent) | Out-Null
        $archive = Join-Path $env:TEMP "microsoft.web.webview2.$webViewVersion.zip"
        $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$webViewVersion/microsoft.web.webview2.$webViewVersion.nupkg"
        Invoke-WebRequest -Uri $url -OutFile $archive -UseBasicParsing
        $extract = Join-Path $env:TEMP "shiroview-webview2-$webViewVersion"
        if (Test-Path $extract) { Remove-Item -Recurse -Force $extract }
        Expand-Archive -Path $archive -DestinationPath $extract -Force
        $packageRoot = Get-ChildItem $extract -Directory | Where-Object { $_.Name -like 'Microsoft.Web.WebView2*' } | Select-Object -First 1
        if (-not $packageRoot) { $packageRoot = Get-Item $extract }
        Copy-Item -Path $packageRoot.FullName -Destination $webViewFolder -Recurse -Force
    }

    if (-not $SkipWeb) {
        if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
            throw '未找到 pnpm。请先安装 Node.js 与 pnpm，或使用 -SkipWeb 复用已有前端构建。'
        }
        Write-Host '正在构建 Web 编辑器 ...'
        Push-Location $webProject
        try {
            if (Test-Path 'pnpm-lock.yaml') {
                pnpm install --frozen-lockfile
            } else {
                pnpm install
            }
            if ($LASTEXITCODE -ne 0) { throw 'pnpm install 失败。' }
            pnpm run build
            if ($LASTEXITCODE -ne 0) { throw '前端构建失败。' }
        } finally {
            Pop-Location
        }
    }
    if (-not (Test-Path $distIndex)) {
        throw "找不到 $distIndex。请先构建前端，或不要使用 -SkipWeb。"
    }

    $msbuild = Find-MSBuild
    Write-Host '正在构建原生应用 ...'
    & $msbuild (Join-Path $root 'src\ShiroView.vcxproj') "/p:Configuration=$Configuration" '/p:Platform=x64' /m /nologo /v:minimal
    if ($LASTEXITCODE -ne 0) { throw 'MSBuild 构建失败。' }

    $exe = Join-Path $root "out\x64\$Configuration\ShiroView.exe"
    Write-Host "构建完成：$exe"

    # FFmpeg is an optional, user-installed component. Do not bundle it, and remove
    # stale copies so portable packaging cannot accidentally include it.
    $ffmpeg = Join-Path $root "out\x64\$Configuration\ffmpeg.exe"
    if (Test-Path $ffmpeg) {
        Remove-Item -LiteralPath $ffmpeg -Force
        Write-Host "已移除开发输出中的旧 ffmpeg.exe（FFmpeg 不随包分发）"
    }

    Write-Host '正在构建资源管理器图标处理器 ...'
    & $msbuild (Join-Path $root 'src\ShiroViewIcon.vcxproj') "/p:Configuration=$Configuration" '/p:Platform=x64' /m /nologo /v:minimal
    if ($LASTEXITCODE -ne 0) { throw '图标处理器构建失败。' }
    $iconDll = Join-Path $root "out\x64\$Configuration\ShiroViewIcon.dll"
    if (-not (Test-Path $iconDll)) { throw "图标处理器未生成：$iconDll" }
    Write-Host "构建完成：$iconDll"

    if ($Installer) {
        if ($Configuration -ne 'Release') {
            throw '安装包目前只支持 Release 构建。'
        }
        $iscc = Find-Iscc -Explicit $IsccPath
        $iss = Join-Path $root 'installer\ShiroView.iss'
        $iconBuildId = (Get-FileHash $iconDll -Algorithm SHA256).Hash.Substring(0, 16).ToLowerInvariant()
        Write-Host "正在构建安装包（图标处理器摘要 $iconBuildId） ..."
        & $iscc '/Qp' "/DMyAppVersion=$appVersion" "/DMyIconBuildId=$iconBuildId" $iss
        if ($LASTEXITCODE -ne 0) { throw '安装包构建失败。' }
        $setup = Join-Path $root "out\installer\ShiroView-$appVersion-Setup.exe"
        if (-not (Test-Path $setup)) { throw "安装包未生成：$setup" }
        Write-Host "安装包：$setup"
    }
} finally {
    Pop-Location
}
