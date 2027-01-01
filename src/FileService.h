#pragma once

#include <cstdint>
#include <filesystem>
#include <string>
#include <string_view>
#include <vector>

namespace shiro
{
inline constexpr uint64_t kMaxTextBytes = 32ull * 1024ull * 1024ull;
inline constexpr uint64_t kMaxImageBytes = 64ull * 1024ull * 1024ull;
inline constexpr uint64_t kMaxDocumentBytes = 128ull * 1024ull * 1024ull;

struct TextFile
{
    std::wstring content; // Normalized to LF for the editor.
    std::string encoding; // utf-8, utf-16le, utf-16be, gb18030 or ansi.
    bool bom = false;
    std::string eol; // crlf, lf or cr.
    std::wstring encodingLabel;
};

struct ImageFile
{
    std::wstring dataUrl;
    std::string mime;
    uint64_t size = 0;
};

struct SaveResult
{
    uint64_t size = 0;
};

bool ReadTextFile(const std::filesystem::path& path, TextFile& out, std::string& error, std::string& errorCode);
bool ReadImageFile(const std::filesystem::path& path, ImageFile& out, std::string& error, std::string& errorCode);
bool WriteTextFile(const std::filesystem::path& path, std::wstring_view content, std::string_view encoding,
    bool bom, std::string_view eol, SaveResult& out, std::string& error, std::string& errorCode);

std::wstring Utf8ToWide(std::string_view value);
std::string WideToUtf8(std::wstring_view value);
std::string LowerAscii(std::string value);
std::string ExtensionOf(const std::filesystem::path& path);
std::string EncodingLabel(std::string_view encoding, bool bom);
std::wstring Base64Encode(const std::vector<uint8_t>& data);
bool IsMarkdownExtension(const std::string& extension);
bool ImageMimeForExtension(const std::string& extension, std::string& mime);
bool BookMimeForExtension(const std::string& extension, std::string& mime);
bool VideoMimeForExtension(const std::string& extension, std::string& mime);
bool WebAssetMimeForExtension(const std::string& extension, std::string& mime);
bool IsImagePath(const std::filesystem::path& path);
bool IsPdfPath(const std::filesystem::path& path);
bool IsVideoPath(const std::filesystem::path& path);
bool ReadBinaryFile(const std::filesystem::path& path, uint64_t limit, std::vector<uint8_t>& out,
    std::string& error, std::string& errorCode);
} // namespace shiro
