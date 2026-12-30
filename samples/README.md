# ShiroView 设计笔记

> 一个**快速、轻盈**的 Markdown 与文本编辑器。编辑区域就是主角。

## 核心体验

- **秒开**：冷启动尽可能接近瞬发。
- **简洁**：以编辑区域为中心，不默认展示复杂侧边栏。
- **通用**：打开文件就能查看和编辑。
- [x] Markdown 双模式
- [ ] PDF 预览

### 双模式

在「实时预览」中，标题、**加粗**、*斜体*、~~删除线~~、`行内代码` 和 [链接](https://example.com) 会直接排版。
切换到源码模式时，markers 会重新出现。

> 提示：光标所在行会临时显示 Markdown 标记，方便直接修改。

```ts
type ViewMode = 'rich' | 'source';

export function switchMode(mode: ViewMode): string {
  return mode === 'rich' ? '实时预览' : '源码';
}
```

---

| 特性 | 状态 |
| --- | --- |
| WYSIWYG | 完成 |
| 源代码 | 完成 |
| PDF | 后续 |

![ShiroView 图标](./banner.png)

更多内容请参考 [Sublime Text](https://www.sublimetext.com)。
