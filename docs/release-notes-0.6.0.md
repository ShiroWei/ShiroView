# ShiroView 0.6.0

## 新增

- **视频播放**：独立视频标签页，MP4 / M4V / MOV / MKV / WebM 直接播放，M3U8/HLS 使用随包 hls.js；支持播放/暂停、音量、静音、真全屏、上下集、暂停后进度条预览缩略图、缓冲恢复和非活动视频暂停。
- **图片与视频导航**：同目录自然排序播放列表，工具栏按钮和键盘快捷键切换上一张/下一张、上一集/下一集，原地复用当前标签；视频切集保持宿主全屏。
- **文件列表侧栏**：VS Code 风格文件树，默认关闭；“全部”显示子文件夹和所有文件，子文件夹可展开/收起；“同类型”只显示当前类型可预览的文件；支持 `Ctrl+Shift+E` 和“查看”菜单。
- **Markdown 链接**：README 中的语言切换、相对文件链接和表格链接可在实时预览中直接点击跳转；源码模式可 Ctrl+点击。
- **Windows 音量合成器**：播放会话显示为 **ShiroView**，而不是 WebView2 运行时。
- **安装与许可**：安装包原地升级；完成页“打开 Windows 默认应用设置”默认不勾选。MIT、hls.js、WebView2、epub.js、localforage、Inno Setup 等第三方许可原文内嵌在 exe 中，可在“帮助 → 第三方许可”查看。
- **体积**：安装包约 10.7 MiB，便携 ZIP 约 9.2 MiB。

## 重要说明

- **本版本不包含 FFmpeg**。AVI、WMV、FLV、MPG 等格式需要用户自行安装 FFmpeg，并让程序能在 `PATH`、可执行文件同目录或 `SHIROVIEW_FFMPEG` 环境变量中找到它；未找到时应用会提示并提供下载入口。MP4、M4V、MOV、MKV、WebM 和 HLS 不受影响。
- HEVC/HDR/4K 解码依赖 WebView2 与系统解码器；HLS 不显示悬停缩略图。
- 超分辨率（超分）和帧插值（插帧）尚未实现，也不提供无效的 UI 开关。
- 需要 Windows x64 与 WebView2 Runtime（系统通常已内置）。

## 下载与安装

- `ShiroView-0.6.0-Setup.exe`：安装版，支持原地升级。
- `ShiroView-0.6.0-portable-win64.zip`：便携版。
- `SHA256SUMS-0.6.0.txt`：发布文件校验值。
