#include <windows.h>
#include <shlobj.h>
#include <strsafe.h>

#include <new>
#include <string>

namespace
{
    // {AAF7FAFC-328E-4A47-ACE6-C066B609A42E}
    constexpr CLSID kIconHandlerClsid = {
        0xAAF7FAFC, 0x328E, 0x4A47, {0xAC, 0xE6, 0xC0, 0x66, 0xB6, 0x09, 0xA4, 0x2E}
    };

    HMODULE g_module = nullptr;
    volatile LONG g_objectCount = 0;
    volatile LONG g_lockCount = 0;

    struct ExtensionIcon
    {
        const wchar_t* extension;
        const wchar_t* icon;
    };

    constexpr ExtensionIcon kExtensionIcons[] = {
#include "ShiroViewIconMap.inc"
    };

    constexpr ExtensionIcon kBaseNames[] = {
        {L"Dockerfile", L"dockerfile"},
        {L"Containerfile", L"dockerfile"},
        {L"Gemfile", L"ruby"},
        {L"Rakefile", L"ruby"},
        {L"Vagrantfile", L"ruby"},
    };

    bool EqualsNoCase(const std::wstring& left, const wchar_t* right)
    {
        return CompareStringOrdinal(left.c_str(), static_cast<int>(left.size()), right, -1, TRUE) == CSTR_EQUAL;
    }

    const wchar_t* IconForPath(const std::wstring& path)
    {
        const auto fileNameStart = path.find_last_of(L"\\/");
        const std::wstring fileName = fileNameStart == std::wstring::npos ? path : path.substr(fileNameStart + 1);
        for (const auto& entry : kBaseNames)
        {
            if (EqualsNoCase(fileName, entry.extension))
                return entry.icon;
        }

        const auto dot = fileName.find_last_of(L'.');
        if (dot == std::wstring::npos || dot == 0)
            return L"text";
        const std::wstring extension = fileName.substr(dot);
        for (const auto& entry : kExtensionIcons)
        {
            if (EqualsNoCase(extension, entry.extension))
                return entry.icon;
        }
        return L"text";
    }

    std::wstring ModuleDirectory()
    {
        wchar_t buffer[4096]{};
        const DWORD length = GetModuleFileNameW(g_module, buffer, static_cast<DWORD>(_countof(buffer)));
        if (length == 0 || length >= _countof(buffer))
            return {};
        std::wstring directory(buffer, length);
        const auto slash = directory.find_last_of(L"\\/");
        if (slash == std::wstring::npos)
            return {};
        directory.resize(slash + 1);
        return directory;
    }

    std::wstring IconFileForPath(const std::wstring& path)
    {
        const std::wstring directory = ModuleDirectory();
        if (directory.empty())
            return {};
        std::wstring iconFile = directory + L"file-icons\\" + IconForPath(path) + L".ico";
        if (GetFileAttributesW(iconFile.c_str()) != INVALID_FILE_ATTRIBUTES)
            return iconFile;
        const std::wstring fallback = directory + L"ShiroView.exe";
        if (GetFileAttributesW(fallback.c_str()) != INVALID_FILE_ATTRIBUTES)
            return fallback;
        return {};
    }

    class IconHandler final : public IExtractIconW, public IPersistFile
    {
    public:
        IconHandler()
        {
            InterlockedIncrement(&g_objectCount);
        }

        ~IconHandler()
        {
            InterlockedDecrement(&g_objectCount);
        }

        IconHandler(const IconHandler&) = delete;
        IconHandler& operator=(const IconHandler&) = delete;

        STDMETHODIMP QueryInterface(REFIID riid, void** ppv) override
        {
            if (!ppv)
                return E_POINTER;
            *ppv = nullptr;
            if (riid == __uuidof(IUnknown) || riid == __uuidof(IPersist) || riid == __uuidof(IPersistFile))
            {
                *ppv = static_cast<IPersistFile*>(this);
            }
            else if (riid == __uuidof(IExtractIconW))
            {
                *ppv = static_cast<IExtractIconW*>(this);
            }
            else
            {
                return E_NOINTERFACE;
            }
            AddRef();
            return S_OK;
        }

        STDMETHODIMP_(ULONG) AddRef() override
        {
            return static_cast<ULONG>(InterlockedIncrement(&referenceCount_));
        }

        STDMETHODIMP_(ULONG) Release() override
        {
            const LONG result = InterlockedDecrement(&referenceCount_);
            if (result == 0)
                delete this;
            return static_cast<ULONG>(result);
        }

        STDMETHODIMP GetClassID(CLSID* classId) override
        {
            if (!classId)
                return E_POINTER;
            *classId = kIconHandlerClsid;
            return S_OK;
        }

        STDMETHODIMP IsDirty() override
        {
            return S_FALSE;
        }

        STDMETHODIMP Load(LPCOLESTR fileName, DWORD) override
        {
            if (!fileName)
                return E_INVALIDARG;
            filePath_ = fileName;
            return S_OK;
        }

        STDMETHODIMP Save(LPCOLESTR, BOOL) override
        {
            return E_NOTIMPL;
        }

        STDMETHODIMP SaveCompleted(LPCOLESTR) override
        {
            return E_NOTIMPL;
        }

        STDMETHODIMP GetCurFile(LPOLESTR* fileName) override
        {
            if (fileName)
                *fileName = nullptr;
            return E_NOTIMPL;
        }

        STDMETHODIMP GetIconLocation(UINT, LPWSTR iconFile, UINT cchMax, int* index, UINT* flags) override
        {
            if (!iconFile || !index || !flags || cchMax == 0)
                return E_INVALIDARG;
            const std::wstring resolved = IconFileForPath(filePath_);
            if (resolved.empty())
                return S_FALSE;
            const HRESULT result = StringCchCopyW(iconFile, cchMax, resolved.c_str());
            if (FAILED(result))
                return result;
            *index = 0;
            *flags = 0;
            return S_OK;
        }

        STDMETHODIMP Extract(PCWSTR, UINT, HICON* largeIcon, HICON* smallIcon, UINT iconSize) override
        {
            (void)iconSize;
            if (largeIcon)
                *largeIcon = nullptr;
            if (smallIcon)
                *smallIcon = nullptr;
            return S_FALSE;
        }

    private:
        LONG referenceCount_ = 1;
        std::wstring filePath_;
    };

    class ClassFactory final : public IClassFactory
    {
    public:
        ClassFactory()
        {
            InterlockedIncrement(&g_objectCount);
        }

        ~ClassFactory()
        {
            InterlockedDecrement(&g_objectCount);
        }

        ClassFactory(const ClassFactory&) = delete;
        ClassFactory& operator=(const ClassFactory&) = delete;

        STDMETHODIMP QueryInterface(REFIID riid, void** ppv) override
        {
            if (!ppv)
                return E_POINTER;
            *ppv = nullptr;
            if (riid == __uuidof(IUnknown) || riid == __uuidof(IClassFactory))
            {
                *ppv = static_cast<IClassFactory*>(this);
            }
            else
            {
                return E_NOINTERFACE;
            }
            AddRef();
            return S_OK;
        }

        STDMETHODIMP_(ULONG) AddRef() override
        {
            return static_cast<ULONG>(InterlockedIncrement(&referenceCount_));
        }

        STDMETHODIMP_(ULONG) Release() override
        {
            const LONG result = InterlockedDecrement(&referenceCount_);
            if (result == 0)
                delete this;
            return static_cast<ULONG>(result);
        }

        STDMETHODIMP CreateInstance(IUnknown* outer, REFIID riid, void** ppv) override
        {
            if (outer)
                return CLASS_E_NOAGGREGATION;
            if (!ppv)
                return E_POINTER;
            *ppv = nullptr;
            auto* handler = new (std::nothrow) IconHandler();
            if (!handler)
                return E_OUTOFMEMORY;
            const HRESULT result = handler->QueryInterface(riid, ppv);
            handler->Release();
            return result;
        }

        STDMETHODIMP LockServer(BOOL lock) override
        {
            if (lock)
                InterlockedIncrement(&g_lockCount);
            else
                InterlockedDecrement(&g_lockCount);
            return S_OK;
        }

    private:
        LONG referenceCount_ = 1;
    };
}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID)
{
    if (reason == DLL_PROCESS_ATTACH)
    {
        g_module = module;
        DisableThreadLibraryCalls(module);
    }
    return TRUE;
}

STDAPI DllGetClassObject(REFCLSID clsid, REFIID riid, LPVOID* ppv)
{
    if (!ppv)
        return E_POINTER;
    *ppv = nullptr;
    if (clsid != kIconHandlerClsid)
        return CLASS_E_CLASSNOTAVAILABLE;
    auto* factory = new (std::nothrow) ClassFactory();
    if (!factory)
        return E_OUTOFMEMORY;
    const HRESULT result = factory->QueryInterface(riid, ppv);
    factory->Release();
    return result;
}

STDAPI DllCanUnloadNow()
{
    return g_objectCount == 0 && g_lockCount == 0 ? S_OK : S_FALSE;
}
