import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  selectAll,
  undo,
} from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxTree,
} from '@codemirror/language';
import {
  highlightSelectionMatches,
  openSearchPanel,
  search,
  searchKeymap,
} from '@codemirror/search';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
  type ViewUpdate,
} from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import { languageExtension } from './languages';
import { markdownLivePreview } from './markdownLive';
import { shiroEditorTheme, shiroHighlighting } from './theme';
import type { LanguageId } from './types';

export interface ShiroEditorOptions {
  doc: string;
  language: LanguageId;
  markdownRich: boolean;
  wrap: boolean;
  indentSize: number | null;
  resolveImage: (source: string, alt: string) => string | null;
  copyText: (text: string) => Promise<boolean>;
  openLink: (url: string) => void;
  onUpdate: (update: ViewUpdate) => void;
}

function findLinkAt(view: EditorView, position: number): string | null {
  let node: SyntaxNode | null = syntaxTree(view.state).resolveInner(position, 1);
  for (; node; node = node.parent) {
    if (node.name === 'Link') {
      const url = node.getChild('URL');
      return url ? view.state.doc.sliceString(url.from, url.to) : null;
    }
    if (node.name === 'URL' && node.parent?.name === 'Paragraph')
      return view.state.doc.sliceString(node.from, node.to);
    if (node.name === 'Paragraph' || node.name === 'Document')
      break;
  }
  return null;
}

export class ShiroEditor {
  readonly view: EditorView;
  language: LanguageId;
  private readonly options: ShiroEditorOptions;
  private readonly gutterCompartment = new Compartment();
  private readonly wrapCompartment = new Compartment();
  private readonly livePreviewCompartment = new Compartment();
  private readonly languageCompartment = new Compartment();
  private readonly indentCompartment = new Compartment();
  private readonly host: HTMLElement;
  private rich: boolean;

  constructor(parent: HTMLElement, options: ShiroEditorOptions) {
    this.host = parent;
    this.options = options;
    this.language = options.language;
    this.rich = options.language === 'markdown' && options.markdownRich;
    this.view = new EditorView({
      parent,
      state: EditorState.create({
        doc: options.doc,
        extensions: this.buildExtensions(),
      }),
    });
    this.host.classList.toggle('rich-markdown', this.rich);
  }

  private gutters(visible: boolean): Extension {
    return visible
      ? [lineNumbers(), foldGutter({ openText: '▾', closedText: '▸' })]
      : [];
  }

  private languageExtensions(): Extension {
    const extensions: Extension[] = [languageExtension(this.language)];
    if (this.language === 'text' && this.options.indentSize == null)
      extensions.push(indentUnit.of('    '));
    return extensions;
  }

  private indentExtensions(): Extension {
    const size = this.options.indentSize;
    if (size == null)
      return EditorState.tabSize.of(4);
    return [indentUnit.of(' '.repeat(size)), EditorState.tabSize.of(size)];
  }

  private buildExtensions(): Extension[] {
    const extensions: Extension[] = [
      this.gutterCompartment.of(this.gutters(!this.rich)),
      this.wrapCompartment.of(this.options.wrap ? EditorView.lineWrapping : []),
      this.livePreviewCompartment.of(
        this.rich
          ? markdownLivePreview({ resolveImage: this.options.resolveImage, copyText: this.options.copyText })
          : [],
      ),
      history(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion({ activateOnTyping: true }),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      rectangularSelection(),
      highlightSelectionMatches(),
      search({ top: true }),
      EditorState.phrases.of({
        Find: '查找',
        Replace: '替换',
        next: '下一个',
        previous: '上一个',
        all: '全部',
        'match case': '区分大小写',
        regexp: '正则',
        'by word': '全词',
        replace: '替换',
        'replace all': '全部替换',
        close: '关闭',
        'Go to line': '跳转到行',
        'current line': '当前行',
        line: '行',
      }),
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...completionKeymap,
        indentWithTab,
      ]),
      this.languageCompartment.of(this.languageExtensions()),
      this.indentCompartment.of(this.indentExtensions()),
      shiroHighlighting,
      shiroEditorTheme,
      EditorView.contentAttributes.of({
        spellcheck: 'false',
        autocapitalize: 'off',
        autocomplete: 'off',
        'aria-label': this.rich ? 'Markdown 实时编辑器' : '文本编辑器',
      }),
      EditorView.updateListener.of((update) => this.options.onUpdate(update)),
      EditorView.domEventHandlers({
        mousedown: (event, view) => this.handleMouseDown(event, view),
      }),
    ];
    return extensions;
  }

  private updateAriaLabel(): void {
    const label = this.rich
      ? 'Markdown 实时编辑器'
      : this.language === 'markdown'
        ? 'Markdown 源码编辑器'
        : '文本编辑器';
    this.view.contentDOM.setAttribute('aria-label', label);
  }

  setLanguage(language: LanguageId): void {
    if (this.language === language)
      return;
    this.language = language;
    this.options.language = language;
    if (language !== 'markdown') {
      this.rich = false;
      this.options.markdownRich = false;
    }
    this.view.dispatch({
      effects: [
        this.languageCompartment.reconfigure(this.languageExtensions()),
        this.livePreviewCompartment.reconfigure(
          this.rich ? markdownLivePreview({ resolveImage: this.options.resolveImage, copyText: this.options.copyText }) : [],
        ),
        this.gutterCompartment.reconfigure(this.gutters(!this.rich)),
      ],
    });
    this.host.classList.toggle('rich-markdown', this.rich);
    this.updateAriaLabel();
    this.view.requestMeasure();
  }

  private handleMouseDown(event: MouseEvent, view: EditorView): boolean {
    if (event.button !== 0)
      return false;
    const modifier = event.ctrlKey || event.metaKey;
    const rich = this.rich;
    const target = event.target instanceof Element
      ? event.target.closest<HTMLElement>('.cm-md-html-link, .md-table-link')
      : null;
    const targetHref = target?.dataset.href;
    if (targetHref && (rich || modifier)) {
      event.preventDefault();
      this.options.openLink(targetHref);
      return true;
    }
    if (!rich && !modifier)
      return false;
    const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (position == null)
      return false;
    const url = findLinkAt(view, position);
    if (!url)
      return false;
    event.preventDefault();
    this.options.openLink(url);
    return true;
  }

  setMarkdownRich(rich: boolean): void {
    if (this.language !== 'markdown' || rich === this.rich)
      return;
    const scrollTop = this.view.scrollDOM.scrollTop;
    this.rich = rich;
    this.options.markdownRich = rich;
    this.view.dispatch({
      effects: [
        this.livePreviewCompartment.reconfigure(
          rich ? markdownLivePreview({ resolveImage: this.options.resolveImage, copyText: this.options.copyText }) : [],
        ),
        this.gutterCompartment.reconfigure(this.gutters(!rich)),
      ],
    });
    this.host.classList.toggle('rich-markdown', rich);
    this.updateAriaLabel();
    this.view.requestMeasure({
      read: () => scrollTop,
      write: () => {
        this.view.scrollDOM.scrollTop = scrollTop;
      },
    });
  }

  setWrap(wrap: boolean): void {
    this.options.wrap = wrap;
    this.view.dispatch({
      effects: this.wrapCompartment.reconfigure(wrap ? EditorView.lineWrapping : []),
    });
    this.view.requestMeasure();
  }

  setIndent(size: number | null): void {
    const normalized = size == null ? null : Math.max(1, Math.min(8, Math.round(size)));
    if (this.options.indentSize === normalized)
      return;
    this.options.indentSize = normalized;
    this.view.dispatch({
      effects: [
        this.languageCompartment.reconfigure(this.languageExtensions()),
        this.indentCompartment.reconfigure(this.indentExtensions()),
      ],
    });
    this.view.requestMeasure();
  }

  focus(): void {
    this.view.focus();
  }

  measure(): void {
    this.view.requestMeasure();
  }

  openSearch(replace = false): void {
    this.view.focus();
    openSearchPanel(this.view);
    requestAnimationFrame(() => {
      const selector = replace ? 'input[name="replace"]' : 'input[name="search"]';
      const input = this.view.dom.querySelector<HTMLInputElement>(`.cm-search ${selector}`);
      input?.focus();
      input?.select();
    });
  }

  undo(): boolean {
    return undo(this.view);
  }

  redo(): boolean {
    return redo(this.view);
  }

  selectAll(): boolean {
    return selectAll(this.view);
  }

  selectedText(): string {
    return this.view.state.selection.ranges
      .map((range) => this.view.state.sliceDoc(range.from, range.to))
      .filter(Boolean)
      .join('\n');
  }

  replaceSelection(text: string): void {
    this.view.dispatch(this.view.state.replaceSelection(text));
    this.view.focus();
  }

  deleteSelection(): void {
    const ranges = this.view.state.selection.ranges;
    if (ranges.some((range) => !range.empty))
      this.view.dispatch(this.view.state.replaceSelection(''));
    this.view.focus();
  }

  destroy(): void {
    this.view.destroy();
  }
}
