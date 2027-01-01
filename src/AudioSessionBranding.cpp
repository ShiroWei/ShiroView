#include "AudioSessionBranding.h"

#include <windows.h>
#include <mmdeviceapi.h>
#include <audiopolicy.h>
#include <tlhelp32.h>
#include <wrl/client.h>

#include <cstddef>
#include <cstdint>
#include <string>
#include <thread>
#include <unordered_map>
#include <utility>

namespace
{
using Microsoft::WRL::ComPtr;

constexpr wchar_t kDisplayName[] = L"ShiroView";
constexpr DWORD kScanIntervalMs = 3000;

std::unordered_map<DWORD, DWORD> ProcessParents()
{
    std::unordered_map<DWORD, DWORD> parents;
    const HANDLE snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snapshot == INVALID_HANDLE_VALUE)
        return parents;
    PROCESSENTRY32W entry{};
    entry.dwSize = static_cast<DWORD>(sizeof(entry));
    if (Process32FirstW(snapshot, &entry))
    {
        do
        {
            parents.emplace(entry.th32ProcessID, entry.th32ParentProcessID);
        } while (Process32NextW(snapshot, &entry));
    }
    CloseHandle(snapshot);
    return parents;
}

std::uint64_t ProcessCreationTime(DWORD pid)
{
    const HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!process)
        return 0;
    FILETIME creation{};
    FILETIME exit{};
    FILETIME kernel{};
    FILETIME user{};
    const BOOL ok = GetProcessTimes(process, &creation, &exit, &kernel, &user);
    CloseHandle(process);
    if (!ok)
        return 0;
    return (static_cast<std::uint64_t>(creation.dwHighDateTime) << 32) | creation.dwLowDateTime;
}

bool IsDescendant(DWORD pid, DWORD root, const std::unordered_map<DWORD, DWORD>& parents,
    std::unordered_map<DWORD, std::uint64_t>& creationTimes)
{
    DWORD current = pid;
    for (std::size_t depth = 0; depth <= parents.size(); ++depth)
    {
        if (current == root)
            return true;
        const auto found = parents.find(current);
        if (found == parents.end())
            return false;
        const DWORD parent = found->second;
        if (parent == current)
            return false;
        auto timeFor = [&creationTimes](DWORD id) {
            const auto [entry, inserted] = creationTimes.emplace(id, 0);
            if (inserted)
                entry->second = ProcessCreationTime(id);
            return entry->second;
        };
        const std::uint64_t parentTime = timeFor(parent);
        const std::uint64_t childTime = timeFor(current);
        if (parentTime == 0 || childTime == 0 || parentTime > childTime)
            return false;
        current = parent;
    }
    return false;
}

std::wstring ExecutableIconSpec()
{
    std::wstring path(MAX_PATH, L'\0');
    for (;;)
    {
        const DWORD length = GetModuleFileNameW(nullptr, path.data(), static_cast<DWORD>(path.size()));
        if (length == 0)
            return {};
        if (length < path.size())
        {
            path.resize(length);
            break;
        }
        if (path.size() >= 32768)
            return {};
        path.resize(path.size() * 2);
    }
    path += L",0";
    return path;
}

void BrandSession(IAudioSessionControl* control, const std::wstring& iconSpec)
{
    LPWSTR currentName = nullptr;
    const HRESULT nameResult = control->GetDisplayName(&currentName);
    const bool nameMatches = SUCCEEDED(nameResult) && currentName && kDisplayName == std::wstring(currentName);
    if (currentName)
        CoTaskMemFree(currentName);
    if (!nameMatches)
        control->SetDisplayName(kDisplayName, nullptr);

    if (iconSpec.empty())
        return;
    LPWSTR currentIcon = nullptr;
    const HRESULT iconResult = control->GetIconPath(&currentIcon);
    const bool iconMatches = SUCCEEDED(iconResult) && currentIcon && iconSpec == currentIcon;
    if (currentIcon)
        CoTaskMemFree(currentIcon);
    if (!iconMatches)
        control->SetIconPath(iconSpec.c_str(), nullptr);
}

void ScanSessions(DWORD root, const std::wstring& iconSpec)
{
    ComPtr<IMMDeviceEnumerator> enumerator;
    if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL,
        IID_PPV_ARGS(enumerator.GetAddressOf()))))
        return;

    ComPtr<IMMDeviceCollection> devices;
    if (FAILED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, devices.GetAddressOf())))
        return;
    UINT deviceCount = 0;
    if (FAILED(devices->GetCount(&deviceCount)))
        return;

    std::unordered_map<DWORD, DWORD> parents;
    bool parentsLoaded = false;
    std::unordered_map<DWORD, std::uint64_t> creationTimes;

    for (UINT index = 0; index < deviceCount; ++index)
    {
        ComPtr<IMMDevice> device;
        if (FAILED(devices->Item(index, device.GetAddressOf())))
            continue;
        ComPtr<IAudioSessionManager2> manager;
        if (FAILED(device->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr,
            reinterpret_cast<void**>(manager.GetAddressOf()))))
            continue;
        ComPtr<IAudioSessionEnumerator> sessions;
        if (FAILED(manager->GetSessionEnumerator(sessions.GetAddressOf())))
            continue;
        int sessionCount = 0;
        if (FAILED(sessions->GetCount(&sessionCount)))
            continue;

        for (int slot = 0; slot < sessionCount; ++slot)
        {
            ComPtr<IAudioSessionControl> control;
            if (FAILED(sessions->GetSession(slot, control.GetAddressOf())))
                continue;
            ComPtr<IAudioSessionControl2> control2;
            if (FAILED(control.As(&control2)))
                continue;
            DWORD pid = 0;
            if (FAILED(control2->GetProcessId(&pid)) || pid == 0)
                continue;
            if (pid != root)
            {
                if (!parentsLoaded)
                {
                    parents = ProcessParents();
                    parentsLoaded = true;
                }
                if (!IsDescendant(pid, root, parents, creationTimes))
                    continue;
            }
            BrandSession(control.Get(), iconSpec);
        }
    }
}

void Run()
{
    const HRESULT init = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
    if (FAILED(init))
        return;
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL);
    const DWORD root = GetCurrentProcessId();
    const std::wstring iconSpec = ExecutableIconSpec();
    for (;;)
    {
        ScanSessions(root, iconSpec);
        Sleep(kScanIntervalMs);
    }
}
}

namespace shiro
{
void StartAudioSessionBranding()
{
    if (GetEnvironmentVariableW(L"SHIROVIEW_TEST_DISABLE_AUDIO_BRANDING", nullptr, 0) > 0)
        return;
    try
    {
        std::thread(Run).detach();
    }
    catch (...)
    {
        // Audio-session naming is cosmetic; never take the application down for it.
    }
}
}