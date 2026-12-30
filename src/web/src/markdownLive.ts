import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import type { Range } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';

export interface MarkdownPreviewOptions {
  resolveImage: (source: string, alt: string) => string | null;
}

const hidden = Decoration.replace({});
const markCache = new Map<string, Decoration>();
const lineCache = new Map<string, Decoration>();

function mark(className: string): Decoration {
  let decoration = markCache.get(className);
  if (!decoration) {
    decoration = Decoration.mark({ class: className });
    markCache.set(className, decoration);
  }
  return decoration;
}

function line(className: string): Decoration {
  let decoration = lineCache.get(className);
  if (!decoration) {
    decoration = Decoration.line({ class: className });
    lineCache.set(className, decoration);
  }
  return decoration;
}

class BulletWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const element = document.createElement('span');
    element.className = 'cm-md-bullet';
    element.textContent = '•';
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class QuoteMarkWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const element = document.createElement('span');
    element.className = 'cm-md-quote-mark';
    element.textContent = '▎';
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class TaskWidget extends WidgetType {
  constructor(
    readonly view: EditorView,
    readonly offset: number,
    readonly checked: boolean,
  ) {
    super();
  }

  eq(other: TaskWidget): boolean {
    return this.offset === other.offset && this.checked === other.checked;
  }

  toDOM(): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `cm-md-task${this.checked ? ' is-checked' : ''}`;
    button.setAttribute('role', 'checkbox');
    button.setAttribute('aria-checked', String(this.checked));
    button.setAttribute('aria-label', this.checked ? '标记为未完成' : '标记为已完成');
    button.tabIndex = -1;
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    button.addEventListener('mousedown', stop);
    button.addEventListener('click', (event) => {
      stop(event);
      if (this.view.state.doc.length < this.offset + 3)
        return;
      this.view.dispatch({
        changes: { from: this.offset, to: this.offset + 3, insert: this.checked ? '[ ]' : '[x]' },
        userEvent: 'input.toggle',
      });
    });
    return button;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class RuleWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const element = document.createElement('span');
    element.className = 'cm-md-rule';
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class ImageWidget extends WidgetType {
  constructor(
    readonly source: string,
    readonly rawSource: string,
    readonly alt: string,
  ) {
    super();
  }

  eq(other: ImageWidget): boolean {
    return this.source === other.source && this.alt === other.alt && this.rawSource === other.rawSource;
  }

  toDOM(): HTMLElement {
    const wrapper = document.createElement('span');
    wrapper.className = 'cm-md-image';
    const fallback = document.createElement('span');
    fallback.className = 'cm-md-image-fallback';
    fallback.textContent = this.alt || this.rawSource || '图片';

    if (!this.source) {
      wrapper.classList.add('is-broken');
      wrapper.appendChild(fallback);
      return wrapper;
    }

    const image = document.createElement('img');
    image.src = this.source;
    image.alt = this.alt;
    image.loading = 'lazy';
    image.draggable = false;
    image.addEventListener('error', () => {
      wrapper.classList.add('is-broken');
      fallback.textContent = `${this.alt || '图片'} · 无法加载`;
      wrapper.replaceChildren(fallback);
    });
    wrapper.appendChild(image);

    if (this.alt) {
      const caption = document.createElement('span');
      caption.className = 'cm-md-image-caption';
      caption.textContent = this.alt;
      wrapper.appendChild(caption);
    }
    return wrapper;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

function buildDecorations(view: EditorView, options: MarkdownPreviewOptions): DecorationSet {
  const doc = view.state.doc;
  const parts: Range<Decoration>[] = [];
  const activeLines = new Set<number>();
  for (const range of view.state.selection.ranges) {
    activeLines.add(doc.lineAt(range.from).number);
    activeLines.add(doc.lineAt(range.to).number);
  }
  const isActive = (position: number) => activeLines.has(doc.lineAt(position).number);
  const viewportFirst = doc.lineAt(view.viewport.from).number;
  const viewportLast = doc.lineAt(view.viewport.to).number;

  const hide = (from: number, to: number) => {
    if (to > from)
      parts.push(hidden.range(from, to));
  };
  const addMark = (from: number, to: number, className: string) => {
    if (to > from)
      parts.push(mark(className).range(from, to));
  };
  const addLine = (lineStart: number, className: string) => {
    parts.push(line(className).range(lineStart));
  };
  const forVisibleLines = (node: SyntaxNode, callback: (lineNumber: number, line: ReturnType<typeof doc.lineAt>) => void) => {
    if (node.to <= node.from)
      return;
    const first = doc.lineAt(node.from).number;
    const last = doc.lineAt(node.to - 1).number;
    for (let number = Math.max(first, viewportFirst); number <= Math.min(last, viewportLast); number++)
      callback(number, doc.line(number));
  };

  const tree = ensureSyntaxTree(view.state, Math.min(doc.length, view.viewport.to + 800), 60) ??
    syntaxTree(view.state);
  if (!tree)
    return Decoration.none;

  const handleInlineDelimiters = (node: SyntaxNode, name: string, className: string) => {
    addMark(node.from, node.to, className);
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name === name && !isActive(child.from))
        hide(child.from, child.to);
    }
  };

  const handleFencedCode = (node: SyntaxNode): void => {
    const firstLine = doc.lineAt(node.from).number;
    const lastLine = doc.lineAt(Math.max(node.from, node.to - 1)).number;
    forVisibleLines(node, (number, current) => {
      let classes = 'cm-md-codeblock-line';
      if (number === firstLine)
        classes += ' cm-md-codeblock-start';
      if (number === lastLine)
        classes += ' cm-md-codeblock-end';
      addLine(current.from, classes);
    });

    const marks: SyntaxNode[] = [];
    let info: SyntaxNode | null = null;
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name === 'CodeMark')
        marks.push(child);
      else if (child.name === 'CodeInfo')
        info = child;
    }
    if (marks.length > 0 && !isActive(marks[0].from))
      hide(marks[0].from, marks[0].to);
    if (marks.length > 1 && !isActive(marks[marks.length - 1].from))
      hide(marks[marks.length - 1].from, marks[marks.length - 1].to);
    if (info && !isActive(info.from))
      hide(info.from, info.to);
  };

  const handleTable = (node: SyntaxNode): void => {
    forVisibleLines(node, (_number, current) => addLine(current.from, 'cm-md-table-line'));
  };

  for (const visible of view.visibleRanges) {
    tree.iterate({
      from: visible.from,
      to: visible.to,
      enter: (reference) => {
        const node = reference.node;
        const name = reference.name;

        if (name.startsWith('ATXHeading') && name.length === 11) {
          const level = name.slice(-1);
          const currentLine = doc.lineAt(node.from);
          addLine(currentLine.from, `cm-md-heading-line cm-md-h${level}-line`);
          const marks: SyntaxNode[] = [];
          for (let child = node.firstChild; child; child = child.nextSibling) {
            if (child.name === 'HeaderMark')
              marks.push(child);
          }
          if (marks.length > 0) {
            let start = marks[0].to;
            while (start < currentLine.to) {
              const char = doc.sliceString(start, start + 1);
              if (char !== ' ' && char !== '\t')
                break;
              start++;
            }
            let end = marks.length > 1 ? marks[marks.length - 1].from : currentLine.to;
            while (end > start) {
              const char = doc.sliceString(end - 1, end);
              if (char !== ' ' && char !== '\t')
                break;
              end--;
            }
            if (!isActive(node.from)) {
              hide(currentLine.from, start);
              if (end < currentLine.to)
                hide(end, currentLine.to);
            }
            addMark(start, end, `cm-md-heading cm-md-h${level}`);
          }
          return true;
        }

        if (name === 'StrongEmphasis') {
          handleInlineDelimiters(node, 'EmphasisMark', 'cm-md-strong');
          return true;
        }
        if (name === 'Emphasis') {
          handleInlineDelimiters(node, 'EmphasisMark', 'cm-md-em');
          return true;
        }
        if (name === 'Strikethrough') {
          handleInlineDelimiters(node, 'StrikethroughMark', 'cm-md-strike');
          return true;
        }
        if (name === 'InlineCode') {
          addMark(node.from, node.to, 'cm-md-inline-code');
          for (let child = node.firstChild; child; child = child.nextSibling) {
            if (child.name === 'CodeMark' && !isActive(child.from))
              hide(child.from, child.to);
          }
          return false;
        }
        if (name === 'Image') {
          if (!isActive(node.from)) {
            let alt = '';
            let source = '';
            const marks: SyntaxNode[] = [];
            for (let child = node.firstChild; child; child = child.nextSibling) {
              if (child.name === 'LinkMark')
                marks.push(child);
              else if (child.name === 'URL')
                source = doc.sliceString(child.from, child.to);
            }
            if (marks.length >= 2)
              alt = doc.sliceString(marks[0].to, marks[1].from);
            const resolved = options.resolveImage(source, alt);
            parts.push(Decoration.replace({
              widget: new ImageWidget(resolved ?? '', source, alt),
            }).range(node.from, node.to));
          }
          return false;
        }
        if (name === 'Link') {
          let url: SyntaxNode | null = null;
          const marks: SyntaxNode[] = [];
          for (let child = node.firstChild; child; child = child.nextSibling) {
            if (child.name === 'URL')
              url = child;
            else if (child.name === 'LinkMark')
              marks.push(child);
          }
          if (marks.length >= 2)
            addMark(marks[0].to, marks[1].from, 'cm-md-link');
          for (let child = node.firstChild; child; child = child.nextSibling) {
            if ((child.name === 'LinkMark' || child.name === 'URL' || child.name === 'LinkTitle') && !isActive(child.from))
              hide(child.from, child.to);
          }
          void url;
          return true;
        }
        if (name === 'URL' && node.parent?.name === 'Paragraph') {
          addMark(node.from, node.to, 'cm-md-link');
          return false;
        }
        if (name === 'Blockquote') {
          forVisibleLines(node, (_number, current) => addLine(current.from, 'cm-md-quote-line'));
          return true;
        }
        if (name === 'QuoteMark') {
          if (!isActive(node.from)) {
            parts.push(Decoration.replace({ widget: new QuoteMarkWidget() }).range(node.from, node.to));
          }
          return false;
        }
        if (name === 'ListMark') {
          if (!isActive(node.from)) {
            const text = doc.sliceString(node.from, node.to);
            const isBullet = text === '-' || text === '*' || text === '+';
            const hasTask = node.parent?.getChild('Task') != null;
            if (hasTask) {
              hide(node.from, node.to);
            } else if (isBullet) {
              parts.push(Decoration.replace({ widget: new BulletWidget() }).range(node.from, node.to));
            }
          }
          return false;
        }
        if (name === 'TaskMarker') {
          if (!isActive(node.from)) {
            const text = doc.sliceString(node.from, node.to).toLowerCase();
            parts.push(Decoration.replace({
              widget: new TaskWidget(view, node.from, text === '[x]'),
            }).range(node.from, node.to));
          }
          return false;
        }
        if (name === 'HorizontalRule') {
          if (!isActive(node.from)) {
            parts.push(Decoration.replace({ widget: new RuleWidget() }).range(node.from, node.to));
          }
          return false;
        }
        if (name === 'FencedCode') {
          handleFencedCode(node);
          return false;
        }
        if (name === 'Table') {
          handleTable(node);
          return true;
        }
        if (name === 'TableHeader') {
          const currentLine = doc.lineAt(node.from);
          addLine(currentLine.from, 'cm-md-table-header');
          return true;
        }
        if (name === 'TableDelimiter' && node.parent?.name === 'Table') {
          const currentLine = doc.lineAt(node.from);
          addLine(currentLine.from, 'cm-md-table-delimiter');
          return false;
        }
        return true;
      },
    });
  }

  return Decoration.set(parts, true);
}

export function markdownLivePreview(options: MarkdownPreviewOptions) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildDecorations(view, options);
      }

      update(update: ViewUpdate) {
        const treeChanged = syntaxTree(update.state) !== syntaxTree(update.startState);
        if (update.docChanged || update.viewportChanged || update.selectionSet || treeChanged)
          this.decorations = buildDecorations(update.view, options);
      }
    },
    {
      decorations: (plugin) => plugin.decorations,
    },
  );
}
