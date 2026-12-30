#include "FileService.h"
#include "resource.h"

#include <windows.h>
#include <dwmapi.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <shobjidl.h>
#include <wrl.h>
#include <WebView2.h>
#include <WebView2EnvironmentOptions.h>

#include <winrt/Windows.Data.Json.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Foundation.h>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <iterator>
#include <memory>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>

namespace
{
using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
using JsonObject = winrt::Windows::Data::Json::JsonObject;
using JsonArray = winrt::Windows::Data::Json::JsonArray;
using JsonValue = winrt::Windows::Data::Json::JsonValue;

constexpr wchar_t kWindowClass[] = L"ShiroView.MainWindow";
constexpr wchar_t kWebOrigin[] = L"https://shiroview.local";
constexpr wchar_t kWebStartUrl[] = L"https://shiroview.local/index.html";
// HTML previews get their own origin so page scripts can use same-origin
// resources, storage and module scripts without being able to reach the app UI.
constexpr wchar_t kPreviewOrigin[] = L"https://preview.shiroview.local";
constexpr char kPreviewFrameHtml[] = R"SHIRO(<!doctype html>
<html><head><meta charset="utf-8"><title>ShiroView Preview</title>
<style>html,body{margin:0;min-height:100%}</style></head><body>
<script>
(function () {
  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || event.origin !== 'https://shiroview.local') return;
    var data = event.data;
    if (!data || data.type !== 'shiroview-html-preview-render' || typeof data.html !== 'string') return;
    document.open();
    document.write(data.html);
    document.close();
  });
})();
</script></body></html>)SHIRO";
constexpr int kDefaultWidth = 1240;
constexpr int kDefaultHeight = 820;
constexpr int kMinimumWidth = 820;
constexpr int kMinimumHeight = 540;
constexpr int kResizeBorder = 5;

winrt::hstring H(std::wstring_view value)
{
    return winrt::hstring(value.data(), static_cast<uint32_t>(value.size()));
}

std::wstring Ws(const winrt::hstring& value)
{
    return std::wstring(value.c_str(), value.size());
}

JsonValue JsString(std::wstring_view value)
{
    return JsonValue::CreateStringValue(H(value));
}

JsonValue JsBool(bool value)
{
    return JsonValue::CreateBooleanValue(value);
}

JsonValue JsNumber(double value)
{
    return JsonValue::CreateNumberValue(value);
}

void SetString(JsonObject& object, const wchar_t* key, std::wstring_view value)
{
    object.SetNamedValue(H(key), JsString(value));
}

void SetBool(JsonObject& object, const wchar_t* key, bool value)
{
    object.SetNamedValue(H(key), JsBool(value));
}

void SetNumber(JsonObject& object, const wchar_t* key, double value)
{
    object.SetNamedValue(H(key), JsNumber(value));
}

std::wstring GetString(const JsonObject& object, const wchar_t* key, std::wstring_view fallback = {})
{
    try
    {
        return Ws(object.GetNamedString(H(key)));
    }
    catch (...)
    {
        return std::wstring(fallback);
    }
}

bool GetBool(const JsonObject& object, const wchar_t* key, bool fallback = false)
{
    try
    {
        return object.GetNamedBoolean(H(key));
    }
    catch (...)
    {
        return fallback;
    }
}

double GetNumber(const JsonObject& object, const wchar_t* key, double fallback = -1)
{
    try
    {
        return object.GetNamedNumber(H(key));
    }
    catch (...)
    {
        return fallback;
    }
}

std::filesystem::path DataFolder()
{
    wchar_t overrideFolder[32768]{};
    const DWORD overrideLength = GetEnvironmentVariableW(
        L"SHIROVIEW_USER_DATA", overrideFolder, static_cast<DWORD>(std::size(overrideFolder)));
    if (overrideLength > 0 && overrideLength < std::size(overrideFolder))
        return std::filesystem::path(overrideFolder);

    PWSTR raw = nullptr;
    const HRESULT result = SHGetKnownFolderPath(FOLDERID_LocalAppData, KF_FLAG_DEFAULT, nullptr, &raw);
    std::unique_ptr<wchar_t, decltype(&CoTaskMemFree)> path(raw, CoTaskMemFree);
    return SUCCEEDED(result) && path ? std::filesystem::path(path.get()) / L"ShiroView" : std::filesystem::path{};
}

std::filesystem::path SettingsFile()
{
    const auto folder = DataFolder();
    if (folder.empty())
        return {};
    return folder / L"settings.ini";
}

std::wstring ReadIniString(const wchar_t* section, const wchar_t* key, const wchar_t* fallback = L"")
{
    const auto file = SettingsFile();
    if (file.empty())
        return fallback;
    wchar_t buffer[512]{};
    GetPrivateProfileStringW(section, key, fallback, buffer, static_cast<DWORD>(std::size(buffer)), file.c_str());
    return buffer;
}

int ReadIniInt(const wchar_t* section, const wchar_t* key, int fallback)
{
    const std::wstring value = ReadIniString(section, key, L"");
    if (value.empty())
        return fallback;
    wchar_t* end = nullptr;
    const long parsed = wcstol(value.c_str(), &end, 10);
    return end && *end == L'\0' ? static_cast<int>(parsed) : fallback;
}

void WriteIniString(const wchar_t* section, const wchar_t* key, const std::wstring& value)
{
    const auto file = SettingsFile();
    if (file.empty())
        return;
    std::error_code error;
    std::filesystem::create_directories(file.parent_path(), error);
    WritePrivateProfileStringW(section, key, value.c_str(), file.c_str());
}

void WriteIniInt(const wchar_t* section, const wchar_t* key, int value)
{
    WriteIniString(section, key, std::to_wstring(value));
}

std::string PercentDecode(std::string_view value)
{
    std::string out;
    out.reserve(value.size());
    const auto hexValue = [](char c) -> int {
        if (c >= '0' && c <= '9')
            return c - '0';
        if (c >= 'a' && c <= 'f')
            return c - 'a' + 10;
        if (c >= 'A' && c <= 'F')
            return c - 'A' + 10;
        return -1;
    };
    for (std::size_t i = 0; i < value.size(); ++i)
    {
        if (value[i] == '%' && i + 2 < value.size())
        {
            const int high = hexValue(value[i + 1]);
            const int low = hexValue(value[i + 2]);
            if (high >= 0 && low >= 0)
            {
                out.push_back(static_cast<char>((high << 4) | low));
                i += 2;
                continue;
            }
        }
        out.push_back(value[i]);
    }
    return out;
}

std::wstring LowerWide(std::wstring value)
{
    if (!value.empty())
        CharLowerBuffW(value.data(), static_cast<DWORD>(value.size()));
    return value;
}

bool ReadResourceBytes(int id, std::vector<uint8_t>& out)
{
    out.clear();
    const HMODULE module = GetModuleHandleW(nullptr);
    const HRSRC resource = FindResourceW(module, MAKEINTRESOURCEW(id), RT_RCDATA);
    if (!resource)
        return false;
    const HGLOBAL loaded = LoadResource(module, resource);
    const void* data = loaded ? LockResource(loaded) : nullptr;
    const DWORD size = SizeofResource(module, resource);
    if (!data || size == 0)
        return false;
    const auto* bytes = static_cast<const uint8_t*>(data);
    out.assign(bytes, bytes + size);
    return true;
}

std::vector<std::wstring> StartupFiles()
{
    std::vector<std::wstring> files;
    int argc = 0;
    LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!argv)
        return files;
    for (int i = 1; i < argc; ++i)
    {
        std::wstring argument = argv[i];
        if (argument.empty() || argument[0] == L'-')
            continue;
        std::error_code error;
        const auto absolute = std::filesystem::absolute(argument, error);
        files.push_back(error ? argument : absolute.wstring());
    }
    LocalFree(argv);
    return files;
}

bool HasCommandLineFlag(const wchar_t* flag)
{
    int argc = 0;
    LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!argv)
        return false;
    bool found = false;
    for (int i = 1; i < argc; ++i)
    {
        if (CompareStringOrdinal(argv[i], -1, flag, -1, TRUE) == CSTR_EQUAL)
        {
            found = true;
            break;
        }
    }
    LocalFree(argv);
    return found;
}

void OpenDefaultAppsSettings()
{
    ShellExecuteW(nullptr, L"open", L"ms-settings:defaultapps?registeredAppUser=ShiroView", nullptr, nullptr, SW_SHOWNORMAL);
}

class AppState final : public std::enable_shared_from_this<AppState>
{
public:
    AppState() = default;
    AppState(const AppState&) = delete;
    AppState& operator=(const AppState&) = delete;

    ~AppState()
    {
        if (controller_)
        {
            controller_->Close();
            controller_.Reset();
        }
        webview_.Reset();
        environment_.Reset();
    }

    bool Create(HINSTANCE instance)
    {
        instance_ = instance;
        startupPaths_ = StartupFiles();
        LoadState();
        if (!ReadResourceBytes(IDR_WEB_INDEX, indexBytes_))
            return false;

        WNDCLASSEXW windowClass{ sizeof(windowClass) };
        windowClass.style = CS_DBLCLKS;
        windowClass.lpfnWndProc = WindowProc;
        windowClass.hInstance = instance_;
        windowClass.hIcon = LoadIconW(instance_, MAKEINTRESOURCEW(IDI_SHIROVIEW));
        windowClass.hIconSm = windowClass.hIcon;
        windowClass.hCursor = LoadCursorW(nullptr, IDC_ARROW);
        windowClass.lpszClassName = kWindowClass;
        if (!RegisterClassExW(&windowClass) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS)
            return false;

        window_ = CreateWindowExW(WS_EX_APPWINDOW, kWindowClass, L"ShiroView",
            WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN,
            normalRect_.left, normalRect_.top, normalRect_.right - normalRect_.left,
            normalRect_.bottom - normalRect_.top, nullptr, nullptr, instance_, this);
        if (!window_)
            return false;

        const MARGINS frame{ 1, 1, 1, 1 };
        DwmExtendFrameIntoClientArea(window_, &frame);
        const DWM_WINDOW_CORNER_PREFERENCE corners = DWMWCP_ROUND;
        DwmSetWindowAttribute(window_, DWMWA_WINDOW_CORNER_PREFERENCE, &corners, sizeof(corners));
        UpdateThemeVisuals();

        ShowWindow(window_, startMaximized_ ? SW_SHOWMAXIMIZED : SW_SHOW);
        UpdateWindow(window_);
        StartWebView();
        return true;
    }

    void Shutdown()
    {
        closed_ = true;
        if (controller_)
        {
            controller_->Close();
            controller_.Reset();
        }
    }

private:
    static LRESULT CALLBACK WindowProc(HWND window, UINT message, WPARAM wparam, LPARAM lparam)
    {
        AppState* state = nullptr;
        if (message == WM_NCCREATE)
        {
            const auto* create = reinterpret_cast<const CREATESTRUCTW*>(lparam);
            state = static_cast<AppState*>(create->lpCreateParams);
            if (state)
            {
                state->window_ = window;
                SetWindowLongPtrW(window, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(state));
            }
        }
        else
        {
            state = reinterpret_cast<AppState*>(GetWindowLongPtrW(window, GWLP_USERDATA));
        }
        if (!state)
            return DefWindowProcW(window, message, wparam, lparam);
        return state->HandleMessage(message, wparam, lparam);
    }

    LRESULT HandleMessage(UINT message, WPARAM wparam, LPARAM lparam)
    {
        switch (message)
        {
        case WM_NCCALCSIZE:
            if (wparam && window_ && IsZoomed(window_))
            {
                auto* parameters = reinterpret_cast<NCCALCSIZE_PARAMS*>(lparam);
                const UINT dpi = GetDpiForWindow(window_);
                const int frameX = GetSystemMetricsForDpi(SM_CXSIZEFRAME, dpi) +
                    GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi);
                const int frameY = GetSystemMetricsForDpi(SM_CYSIZEFRAME, dpi) +
                    GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi);
                parameters->rgrc[0].left += frameX;
                parameters->rgrc[0].right -= frameX;
                parameters->rgrc[0].top += frameY;
                parameters->rgrc[0].bottom -= frameY;
            }
            return 0;
        case WM_NCACTIVATE:
            return DefWindowProcW(window_, message, wparam, -1);
        case WM_NCPAINT:
            return 0;
        case WM_ERASEBKGND:
            return 1;
        case WM_PAINT:
        {
            PAINTSTRUCT paint{};
            const HDC dc = BeginPaint(window_, &paint);
            SetDCBrushColor(dc, BackgroundColor());
            FillRect(dc, &paint.rcPaint, static_cast<HBRUSH>(GetStockObject(DC_BRUSH)));
            EndPaint(window_, &paint);
            return 0;
        }
        case WM_SIZE:
            if (wparam == SIZE_RESTORED && !IsIconic(window_))
            {
                GetWindowRect(window_, &normalRect_);
            }
            FitView();
            NotifyWindowState();
            return 0;
        case WM_MOVE:
            if (controller_)
                controller_->NotifyParentWindowPositionChanged();
            return 0;
        case WM_DPICHANGED:
        {
            const auto* bounds = reinterpret_cast<const RECT*>(lparam);
            SetWindowPos(window_, nullptr, bounds->left, bounds->top, bounds->right - bounds->left,
                bounds->bottom - bounds->top, SWP_NOZORDER | SWP_NOACTIVATE);
            if (!IsZoomed(window_))
                normalRect_ = *bounds;
            FitView();
            return 0;
        }
        case WM_GETMINMAXINFO:
        {
            auto* info = reinterpret_cast<MINMAXINFO*>(lparam);
            const UINT dpi = GetDpiForWindow(window_);
            info->ptMinTrackSize.x = MulDiv(kMinimumWidth, static_cast<int>(dpi ? dpi : 96), 96);
            info->ptMinTrackSize.y = MulDiv(kMinimumHeight, static_cast<int>(dpi ? dpi : 96), 96);
            return 0;
        }
        case WM_SETFOCUS:
            if (controller_)
                controller_->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
            return 0;
        case WM_CLOSE:
            OnCloseRequested();
            return 0;
        case WM_DESTROY:
            if (window_)
            {
                if (controller_)
                {
                    controller_->Close();
                    controller_.Reset();
                }
                webview_.Reset();
                environment_.Reset();
            }
            closed_ = true;
            SaveState();
            PostQuitMessage(0);
            return 0;
        case WM_NCDESTROY:
            SetWindowLongPtrW(window_, GWLP_USERDATA, 0);
            window_ = nullptr;
            return 0;
        default:
            return DefWindowProcW(window_, message, wparam, lparam);
        }
    }

    void LoadState()
    {
        RECT work{};
        SystemParametersInfoW(SPI_GETWORKAREA, 0, &work, 0);
        const UINT dpi = GetDpiForSystem();
        const int workWidth = work.right - work.left;
        const int workHeight = work.bottom - work.top;
        const int width = std::min(MulDiv(kDefaultWidth, static_cast<int>(dpi), 96), workWidth - MulDiv(60, static_cast<int>(dpi), 96));
        const int height = std::min(MulDiv(kDefaultHeight, static_cast<int>(dpi), 96), workHeight - MulDiv(60, static_cast<int>(dpi), 96));
        normalRect_ = { work.left + (workWidth - width) / 2, work.top + (workHeight - height) / 2,
            work.left + (workWidth - width) / 2 + width, work.top + (workHeight - height) / 2 + height };

        const int left = ReadIniInt(L"window", L"left", INT_MIN);
        const int top = ReadIniInt(L"window", L"top", INT_MIN);
        const int savedWidth = ReadIniInt(L"window", L"width", 0);
        const int savedHeight = ReadIniInt(L"window", L"height", 0);
        if (left != INT_MIN && top != INT_MIN && savedWidth > 0 && savedHeight > 0)
        {
            const RECT candidate{ left, top, left + savedWidth, top + savedHeight };
            if (MonitorFromRect(&candidate, MONITOR_DEFAULTTONULL))
                normalRect_ = candidate;
        }
        startMaximized_ = ReadIniString(L"window", L"maximized", L"0") == L"1";
        dark_ = ReadIniString(L"appearance", L"theme", L"dark") != L"light";
    }

    void SaveState() const
    {
        WriteIniInt(L"window", L"left", normalRect_.left);
        WriteIniInt(L"window", L"top", normalRect_.top);
        WriteIniInt(L"window", L"width", normalRect_.right - normalRect_.left);
        WriteIniInt(L"window", L"height", normalRect_.bottom - normalRect_.top);
        WriteIniString(L"window", L"maximized", IsZoomed(window_) ? L"1" : L"0");
    }

    COLORREF BackgroundColor() const
    {
        return dark_ ? RGB(30, 31, 34) : RGB(255, 255, 255);
    }

    void UpdateThemeVisuals()
    {
        if (!window_ && !controller_)
            return;
        if (window_)
        {
            const COLORREF border = dark_ ? RGB(48, 50, 56) : RGB(211, 215, 222);
            DwmSetWindowAttribute(window_, DWMWA_BORDER_COLOR, &border, sizeof(border));
            InvalidateRect(window_, nullptr, FALSE);
        }
        if (controller_)
        {
            ComPtr<ICoreWebView2Controller2> controller2;
            if (SUCCEEDED(controller_.As(&controller2)) && controller2)
            {
                const COLORREF background = BackgroundColor();
                COREWEBVIEW2_COLOR color{};
                color.A = 255;
                color.R = GetRValue(background);
                color.G = GetGValue(background);
                color.B = GetBValue(background);
                controller2->put_DefaultBackgroundColor(color);
            }
        }
    }

    void FitView() const
    {
        if (!controller_ || !window_)
            return;
        RECT bounds{};
        GetClientRect(window_, &bounds);
        controller_->put_Bounds(bounds);
    }

    void StartWebView()
    {
        std::filesystem::path data = DataFolder();
        if (data.empty())
            data = std::filesystem::temp_directory_path() / L"ShiroView";
        data /= L"WebView2";
        std::error_code error;
        std::filesystem::create_directories(data, error);

        ComPtr<ICoreWebView2EnvironmentOptions> environmentOptions;
        wchar_t debugPort[32]{};
        if (GetEnvironmentVariableW(L"SHIROVIEW_DEBUG_PORT", debugPort, static_cast<DWORD>(std::size(debugPort))) > 0)
        {
            std::wstring port(debugPort);
            if (!port.empty() && std::all_of(port.begin(), port.end(), [](wchar_t c) { return c >= L'0' && c <= L'9'; }))
            {
                ComPtr<CoreWebView2EnvironmentOptions> options = Microsoft::WRL::Make<CoreWebView2EnvironmentOptions>();
                if (options)
                {
                    const std::wstring arguments =
                        L"--remote-debugging-port=" + port + L" --remote-allow-origins=*";
                    options->put_AdditionalBrowserArguments(arguments.c_str());
                    debugPortEnabled_ = true;
                    options.As(&environmentOptions);
                }
            }
        }

        const auto weak = weak_from_this();
        const HRESULT started = CreateCoreWebView2EnvironmentWithOptions(nullptr, data.c_str(), environmentOptions.Get(),
            Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
                [weak](HRESULT result, ICoreWebView2Environment* environment) -> HRESULT {
                    const auto self = weak.lock();
                    if (!self || self->closed_)
                        return S_OK;
                    if (FAILED(result) || !environment)
                    {
                        self->Fail(L"无法启动 WebView2。请确认已安装 Microsoft Edge WebView2 Runtime。");
                        return S_OK;
                    }
                    self->environment_ = environment;
                    const HRESULT create = self->environment_->CreateCoreWebView2Controller(self->window_,
                        Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
                            [weak](HRESULT readyResult, ICoreWebView2Controller* controller) -> HRESULT {
                                const auto state = weak.lock();
                                if (!state || state->closed_ || !state->window_)
                                {
                                    if (controller)
                                        controller->Close();
                                    return S_OK;
                                }
                                if (FAILED(readyResult) || !controller)
                                {
                                    if (controller)
                                        controller->Close();
                                    state->Fail(L"无法创建编辑器窗口。请更新 Microsoft Edge WebView2 Runtime 后重试。");
                                    return S_OK;
                                }
                                state->Attach(controller);
                                return S_OK;
                            }).Get());
                    if (FAILED(create))
                        self->Fail(L"无法创建编辑器窗口。请更新 Microsoft Edge WebView2 Runtime 后重试。");
                    return S_OK;
                }).Get());
        if (FAILED(started))
            Fail(L"无法启动 WebView2。请确认已安装 Microsoft Edge WebView2 Runtime。");
    }

    void Attach(ICoreWebView2Controller* controller)
    {
        controller_ = controller;
        controller_->put_IsVisible(TRUE);
        FitView();

        if (FAILED(controller_->get_CoreWebView2(&webview_)) || !webview_)
        {
            Fail(L"无法初始化编辑器页面。");
            return;
        }

        ComPtr<ICoreWebView2Settings> settings;
        if (SUCCEEDED(webview_->get_Settings(&settings)) && settings)
        {
            settings->put_AreDefaultContextMenusEnabled(FALSE);
            settings->put_IsStatusBarEnabled(FALSE);
            settings->put_AreDevToolsEnabled(debugPortEnabled_ ? TRUE : FALSE);
            settings->put_IsZoomControlEnabled(FALSE);
            ComPtr<ICoreWebView2Settings3> settings3;
            if (SUCCEEDED(settings.As(&settings3)) && settings3)
                settings3->put_AreBrowserAcceleratorKeysEnabled(FALSE);
        }

        UpdateThemeVisuals();

        EventRegistrationToken token{};
        const auto weak = weak_from_this();

        webview_->add_WebResourceRequested(Callback<ICoreWebView2WebResourceRequestedEventHandler>(
            [weak](ICoreWebView2*, ICoreWebView2WebResourceRequestedEventArgs* args) -> HRESULT {
                const auto self = weak.lock();
                if (self && args && !self->closed_)
                    self->OnWebResourceRequested(args);
                return S_OK;
            }).Get(), &token);

        webview_->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(
            [weak](ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* args) -> HRESULT {
                const auto self = weak.lock();
                if (!self || !args || self->closed_)
                    return S_OK;
                LPWSTR raw = nullptr;
                if (SUCCEEDED(args->get_WebMessageAsJson(&raw)) && raw)
                {
                    const std::wstring json(raw);
                    CoTaskMemFree(raw);
                    self->OnWebMessage(json);
                }
                else if (raw)
                {
                    CoTaskMemFree(raw);
                }
                return S_OK;
            }).Get(), &token);

        webview_->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
            [weak](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs* args) -> HRESULT {
                const auto self = weak.lock();
                if (!self || !args || self->closed_)
                    return S_OK;
                LPWSTR raw = nullptr;
                std::wstring uri;
                if (SUCCEEDED(args->get_Uri(&raw)) && raw)
                {
                    uri = raw;
                    CoTaskMemFree(raw);
                }
                if (uri.rfind(kWebOrigin, 0) != 0)
                {
                    args->put_Cancel(TRUE);
                    if (uri.rfind(L"http://", 0) == 0 || uri.rfind(L"https://", 0) == 0)
                        self->OpenExternalUrl(uri);
                }
                return S_OK;
            }).Get(), &token);

        webview_->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
            [weak](ICoreWebView2*, ICoreWebView2NewWindowRequestedEventArgs* args) -> HRESULT {
                const auto self = weak.lock();
                if (!self || !args || self->closed_)
                    return S_OK;
                LPWSTR raw = nullptr;
                if (SUCCEEDED(args->get_Uri(&raw)) && raw)
                {
                    const std::wstring uri(raw);
                    CoTaskMemFree(raw);
                    self->OpenExternalUrl(uri);
                }
                args->put_Handled(TRUE);
                return S_OK;
            }).Get(), &token);

        webview_->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
            [weak](ICoreWebView2*, ICoreWebView2NavigationCompletedEventArgs* args) -> HRESULT {
                const auto self = weak.lock();
                if (!self || self->closed_)
                    return S_OK;
                BOOL success = FALSE;
                if (args)
                    args->get_IsSuccess(&success);
                if (!success)
                    self->Fail(L"编辑器页面加载失败。");
                return S_OK;
            }).Get(), &token);

        webview_->AddWebResourceRequestedFilter(L"https://shiroview.local/*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
        webview_->AddWebResourceRequestedFilter(L"https://preview.shiroview.local/*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
        webview_->Navigate(kWebStartUrl);
    }

    void OnWebResourceRequested(ICoreWebView2WebResourceRequestedEventArgs* args)
    {
        ComPtr<ICoreWebView2WebResourceRequest> request;
        if (FAILED(args->get_Request(&request)) || !request)
            return;
        LPWSTR raw = nullptr;
        if (FAILED(request->get_Uri(&raw)) || !raw)
            return;
        std::wstring uri(raw);
        CoTaskMemFree(raw);

        const std::wstring webPrefix(kWebOrigin);
        const std::wstring previewPrefix(kPreviewOrigin);
        bool preview = false;
        std::wstring path;
        if (uri.rfind(webPrefix, 0) == 0)
            path = uri.substr(webPrefix.size());
        else if (uri.rfind(previewPrefix, 0) == 0)
        {
            preview = true;
            path = uri.substr(previewPrefix.size());
        }
        else
            return;
        const auto cut = path.find_first_of(L"?#");
        if (cut != std::wstring::npos)
            path.resize(cut);

        if (preview)
        {
            if (path == L"/frame")
            {
                Serve(args, kPreviewFrameHtml, sizeof(kPreviewFrameHtml) - 1, 200, L"OK",
                    L"Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n");
                return;
            }
            if (path == L"/favicon.ico")
            {
                Serve(args, nullptr, 0, 204, L"No Content", L"Cache-Control: no-store\r\n");
                return;
            }
            if (path.rfind(L"/doc/", 0) == 0)
            {
                ServeDocumentFile(args, path.substr(5));
                return;
            }
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }

        if (path.empty() || path == L"/" || path == L"/index.html")
        {
            Serve(args, indexBytes_.data(), indexBytes_.size(), 200, L"OK",
                L"Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n");
            return;
        }

        if (path == L"/favicon.ico")
        {
            Serve(args, nullptr, 0, 204, L"No Content", L"Cache-Control: no-store\r\n");
            return;
        }

        if (path.rfind(L"/doc/", 0) == 0)
        {
            ServeDocumentFile(args, path.substr(5));
            return;
        }

        Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
    }

    void ServeDocumentFile(ICoreWebView2WebResourceRequestedEventArgs* args, std::wstring_view requestPath)
    {
        const auto slash = requestPath.find(L'/');
        if (slash == std::wstring_view::npos)
        {
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }
        const std::wstring token(requestPath.substr(0, slash));
        const auto tokenIt = tokenFolders_.find(token);
        if (tokenIt == tokenFolders_.end())
        {
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }

        const std::string decoded = PercentDecode(shiro::WideToUtf8(requestPath.substr(slash + 1)));
        std::wstring relative = shiro::Utf8ToWide(decoded);
        std::replace(relative.begin(), relative.end(), L'/', L'\\');
        if (relative.empty())
        {
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }
        const std::filesystem::path relativePath(relative);
        if (relativePath.is_absolute() || relativePath.has_root_name())
        {
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }

        // Chromium's "Save page as" on Windows appends ".下载" to downloaded
        // scripts/styles. Use the inner extension for MIME detection while
        // still reading the original saved file from the allowed folder.
        std::filesystem::path assetPath = relativePath;
        if (assetPath.extension().wstring() == L".下载" && assetPath.stem().has_extension())
            assetPath = assetPath.stem();
        std::string mime;
        const std::string extension = shiro::ExtensionOf(assetPath);
        const bool image = shiro::ImageMimeForExtension(extension, mime);
        bool book = false;
        bool webAsset = false;
        if (!image)
            book = shiro::BookMimeForExtension(extension, mime);
        if (!image && !book)
            webAsset = shiro::WebAssetMimeForExtension(extension, mime);
        if (!image && !book && !webAsset)
        {
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }
        const std::filesystem::path file = tokenIt->second / relativePath;
        std::vector<uint8_t> bytes;
        std::string error;
        std::string code;
        const uint64_t limit = book ? shiro::kMaxDocumentBytes : shiro::kMaxImageBytes;
        if (!shiro::ReadBinaryFile(file, limit, bytes, error, code))
        {
            Serve(args, nullptr, 0, 404, L"Not Found", L"Content-Type: text/plain; charset=utf-8\r\n");
            return;
        }
        std::wstring headers = L"Content-Type: " + shiro::Utf8ToWide(mime) +
            L"\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\n";
        if (!image)
            headers += L"Content-Disposition: inline\r\n";
        if (mime.rfind("font/", 0) == 0 || mime == "application/vnd.ms-fontobject")
            headers += L"Access-Control-Allow-Origin: *\r\n";
        Serve(args, bytes.data(), bytes.size(), 200, L"OK", headers.c_str());
    }

    void Serve(ICoreWebView2WebResourceRequestedEventArgs* args, const void* data, std::size_t size, int status,
        const wchar_t* reason, const wchar_t* headers)
    {
        if (!environment_)
            return;
        ComPtr<IStream> stream;
        if (data && size > 0)
        {
            IStream* raw = SHCreateMemStream(static_cast<const BYTE*>(data), static_cast<UINT>(size));
            if (raw)
                stream.Attach(raw);
        }
        ComPtr<ICoreWebView2WebResourceResponse> response;
        if (SUCCEEDED(environment_->CreateWebResourceResponse(stream.Get(), status, reason, headers, &response)))
            args->put_Response(response.Get());
    }

    std::wstring TokenForFolder(const std::filesystem::path& folder)
    {
        const std::wstring key = LowerWide(folder.wstring());
        const auto found = folderTokens_.find(key);
        if (found != folderTokens_.end())
            return found->second;
        const std::wstring token = L"t" + std::to_wstring(nextToken_++);
        folderTokens_.emplace(key, token);
        tokenFolders_.emplace(token, folder);
        return token;
    }

    void OnWebMessage(const std::wstring& json)
    {
        try
        {
            const JsonObject message = JsonObject::Parse(H(json));
            const std::wstring type = GetString(message, L"type");
            const double reqId = GetNumber(message, L"reqId", -1);

            if (type == L"ready")
            {
                if (!webReady_)
                {
                    webReady_ = true;
                    FitView();
                    if (!IsWindowVisible(window_))
                        ShowWindow(window_, startMaximized_ ? SW_SHOWMAXIMIZED : SW_SHOW);
                    SetForegroundWindow(window_);
                    if (controller_)
                        controller_->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
                    SendInit();
                }
            }
            else if (type == L"openDialog")
            {
                ShowOpenDialog(reqId);
            }
            else if (type == L"chooseSavePath")
            {
                ShowSaveDialog(reqId, message);
            }
            else if (type == L"openPath")
            {
                OpenPath(reqId, message);
            }
            else if (type == L"saveFile")
            {
                SaveFile(reqId, message);
            }
            else if (type == L"setTitle")
            {
                SetWindowTextW(window_, GetString(message, L"title", L"ShiroView").c_str());
            }
            else if (type == L"setTheme")
            {
                dark_ = GetBool(message, L"dark", true);
                WriteIniString(L"appearance", L"theme", dark_ ? L"dark" : L"light");
                UpdateThemeVisuals();
            }
            else if (type == L"minimize")
            {
                ShowWindow(window_, SW_MINIMIZE);
            }
            else if (type == L"toggleMaximize")
            {
                ShowWindow(window_, IsZoomed(window_) ? SW_RESTORE : SW_MAXIMIZE);
            }
            else if (type == L"startDrag")
            {
                StartDrag();
            }
            else if (type == L"startResize")
            {
                StartResize(GetString(message, L"edge"));
            }
            else if (type == L"closeWindow")
            {
                forceClose_ = true;
                DestroyWindow(window_);
            }
            else if (type == L"closeCancelled")
            {
                closeInFlight_ = false;
            }
            else if (type == L"openExternal")
            {
                OpenExternalUrl(GetString(message, L"url"));
            }
            else if (type == L"openWithSystem")
            {
                OpenWithSystem(GetString(message, L"path"));
            }
            else if (type == L"openDefaultApps")
            {
                OpenDefaultAppsSettings();
            }
            else if (type == L"clipboardWrite")
            {
                const bool ok = SetClipboardText(GetString(message, L"text"));
                if (reqId >= 0)
                {
                    JsonObject data;
                    SetBool(data, L"ok", ok);
                    SendResponse(reqId, data);
                }
            }
            else if (type == L"clipboardRead")
            {
                JsonObject data;
                SetString(data, L"text", ReadClipboardText());
                SendResponse(reqId, data);
            }
        }
        catch (...)
        {
        }
    }

    void SendInit()
    {
        JsonObject message;
        SetString(message, L"type", L"init");
        SetBool(message, L"maximized", IsZoomed(window_) != FALSE);
        JsonArray files;
        for (const auto& path : startupPaths_)
            files.Append(JsString(path));
        message.SetNamedValue(H(L"files"), files);
        PostJson(message);
        startupPaths_.clear();
    }

    void NotifyWindowState()
    {
        const bool maximized = IsZoomed(window_) != FALSE;
        if (maximized == lastMaximized_)
            return;
        lastMaximized_ = maximized;
        if (!webReady_)
            return;
        JsonObject message;
        SetString(message, L"type", L"windowState");
        SetBool(message, L"maximized", maximized);
        PostJson(message);
    }

    void PostJson(const JsonObject& message)
    {
        if (webview_)
            webview_->PostWebMessageAsJson(message.Stringify().c_str());
    }

    void SendEvent(const wchar_t* type)
    {
        JsonObject message;
        SetString(message, L"type", type);
        PostJson(message);
    }

    void SendResponse(double reqId, const JsonObject& data)
    {
        JsonObject message;
        SetString(message, L"type", L"response");
        SetNumber(message, L"reqId", reqId);
        SetBool(message, L"ok", true);
        message.SetNamedValue(H(L"data"), data);
        PostJson(message);
    }

    void SendError(double reqId, const std::string& error, const std::string& code)
    {
        if (reqId < 0)
            return;
        JsonObject message;
        SetString(message, L"type", L"response");
        SetNumber(message, L"reqId", reqId);
        SetBool(message, L"ok", false);
        SetString(message, L"error", shiro::Utf8ToWide(error));
        SetString(message, L"code", shiro::Utf8ToWide(code));
        PostJson(message);
    }

    void ShowOpenDialog(double reqId)
    {
        JsonArray paths;
        ComPtr<IFileOpenDialog> dialog;
        if (SUCCEEDED(CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&dialog))) &&
            dialog)
        {
            DWORD options = 0;
            dialog->GetOptions(&options);
            options |= FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST | FOS_FILEMUSTEXIST | FOS_ALLOWMULTISELECT |
                       FOS_NOCHANGEDIR;
            dialog->SetOptions(options);
            dialog->SetTitle(L"打开文件");
            const COMDLG_FILTERSPEC filters[] = {
                { L"支持的文件", L"*.md;*.markdown;*.mdown;*.mkd;*.mdx;*.txt;*.log;*.json;*.jsonc;*.json5;*.yaml;*.yml;*.toml;*.js;*.mjs;*.cjs;*.jsx;*.ts;*.mts;*.cts;*.tsx;*.py;*.pyw;*.rs;*.c;*.h;*.cc;*.cpp;*.cxx;*.hpp;*.hh;*.hxx;*.ino;*.html;*.htm;*.css;*.scss;*.xml;*.xaml;*.plist;*.svg;*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp;*.ico;*.avif;*.mkdn;*.mdwn;*.mdtxt;*.rmd;*.jsonl;*.ndjson;*.geojson;*.har;*.xhtml;*.xsd;*.xsl;*.xslt;*.ipp;*.tpp;*.inl;*.pyi;*.sass;*.less;*.jfif;*.jpe;*.pjpeg;*.pjp;*.apng;*.sh;*.bash;*.zsh;*.ksh;*.ps1;*.psm1;*.psd1;*.go;*.java;*.cs;*.kt;*.kts;*.scala;*.sc;*.sbt;*.dart;*.rb;*.rake;*.gemspec;*.swift;*.lua;*.pl;*.pm;*.r;*.sql;*.diff;*.patch;*.dockerfile;*.pdf;*.epub" },
                { L"PDF / EPUB", L"*.pdf;*.epub" },
                { L"Markdown", L"*.md;*.markdown;*.mdown;*.mkd;*.mdx;*.mkdn;*.mdwn;*.mdtxt;*.rmd" },
                { L"图片", L"*.png;*.jpg;*.jpeg;*.jfif;*.jpe;*.pjpeg;*.pjp;*.webp;*.gif;*.bmp;*.ico;*.avif;*.apng;*.svg" },
                { L"所有文件", L"*.*" },
            };
            dialog->SetFileTypes(static_cast<UINT>(std::size(filters)), filters);
            if (SUCCEEDED(dialog->Show(window_)))
            {
                ComPtr<IShellItemArray> results;
                if (SUCCEEDED(dialog->GetResults(&results)) && results)
                {
                    DWORD count = 0;
                    results->GetCount(&count);
                    for (DWORD index = 0; index < count; ++index)
                    {
                        ComPtr<IShellItem> item;
                        if (FAILED(results->GetItemAt(index, &item)) || !item)
                            continue;
                        PWSTR path = nullptr;
                        if (SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH, &path)) && path)
                        {
                            paths.Append(JsString(path));
                            CoTaskMemFree(path);
                        }
                    }
                }
            }
        }
        JsonObject data;
        data.SetNamedValue(H(L"paths"), paths);
        SendResponse(reqId, data);
    }

    void ShowSaveDialog(double reqId, const JsonObject& message)
    {
        std::wstring path;
        const std::wstring defaultName = GetString(message, L"defaultName", L"未命名.md");
        const std::wstring currentPath = GetString(message, L"currentPath");

        ComPtr<IFileSaveDialog> dialog;
        if (SUCCEEDED(CoCreateInstance(CLSID_FileSaveDialog, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&dialog))) &&
            dialog)
        {
            DWORD options = 0;
            dialog->GetOptions(&options);
            options |= FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST | FOS_OVERWRITEPROMPT | FOS_NOCHANGEDIR;
            dialog->SetOptions(options);
            dialog->SetTitle(L"保存文件");
            const COMDLG_FILTERSPEC filters[] = { { L"所有文件", L"*.*" } };
            dialog->SetFileTypes(1, filters);
            dialog->SetFileName(defaultName.c_str());
            const std::wstring extension = std::filesystem::path(defaultName).extension().wstring();
            if (extension.size() > 1)
                dialog->SetDefaultExtension(extension.substr(1).c_str());
            if (!currentPath.empty())
            {
                const auto folder = std::filesystem::path(currentPath).parent_path();
                if (!folder.empty())
                {
                    ComPtr<IShellItem> folderItem;
                    if (SUCCEEDED(SHCreateItemFromParsingName(folder.c_str(), nullptr, IID_PPV_ARGS(&folderItem))) &&
                        folderItem)
                        dialog->SetFolder(folderItem.Get());
                }
            }
            if (SUCCEEDED(dialog->Show(window_)))
            {
                ComPtr<IShellItem> result;
                if (SUCCEEDED(dialog->GetResult(&result)) && result)
                {
                    PWSTR selected = nullptr;
                    if (SUCCEEDED(result->GetDisplayName(SIGDN_FILESYSPATH, &selected)) && selected)
                    {
                        path = selected;
                        CoTaskMemFree(selected);
                    }
                }
            }
        }
        JsonObject data;
        SetString(data, L"path", path);
        SendResponse(reqId, data);
    }

    void OpenPath(double reqId, const JsonObject& message)
    {
        std::wstring rawPath = GetString(message, L"path");
        if (rawPath.empty())
        {
            SendError(reqId, "路径为空。", "invalid");
            return;
        }
        std::error_code fsError;
        std::filesystem::path path(rawPath);
        if (!path.is_absolute())
            path = std::filesystem::absolute(path, fsError);
        const std::string extension = shiro::ExtensionOf(path);

        if (!std::filesystem::exists(path, fsError) || fsError)
        {
            SendError(reqId, "找不到文件。", "not_found");
            return;
        }
        if (!std::filesystem::is_regular_file(path, fsError) || fsError)
        {
            SendError(reqId, "ShiroView 只能打开文件，不能打开文件夹。", "not_file");
            return;
        }

        if (shiro::IsImagePath(path))
        {
            shiro::ImageFile image;
            std::string error;
            std::string code;
            if (!shiro::ReadImageFile(path, image, error, code))
            {
                SendError(reqId, error, code);
                return;
            }
            JsonObject data;
            SetString(data, L"id", L"f" + std::to_wstring(nextFileId_++));
            SetString(data, L"path", path.wstring());
            SetString(data, L"name", path.filename().wstring());
            SetString(data, L"kind", L"image");
            SetString(data, L"dataUrl", image.dataUrl);
            SetString(data, L"mime", shiro::Utf8ToWide(image.mime));
            SetNumber(data, L"size", static_cast<double>(image.size));
            SetString(data, L"dirToken", TokenForFolder(path.parent_path()));
            SendResponse(reqId, data);
            return;
        }
        std::string bookMime;
        if (shiro::BookMimeForExtension(extension, bookMime))
        {
            std::error_code sizeError;
            const uintmax_t bookSize = std::filesystem::file_size(path, sizeError);
            if (sizeError || bookSize > shiro::kMaxDocumentBytes)
            {
                SendErrorWithPath(reqId, "文件超过 128 MB，当前版本暂不支持预览或阅读。", "too_large", path);
                return;
            }
            JsonObject data;
            SetString(data, L"id", L"f" + std::to_wstring(nextFileId_++));
            SetString(data, L"path", path.wstring());
            SetString(data, L"name", path.filename().wstring());
            SetString(data, L"kind", extension == ".pdf" ? L"pdf" : L"epub");
            SetString(data, L"mime", shiro::Utf8ToWide(bookMime));
            SetNumber(data, L"size", static_cast<double>(bookSize));
            SetString(data, L"dirToken", TokenForFolder(path.parent_path()));
            SendResponse(reqId, data);
            return;
        }

        shiro::TextFile file;
        std::string error;
        std::string code;
        if (!shiro::ReadTextFile(path, file, error, code))
        {
            SendErrorWithPath(reqId, error, code, path);
            return;
        }

        const bool markdown = shiro::IsMarkdownExtension(extension);
        JsonObject data;
        SetString(data, L"id", L"f" + std::to_wstring(nextFileId_++));
        SetString(data, L"path", path.wstring());
        SetString(data, L"name", path.filename().wstring());
        SetString(data, L"kind", markdown ? L"markdown" : L"text");
        SetString(data, L"content", file.content);
        SetString(data, L"encoding", shiro::Utf8ToWide(file.encoding));
        SetBool(data, L"bom", file.bom);
        SetString(data, L"eol", shiro::Utf8ToWide(file.eol));
        SetString(data, L"encodingLabel", file.encodingLabel);
        SetNumber(data, L"size", static_cast<double>(std::filesystem::file_size(path, fsError)));
        SetString(data, L"dirToken", TokenForFolder(path.parent_path()));
        SendResponse(reqId, data);
    }

    void SendErrorWithPath(double reqId, const std::string& error, const std::string& code,
        const std::filesystem::path& path)
    {
        if (reqId < 0)
            return;
        JsonObject message;
        SetString(message, L"type", L"response");
        SetNumber(message, L"reqId", reqId);
        SetBool(message, L"ok", false);
        SetString(message, L"error", shiro::Utf8ToWide(error));
        SetString(message, L"code", shiro::Utf8ToWide(code));
        SetString(message, L"path", path.wstring());
        PostJson(message);
    }

    void SaveFile(double reqId, const JsonObject& message)
    {
        std::wstring path = GetString(message, L"path");
        const std::wstring content = GetString(message, L"content");
        const std::string encoding = shiro::WideToUtf8(GetString(message, L"encoding", L"utf-8"));
        const bool bom = GetBool(message, L"bom", false);
        const std::string eol = shiro::WideToUtf8(GetString(message, L"eol", L"crlf"));

        if (path.empty())
        {
            SendError(reqId, "保存路径为空。", "io");
            return;
        }
        shiro::SaveResult result;
        std::string error;
        std::string code;
        if (!shiro::WriteTextFile(path, content, encoding, bom, eol, result, error, code))
        {
            SendError(reqId, error, code);
            return;
        }

        const std::filesystem::path savedPath(path);
        JsonObject data;
        SetString(data, L"path", savedPath.wstring());
        SetNumber(data, L"size", static_cast<double>(result.size));
        SetString(data, L"dirToken", TokenForFolder(savedPath.parent_path()));
        SetString(data, L"encodingLabel", shiro::Utf8ToWide(shiro::EncodingLabel(encoding, bom)));
        SendResponse(reqId, data);
    }

    void OnCloseRequested()
    {
        if (forceClose_ || !webReady_ || !webview_)
        {
            forceClose_ = true;
            DestroyWindow(window_);
            return;
        }
        if (closeInFlight_)
            return;
        closeInFlight_ = true;
        SendEvent(L"requestClose");
    }

    void StartDrag()
    {
        if (!window_)
            return;
        if (IsZoomed(window_))
        {
            POINT cursor{};
            GetCursorPos(&cursor);
            RECT maximizedRect{};
            GetWindowRect(window_, &maximizedRect);
            const double ratio = std::clamp(
                static_cast<double>(cursor.x - maximizedRect.left) / std::max<LONG>(1, maximizedRect.right - maximizedRect.left),
                0.0, 1.0);
            ShowWindow(window_, SW_RESTORE);
            RECT restored{};
            GetWindowRect(window_, &restored);
            const int width = restored.right - restored.left;
            const int x = cursor.x - static_cast<int>(ratio * width);
            const int y = cursor.y - 24;
            SetWindowPos(window_, nullptr, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
        }
        ReleaseCapture();
        SendMessageW(window_, WM_NCLBUTTONDOWN, HTCAPTION, 0);
    }

    void StartResize(const std::wstring& edge)
    {
        if (IsZoomed(window_) || IsIconic(window_))
            return;
        WPARAM hit = 0;
        if (edge == L"left")
            hit = HTLEFT;
        else if (edge == L"right")
            hit = HTRIGHT;
        else if (edge == L"top")
            hit = HTTOP;
        else if (edge == L"bottom")
            hit = HTBOTTOM;
        else if (edge == L"top-left")
            hit = HTTOPLEFT;
        else if (edge == L"top-right")
            hit = HTTOPRIGHT;
        else if (edge == L"bottom-left")
            hit = HTBOTTOMLEFT;
        else if (edge == L"bottom-right")
            hit = HTBOTTOMRIGHT;
        if (!hit)
            return;
        POINT point{};
        GetCursorPos(&point);
        ReleaseCapture();
        SendMessageW(window_, WM_NCLBUTTONDOWN, hit, MAKELPARAM(point.x, point.y));
    }

    void OpenExternalUrl(const std::wstring& url)
    {
        const std::string lower = shiro::LowerAscii(shiro::WideToUtf8(url));
        if (lower.rfind("https://", 0) != 0 && lower.rfind("http://", 0) != 0 && lower.rfind("mailto:", 0) != 0)
            return;
        ShellExecuteW(window_, L"open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
    }

    void OpenWithSystem(const std::wstring& path)
    {
        std::error_code error;
        if (path.empty() || !std::filesystem::exists(path, error))
            return;
        ShellExecuteW(window_, L"open", path.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
    }

    bool SetClipboardText(const std::wstring& text)
    {
        if (!OpenClipboard(window_))
            return false;
        EmptyClipboard();
        const SIZE_T bytes = (text.size() + 1) * sizeof(wchar_t);
        HGLOBAL memory = GlobalAlloc(GMEM_MOVEABLE, bytes);
        if (!memory)
        {
            CloseClipboard();
            return false;
        }
        void* data = GlobalLock(memory);
        if (!data)
        {
            GlobalFree(memory);
            CloseClipboard();
            return false;
        }
        memcpy(data, text.c_str(), bytes);
        GlobalUnlock(memory);
        if (!SetClipboardData(CF_UNICODETEXT, memory))
        {
            GlobalFree(memory);
            CloseClipboard();
            return false;
        }
        CloseClipboard();
        return true;
    }

    std::wstring ReadClipboardText() const
    {
        std::wstring text;
        if (!OpenClipboard(window_))
            return text;
        HANDLE data = GetClipboardData(CF_UNICODETEXT);
        if (data)
        {
            const wchar_t* raw = static_cast<const wchar_t*>(GlobalLock(data));
            if (raw)
            {
                text = raw;
                GlobalUnlock(data);
            }
        }
        CloseClipboard();
        return text;
    }

    void Fail(const std::wstring& message)
    {
        if (failed_ || closed_)
            return;
        failed_ = true;
        if (window_)
            ShowWindow(window_, SW_HIDE);
        MessageBoxW(nullptr, message.c_str(), L"ShiroView", MB_OK | MB_ICONERROR);
        if (window_)
            DestroyWindow(window_);
        else
            PostQuitMessage(0);
    }

    HINSTANCE instance_{};
    HWND window_{};
    ComPtr<ICoreWebView2Environment> environment_;
    ComPtr<ICoreWebView2Controller> controller_;
    ComPtr<ICoreWebView2> webview_;
    std::vector<uint8_t> indexBytes_;
    RECT normalRect_{};
    bool startMaximized_ = false;
    bool lastMaximized_ = false;
    bool dark_ = true;
    bool webReady_ = false;
    bool closed_ = false;
    bool forceClose_ = false;
    bool closeInFlight_ = false;
    bool failed_ = false;
    bool debugPortEnabled_ = false;
    std::vector<std::wstring> startupPaths_;
    std::unordered_map<std::wstring, std::wstring> folderTokens_;
    std::unordered_map<std::wstring, std::filesystem::path> tokenFolders_;
    int nextToken_ = 1;
    int nextFileId_ = 1;
};
} // namespace

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int)
{
    if (HasCommandLineFlag(L"--open-default-apps"))
    {
        OpenDefaultAppsSettings();
        return 0;
    }

    try
    {
        winrt::init_apartment(winrt::apartment_type::single_threaded);
    }
    catch (...)
    {
        return 1;
    }

    auto app = std::make_shared<AppState>();
    if (!app->Create(instance))
    {
        MessageBoxW(nullptr, L"ShiroView 启动失败。", L"ShiroView", MB_OK | MB_ICONERROR);
        return 1;
    }

    MSG message{};
    while (GetMessageW(&message, nullptr, 0, 0) > 0)
    {
        TranslateMessage(&message);
        DispatchMessageW(&message);
    }
    app->Shutdown();
    return message.message == WM_QUIT ? static_cast<int>(message.wParam) : 0;
}
