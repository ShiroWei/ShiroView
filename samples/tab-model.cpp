#include <iostream>
#include <string>
#include <vector>

namespace shiro {
struct Tab {
    std::wstring name;
    bool dirty = false;
};

std::size_t CountDirty(const std::vector<Tab>& tabs) {
    std::size_t count = 0;
    for (const auto& tab : tabs) {
        if (tab.dirty)
            ++count;
    }
    return count;
}
} // namespace shiro

int main() {
    std::vector<shiro::Tab> tabs{ { L"README.md", true }, { L"main.cpp", false } };
    std::cout << shiro::CountDirty(tabs) << '\n';
    return 0;
}
