#include "FileService.h"

#include <windows.h>
#include <wincrypt.h>

#include <algorithm>
#include <array>
#include <limits>
#include <system_error>

namespace shiro
{
namespace
{
uint64_t FileSize(const std::filesystem::path& path)
{
    std::error_code error;
    const auto size = std::filesystem::file_size(path, error);
    return error ? 0 : static_cast<uint64_t>(size);
}

std::wstring CodePageLabel(UINT codePage)
{
    switch (codePage)
    {
    case 936:
        return L"GB18030";
    case 950:
        return L"Big5";
    case 932:
        return L"Shift_JIS";
    case 949:
        return L"EUC-KR";
    case 1252:
        return L"Windows-1252";
    default:
        return L"ANSI (CP" + std::to_wstring(codePage) + L")";
    }
}

bool DecodeMultiByte(std::string_view bytes, UINT codePage, DWORD flags, std::wstring& out)
{
    out.clear();
    if (bytes.empty())
        return true;
    const int length = MultiByteToWideChar(codePage, flags, bytes.data(), static_cast<int>(bytes.size()), nullptr, 0);
    if (length <= 0)
        return false;
    out.resize(static_cast<std::size_t>(length));
    return MultiByteToWideChar(codePage, flags, bytes.data(), static_cast<int>(bytes.size()), out.data(), length) > 0;
}

bool DecodeUtf16(const std::vector<uint8_t>& bytes, std::size_t offset, bool bigEndian, std::wstring& out)
{
    if (offset > bytes.size() || (bytes.size() - offset) % 2 != 0)
        return false;
    const std::size_t units = (bytes.size() - offset) / 2;
    out.resize(units);
    for (std::size_t i = 0; i < units; ++i)
    {
        const uint8_t first = bytes[offset + i * 2];
        const uint8_t second = bytes[offset + i * 2 + 1];
        out[i] = static_cast<wchar_t>(bigEndian ? (static_cast<uint16_t>(first) << 8) | second
                                                : (static_cast<uint16_t>(second) << 8) | first);
    }
    return true;
}

bool ContainsNul(const std::wstring& text)
{
    return text.find(L'\0') != std::wstring::npos;
}

std::string ChooseEol(std::wstring_view text, std::wstring& normalized)
{
    std::size_t crlf = 0;
    std::size_t lf = 0;
    std::size_t cr = 0;
    normalized.clear();
    normalized.reserve(text.size());
    for (std::size_t i = 0; i < text.size(); ++i)
    {
        const wchar_t c = text[i];
        if (c == L'\r')
        {
            if (i + 1 < text.size() && text[i + 1] == L'\n')
            {
                ++crlf;
                ++i;
            }
            else
            {
                ++cr;
            }
            normalized.push_back(L'\n');
        }
        else if (c == L'\n')
        {
            ++lf;
            normalized.push_back(L'\n');
        }
        else
        {
            normalized.push_back(c);
        }
    }

    if (lf == 0 && cr == 0)
        return "crlf";
    if (lf >= crlf && lf >= cr)
        return "lf";
    if (crlf >= cr)
        return "crlf";
    return "cr";
}

std::wstring ApplyEol(std::wstring_view content, std::string_view eol)
{
    std::wstring normalized;
    normalized.reserve(content.size());
    for (std::size_t i = 0; i < content.size(); ++i)
    {
        if (content[i] == L'\r')
        {
            if (i + 1 < content.size() && content[i + 1] == L'\n')
                ++i;
            normalized.push_back(L'\n');
        }
        else
        {
            normalized.push_back(content[i]);
        }
    }

    std::wstring_view replacement = L"\n";
    if (eol == "crlf")
        replacement = L"\r\n";
    else if (eol == "cr")
        replacement = L"\r";

    if (replacement == L"\n")
        return normalized;
    std::wstring out;
    out.reserve(normalized.size() + normalized.size() / 16);
    for (wchar_t c : normalized)
    {
        if (c == L'\n')
            out.append(replacement);
        else
            out.push_back(c);
    }
    return out;
}

bool EncodeUtf8(std::wstring_view text, std::string& out)
{
    out.clear();
    if (text.empty())
        return true;
    const int length = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, text.data(), static_cast<int>(text.size()),
        nullptr, 0, nullptr, nullptr);
    if (length <= 0)
        return false;
    out.resize(static_cast<std::size_t>(length));
    return WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, text.data(), static_cast<int>(text.size()), out.data(),
               length, nullptr, nullptr) > 0;
}

bool EncodeCodePage(std::wstring_view text, UINT codePage, std::string& out, bool& lossy)
{
    out.clear();
    lossy = false;
    if (text.empty())
        return true;

    if (codePage == 54936)
    {
        // GB18030 covers the full Unicode range, and Win32 requires flags and
        // the default-character pointers to be empty for this code page.
        const int length = WideCharToMultiByte(codePage, 0, text.data(), static_cast<int>(text.size()), nullptr, 0,
            nullptr, nullptr);
        if (length <= 0)
            return false;
        out.resize(static_cast<std::size_t>(length));
        return WideCharToMultiByte(codePage, 0, text.data(), static_cast<int>(text.size()), out.data(), length,
                   nullptr, nullptr) > 0;
    }

    BOOL usedDefault = FALSE;
    const DWORD flags = WC_NO_BEST_FIT_CHARS;
    const int length = WideCharToMultiByte(codePage, flags, text.data(), static_cast<int>(text.size()), nullptr, 0,
        nullptr, &usedDefault);
    if (length <= 0)
        return false;
    usedDefault = FALSE;
    out.resize(static_cast<std::size_t>(length));
    if (WideCharToMultiByte(codePage, flags, text.data(), static_cast<int>(text.size()), out.data(), length, nullptr,
            &usedDefault) <= 0)
        return false;
    lossy = usedDefault != FALSE;
    return true;
}

std::wstring Win32Error(DWORD code)
{
    switch (code)
    {
    case ERROR_FILE_NOT_FOUND:
    case ERROR_PATH_NOT_FOUND:
        return L"找不到文件或路径。";
    case ERROR_ACCESS_DENIED:
        return L"没有访问该文件的权限。";
    case ERROR_SHARING_VIOLATION:
        return L"文件正被其他程序占用。";
    case ERROR_DISK_FULL:
    case ERROR_HANDLE_DISK_FULL:
        return L"磁盘空间不足。";
    default:
        return L"系统错误（代码 " + std::to_wstring(code) + L"）。";
    }
}

bool WriteAll(HANDLE file, const void* data, std::size_t size)
{
    const auto* cursor = static_cast<const uint8_t*>(data);
    std::size_t remaining = size;
    while (remaining > 0)
    {
        const DWORD chunk = static_cast<DWORD>(std::min<std::size_t>(remaining, std::numeric_limits<DWORD>::max()));
        DWORD written = 0;
        if (!WriteFile(file, cursor, chunk, &written, nullptr) || written == 0)
            return false;
        cursor += written;
        remaining -= written;
    }
    return true;
}
} // namespace

std::wstring Utf8ToWide(std::string_view value)
{
    std::wstring out;
    if (value.empty())
        return out;
    const int length = MultiByteToWideChar(CP_UTF8, 0, value.data(), static_cast<int>(value.size()), nullptr, 0);
    if (length <= 0)
        return out;
    out.resize(static_cast<std::size_t>(length));
    MultiByteToWideChar(CP_UTF8, 0, value.data(), static_cast<int>(value.size()), out.data(), length);
    return out;
}

std::string WideToUtf8(std::wstring_view value)
{
    std::string out;
    if (value.empty())
        return out;
    const int length = WideCharToMultiByte(CP_UTF8, 0, value.data(), static_cast<int>(value.size()), nullptr, 0,
        nullptr, nullptr);
    if (length <= 0)
        return out;
    out.resize(static_cast<std::size_t>(length));
    WideCharToMultiByte(CP_UTF8, 0, value.data(), static_cast<int>(value.size()), out.data(), length, nullptr,
        nullptr);
    return out;
}

std::string LowerAscii(std::string value)
{
    std::transform(value.begin(), value.end(), value.begin(), [](unsigned char c) {
        return c >= 'A' && c <= 'Z' ? static_cast<char>(c - 'A' + 'a') : static_cast<char>(c);
    });
    return value;
}

std::string ExtensionOf(const std::filesystem::path& path)
{
    return LowerAscii(WideToUtf8(path.extension().wstring()));
}

bool IsMarkdownExtension(const std::string& extension)
{
    return extension == ".md" || extension == ".markdown" || extension == ".mdown" || extension == ".mkd" ||
           extension == ".mdx" || extension == ".mkdn" || extension == ".mdwn" || extension == ".mdtxt" ||
           extension == ".rmd";
}

bool ImageMimeForExtension(const std::string& extension, std::string& mime)
{
    if (extension == ".png" || extension == ".apng")
        mime = "image/png";
    else if (extension == ".jpg" || extension == ".jpeg" || extension == ".jfif" || extension == ".jpe" ||
             extension == ".pjpeg" || extension == ".pjp")
        mime = "image/jpeg";
    else if (extension == ".webp")
        mime = "image/webp";
    else if (extension == ".gif")
        mime = "image/gif";
    else if (extension == ".bmp")
        mime = "image/bmp";
    else if (extension == ".ico")
        mime = "image/x-icon";
    else if (extension == ".avif")
        mime = "image/avif";
    else if (extension == ".svg")
        mime = "image/svg+xml";
    else
        return false;
    return true;
}

bool BookMimeForExtension(const std::string& extension, std::string& mime)
{
    if (extension == ".pdf")
        mime = "application/pdf";
    else if (extension == ".epub")
        mime = "application/epub+zip";
    else
        return false;
    return true;
}

bool VideoMimeForExtension(const std::string& extension, std::string& mime)
{
    if (extension == ".mp4" || extension == ".m4v")
        mime = "video/mp4";
    else if (extension == ".webm")
        mime = "video/webm";
    else if (extension == ".mkv")
        mime = "video/x-matroska";
    else if (extension == ".mov")
        mime = "video/quicktime";
    else if (extension == ".avi")
        mime = "video/x-msvideo";
    else if (extension == ".wmv")
        mime = "video/x-ms-wmv";
    else if (extension == ".flv")
        mime = "video/x-flv";
    else if (extension == ".mpg" || extension == ".mpeg")
        mime = "video/mpeg";
    else if (extension == ".ogv")
        mime = "video/ogg";
    else if (extension == ".m3u8")
        mime = "application/vnd.apple.mpegurl";
    else
        return false;
    return true;
}

bool WebAssetMimeForExtension(const std::string& extension, std::string& mime)
{
    if (extension == ".html" || extension == ".htm" || extension == ".xhtml")
        mime = "text/html";
    else if (extension == ".css")
        mime = "text/css; charset=utf-8";
    else if (extension == ".js" || extension == ".mjs" || extension == ".cjs")
        mime = "text/javascript; charset=utf-8";
    else if (extension == ".json")
        mime = "application/json; charset=utf-8";
    else if (extension == ".woff2")
        mime = "font/woff2";
    else if (extension == ".woff")
        mime = "font/woff";
    else if (extension == ".ttf")
        mime = "font/ttf";
    else if (extension == ".otf")
        mime = "font/otf";
    else if (extension == ".eot")
        mime = "application/vnd.ms-fontobject";
    else if (extension == ".mp4" || extension == ".m4v")
        mime = "video/mp4";
    else if (extension == ".webm")
        mime = "video/webm";
    else if (extension == ".mkv")
        mime = "video/x-matroska";
    else if (extension == ".mov")
        mime = "video/quicktime";
    else if (extension == ".avi")
        mime = "video/x-msvideo";
    else if (extension == ".wmv")
        mime = "video/x-ms-wmv";
    else if (extension == ".flv")
        mime = "video/x-flv";
    else if (extension == ".mpg" || extension == ".mpeg")
        mime = "video/mpeg";
    else if (extension == ".ogv")
        mime = "video/ogg";
    else if (extension == ".m3u8")
        mime = "application/vnd.apple.mpegurl";
    else if (extension == ".ts")
        mime = "video/mp2t";
    else if (extension == ".m4s")
        mime = "video/iso.segment";
    else if (extension == ".aac")
        mime = "audio/aac";
    else if (extension == ".vtt")
        mime = "text/vtt";
    else if (extension == ".mp3")
        mime = "audio/mpeg";
    else if (extension == ".wav")
        mime = "audio/wav";
    else if (extension == ".ogg")
        mime = "audio/ogg";
    else
        return false;
    return true;
}

bool IsImagePath(const std::filesystem::path& path)
{
    std::string mime;
    return ImageMimeForExtension(ExtensionOf(path), mime);
}

bool IsPdfPath(const std::filesystem::path& path)
{
    return ExtensionOf(path) == ".pdf";
}

bool IsVideoPath(const std::filesystem::path& path)
{
    std::string mime;
    return VideoMimeForExtension(ExtensionOf(path), mime);
}

std::string EncodingLabel(std::string_view encoding, bool bom)
{
    if (encoding == "utf-8")
        return bom ? "UTF-8 BOM" : "UTF-8";
    if (encoding == "utf-16le")
        return "UTF-16 LE";
    if (encoding == "utf-16be")
        return "UTF-16 BE";
    if (encoding == "gb18030")
        return "GB18030";
    if (encoding == "ansi")
        return WideToUtf8(CodePageLabel(GetACP()));
    return WideToUtf8(CodePageLabel(GetACP()));
}

std::wstring Base64Encode(const std::vector<uint8_t>& data)
{
    if (data.empty())
        return {};
    DWORD chars = 0;
    if (!CryptBinaryToStringW(data.data(), static_cast<DWORD>(data.size()), CRYPT_STRING_BASE64 | CRYPT_STRING_NOCRLF,
            nullptr, &chars) ||
        chars == 0)
        return {};
    std::wstring out(chars, L'\0');
    if (!CryptBinaryToStringW(data.data(), static_cast<DWORD>(data.size()), CRYPT_STRING_BASE64 | CRYPT_STRING_NOCRLF,
            out.data(), &chars))
        return {};
    if (chars > 0 && out.size() >= chars)
        out.resize(chars);
    const std::size_t nul = out.find(L'\0');
    if (nul != std::wstring::npos)
        out.resize(nul);
    return out;
}

bool ReadBinaryFile(const std::filesystem::path& path, uint64_t limit, std::vector<uint8_t>& out, std::string& error,
    std::string& errorCode)
{
    out.clear();
    error.clear();
    errorCode.clear();

    std::error_code fsError;
    if (!std::filesystem::is_regular_file(path, fsError))
    {
        errorCode = "not_found";
        error = fsError ? "无法访问文件。" : "目标不是普通文件。";
        return false;
    }
    const uint64_t size = FileSize(path);
    if (size > limit)
    {
        errorCode = "too_large";
        error = limit <= kMaxTextBytes
                    ? "文件超过 32 MB，当前版本暂不支持作为文本打开。"
                    : (limit <= kMaxImageBytes ? "图片超过 64 MB，当前版本暂不支持预览。"
                                               : "文件超过 128 MB，当前版本暂不支持预览或阅读。");
        return false;
    }

    HANDLE file = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
        nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE)
    {
        errorCode = "io";
        error = WideToUtf8(L"无法读取文件：" + Win32Error(GetLastError()));
        return false;
    }
    out.resize(static_cast<std::size_t>(size));
    std::size_t offset = 0;
    while (offset < out.size())
    {
        const DWORD chunk = static_cast<DWORD>(
            std::min<std::size_t>(out.size() - offset, std::numeric_limits<DWORD>::max()));
        DWORD read = 0;
        if (!ReadFile(file, out.data() + offset, chunk, &read, nullptr) || read == 0)
        {
            const DWORD code = GetLastError();
            CloseHandle(file);
            out.clear();
            errorCode = "io";
            error = WideToUtf8(L"读取文件失败：" + Win32Error(code));
            return false;
        }
        offset += read;
    }
    CloseHandle(file);
    return true;
}

bool ReadTextFile(const std::filesystem::path& path, TextFile& out, std::string& error, std::string& errorCode)
{
    out = {};
    error.clear();
    errorCode.clear();

    std::vector<uint8_t> bytes;
    if (!ReadBinaryFile(path, kMaxTextBytes, bytes, error, errorCode))
        return false;

    const auto hasPrefix = [&](std::initializer_list<uint8_t> prefix) {
        if (bytes.size() < prefix.size())
            return false;
        std::size_t index = 0;
        for (uint8_t value : prefix)
        {
            if (bytes[index++] != value)
                return false;
        }
        return true;
    };

    std::wstring text;
    std::string encoding;
    bool bom = false;
    bool decoded = false;

    if (hasPrefix({ 0xEF, 0xBB, 0xBF }))
    {
        const std::string_view payload(reinterpret_cast<const char*>(bytes.data() + 3), bytes.size() - 3);
        if (!DecodeMultiByte(payload, CP_UTF8, MB_ERR_INVALID_CHARS, text))
        {
            errorCode = "encoding";
            error = "文件带有 UTF-8 BOM，但内容不是有效的 UTF-8。";
            return false;
        }
        encoding = "utf-8";
        bom = true;
        decoded = true;
    }
    else if (hasPrefix({ 0xFF, 0xFE }))
    {
        if (!DecodeUtf16(bytes, 2, false, text))
        {
            errorCode = "encoding";
            error = "UTF-16 LE 文件长度无效。";
            return false;
        }
        encoding = "utf-16le";
        bom = true;
        decoded = true;
    }
    else if (hasPrefix({ 0xFE, 0xFF }))
    {
        if (!DecodeUtf16(bytes, 2, true, text))
        {
            errorCode = "encoding";
            error = "UTF-16 BE 文件长度无效。";
            return false;
        }
        encoding = "utf-16be";
        bom = true;
        decoded = true;
    }
    else
    {
        if (std::find(bytes.begin(), bytes.end(), 0) != bytes.end())
        {
            errorCode = "binary";
            error = "这是二进制文件，ShiroView 暂不支持编辑。";
            return false;
        }
        const std::string_view payload(reinterpret_cast<const char*>(bytes.data()), bytes.size());
        if (DecodeMultiByte(payload, CP_UTF8, MB_ERR_INVALID_CHARS, text))
        {
            encoding = "utf-8";
            decoded = true;
        }
        else
        {
            const UINT codePage = GetACP();
            if (!DecodeMultiByte(payload, codePage, 0, text))
            {
                errorCode = "encoding";
                error = "无法识别文件编码。";
                return false;
            }
            encoding = codePage == 936 ? "gb18030" : "ansi";
            decoded = true;
        }
    }

    if (!decoded)
    {
        errorCode = "encoding";
        error = "无法识别文件编码。";
        return false;
    }
    if (ContainsNul(text))
    {
        errorCode = "binary";
        error = "这是二进制文件，ShiroView 暂不支持编辑。";
        return false;
    }

    out.eol = ChooseEol(text, out.content);
    out.encoding = encoding;
    out.bom = bom;
    out.encodingLabel = Utf8ToWide(EncodingLabel(encoding, bom));
    return true;
}

bool ReadImageFile(const std::filesystem::path& path, ImageFile& out, std::string& error, std::string& errorCode)
{
    out = {};
    error.clear();
    errorCode.clear();
    std::string mime;
    if (!ImageMimeForExtension(ExtensionOf(path), mime))
    {
        errorCode = "unsupported";
        error = "不支持的图片格式。";
        return false;
    }
    std::vector<uint8_t> bytes;
    if (!ReadBinaryFile(path, kMaxImageBytes, bytes, error, errorCode))
        return false;
    const std::wstring encoded = Base64Encode(bytes);
    if (bytes.empty() || encoded.empty())
    {
        errorCode = "io";
        error = "图片内容为空或无法编码。";
        return false;
    }
    out.size = bytes.size();
    out.mime = mime;
    out.dataUrl = L"data:" + Utf8ToWide(mime) + L";base64," + encoded;
    return true;
}

bool WriteTextFile(const std::filesystem::path& path, std::wstring_view content, std::string_view encoding, bool bom,
    std::string_view eol, SaveResult& out, std::string& error, std::string& errorCode)
{
    out = {};
    error.clear();
    errorCode.clear();

    if (path.empty())
    {
        errorCode = "io";
        error = "保存路径为空。";
        return false;
    }
    if (eol != "crlf" && eol != "lf" && eol != "cr")
    {
        errorCode = "io";
        error = "无效的换行符设置。";
        return false;
    }

    const std::wstring text = ApplyEol(content, eol);
    std::vector<uint8_t> bytes;
    if (encoding == "utf-16le" || encoding == "utf-16be")
    {
        bytes.reserve(2 + text.size() * 2);
        if (encoding == "utf-16le")
        {
            bytes.push_back(0xFF);
            bytes.push_back(0xFE);
        }
        else
        {
            bytes.push_back(0xFE);
            bytes.push_back(0xFF);
        }
        for (wchar_t c : text)
        {
            const uint16_t value = static_cast<uint16_t>(c);
            if (encoding == "utf-16le")
            {
                bytes.push_back(static_cast<uint8_t>(value & 0xFF));
                bytes.push_back(static_cast<uint8_t>((value >> 8) & 0xFF));
            }
            else
            {
                bytes.push_back(static_cast<uint8_t>((value >> 8) & 0xFF));
                bytes.push_back(static_cast<uint8_t>(value & 0xFF));
            }
        }
    }
    else
    {
        std::string encoded;
        if (encoding == "utf-8")
        {
            if (!EncodeUtf8(text, encoded))
            {
                errorCode = "encoding";
                error = "内容无法编码为 UTF-8。";
                return false;
            }
            if (bom)
                bytes.insert(bytes.end(), { 0xEF, 0xBB, 0xBF });
            bytes.insert(bytes.end(), encoded.begin(), encoded.end());
        }
        else
        {
            UINT codePage = CP_ACP;
            if (encoding == "gb18030")
                codePage = 54936;
            else if (encoding != "ansi")
            {
                errorCode = "encoding";
                error = "不支持的保存编码。";
                return false;
            }
            bool lossy = false;
            if (!EncodeCodePage(text, codePage, encoded, lossy))
            {
                errorCode = "encoding";
                error = "当前编码无法表示文件中的部分字符，请改用 UTF-8 保存。";
                return false;
            }
            if (lossy)
            {
                errorCode = "encoding";
                error = "当前编码无法表示文件中的部分字符，请改用 UTF-8 保存。";
                return false;
            }
            bytes.insert(bytes.end(), encoded.begin(), encoded.end());
        }
    }

    const std::filesystem::path folder = path.parent_path();
    std::error_code fsError;
    if (folder.empty() || !std::filesystem::is_directory(folder, fsError))
    {
        errorCode = "io";
        error = "保存失败：目标文件夹不存在。";
        return false;
    }

    wchar_t temporary[MAX_PATH]{};
    if (GetTempFileNameW(folder.c_str(), L"shv", 0, temporary) == 0)
    {
        errorCode = "io";
        error = WideToUtf8(L"保存失败：" + Win32Error(GetLastError()));
        return false;
    }

    HANDLE file = CreateFileW(temporary, GENERIC_WRITE, 0, nullptr, TRUNCATE_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE)
    {
        const DWORD code = GetLastError();
        DeleteFileW(temporary);
        errorCode = "io";
        error = WideToUtf8(L"保存失败：" + Win32Error(code));
        return false;
    }

    const bool written = WriteAll(file, bytes.data(), bytes.size()) && FlushFileBuffers(file);
    const DWORD writeError = written ? ERROR_SUCCESS : GetLastError();
    CloseHandle(file);
    if (!written)
    {
        DeleteFileW(temporary);
        errorCode = "io";
        error = WideToUtf8(L"写入文件失败：" + Win32Error(writeError));
        return false;
    }

    if (!MoveFileExW(temporary, path.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
    {
        const DWORD code = GetLastError();
        DeleteFileW(temporary);
        errorCode = "io";
        error = WideToUtf8(L"替换目标文件失败：" + Win32Error(code));
        return false;
    }

    out.size = bytes.size();
    return true;
}
} // namespace shiro
