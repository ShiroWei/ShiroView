import { ensureSyntaxTree, syntaxTree, type Language } from '@codemirror/language';
import { StateField, type Extension, type Range, type Text } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from '@codemirror/view';
import { highlightTree } from '@lezer/highlight';
import type { SyntaxNode } from '@lezer/common';
import { codeFenceLanguage } from './languages';
import { shiroHighlightStyle } from './theme';

export interface MarkdownPreviewOptions {
  resolveImage: (source: string, alt: string) => string | null;
  copyText: (text: string) => Promise<boolean>;
}

const hidden = Decoration.replace({});
const markCache = new Map<string, Decoration>();
const lineCache = new Map<string, Decoration>();
const MAX_BLOCK_SCAN_BYTES = 4 * 1024 * 1024;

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
    readonly inline = false,
  ) {
    super();
  }

  eq(other: ImageWidget): boolean {
    return this.source === other.source &&
      this.alt === other.alt &&
      this.rawSource === other.rawSource &&
      this.inline === other.inline;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement('span');
    wrapper.className = this.inline ? 'cm-md-inline-image' : 'cm-md-image';
    const fallback = document.createElement('span');
    fallback.className = 'cm-md-image-fallback';
    fallback.textContent = this.alt || this.rawSource || '图片';
    let measureScheduled = false;
    const settle = () => {
      if (measureScheduled)
        return;
      measureScheduled = true;
      requestAnimationFrame(() => {
        measureScheduled = false;
        if (view.dom.isConnected)
          view.requestMeasure();
      });
    };

    if (!this.source) {
      wrapper.classList.add('is-broken');
      wrapper.appendChild(fallback);
      return wrapper;
    }

    const image = document.createElement('img');
    image.alt = this.alt;
    image.loading = 'lazy';
    image.draggable = false;
    image.addEventListener('load', settle);
    image.addEventListener('error', () => {
      wrapper.classList.add('is-broken');
      fallback.textContent = `${this.alt || '图片'} · 无法加载`;
      wrapper.replaceChildren(fallback);
      settle();
    });
    image.src = this.source;
    wrapper.appendChild(image);

    if (!this.inline && this.alt) {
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

/* --------------------------------------------------------------------------
 * Raw HTML support for Markdown
 * -------------------------------------------------------------------------- */

type HtmlAlign = 'left' | 'center' | 'right';

interface HtmlAlignmentRange {
  fromLine: number;
  toLine: number;
  align: HtmlAlign;
}

interface ParsedHtmlTag {
  closing: boolean;
  name: string;
  attrs: string;
  selfClosing: boolean;
}

const HTML_VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const HTML_SKIP_TAGS = new Set([
  'applet', 'audio', 'base', 'button', 'canvas', 'embed', 'form', 'frame', 'frameset', 'iframe', 'input', 'link',
  'math', 'meta', 'noscript', 'object', 'optgroup', 'option', 'select', 'script', 'source', 'style', 'svg',
  'template', 'textarea', 'track', 'video',
]);
const HTML_NATIVE_TAGS = new Set([
  'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp',
  'small', 'strong', 'sub', 'sup', 'time', 'u', 'var',
]);
const HTML_HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const HTML_INLINE_MARKS: Record<string, string> = {
  b: 'cm-md-strong',
  strong: 'cm-md-strong',
  i: 'cm-md-em',
  em: 'cm-md-em',
  s: 'cm-md-strike',
  strike: 'cm-md-strike',
  del: 'cm-md-strike',
  code: 'cm-md-inline-code',
  kbd: 'cm-md-inline-code',
  a: 'cm-md-link',
  u: 'cm-md-underline',
  mark: 'cm-md-mark',
  sup: 'cm-md-html-sup',
  sub: 'cm-md-html-sub',
};

function parseHtmlTag(raw: string): ParsedHtmlTag | null {
  const match = /^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9:-]*)([^>]*)>$/.exec(raw.trim());
  if (!match)
    return null;
  let attrs = match[3];
  const selfClosing = /\/\s*$/.test(attrs);
  if (selfClosing)
    attrs = attrs.replace(/\/\s*$/, '');
  return {
    closing: match[1] === '/',
    name: match[2].toLowerCase(),
    attrs,
    selfClosing,
  };
}

function alignmentFromHtmlAttrs(attrs: string): HtmlAlign | null {
  const alignMatch = /\balign\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(attrs);
  const align = (alignMatch?.[1] ?? alignMatch?.[2] ?? alignMatch?.[3] ?? '').trim().toLowerCase();
  if (align === 'left' || align === 'center' || align === 'right')
    return align;
  const styleMatch = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
  if (styleMatch) {
    const styleAlign = /text-align\s*:\s*(left|center|right)/i.exec(styleMatch[1] ?? styleMatch[2] ?? '');
    if (styleAlign)
      return styleAlign[1].toLowerCase() as HtmlAlign;
  }
  return null;
}

function sanitizeHtmlDimension(value: string | null): string | null {
  if (!value)
    return null;
  const trimmed = value.trim();
  if (/^\d{1,4}(?:\.\d+)?$/.test(trimmed))
    return `${trimmed}px`;
  if (/^\d{1,4}(?:\.\d+)?px$/i.test(trimmed))
    return trimmed;
  if (/^\d{1,3}(?:\.\d+)?%$/.test(trimmed))
    return trimmed;
  return null;
}

interface HtmlRenderContext {
  resolveImage: (source: string, alt: string) => string | null;
  onImageSettled?: () => void;
}

function htmlImageFallback(text: string): HTMLElement {
  const fallback = document.createElement('span');
  fallback.className = 'cm-md-html-image-fallback';
  fallback.textContent = text;
  return fallback;
}

function appendHtmlImage(target: Node, element: Element, context: HtmlRenderContext): void {
  const source = (element.getAttribute('src') ?? '').trim();
  const alt = element.getAttribute('alt') ?? '';
  const title = element.getAttribute('title') ?? '';
  const resolved = source ? context.resolveImage(source, alt) : null;
  if (!resolved) {
    target.appendChild(htmlImageFallback(alt || source || '图片'));
    return;
  }

  const wrapper = document.createElement('span');
  wrapper.className = 'cm-md-html-image-wrap';
  const image = document.createElement('img');
  image.className = 'cm-md-html-image';
  image.alt = alt;
  if (title)
    image.title = title;
  image.loading = 'lazy';
  image.draggable = false;
  const width = sanitizeHtmlDimension(element.getAttribute('width'));
  const height = sanitizeHtmlDimension(element.getAttribute('height'));
  if (width)
    image.style.width = width;
  if (height)
    image.style.height = height;
  image.addEventListener('load', () => context.onImageSettled?.());
  image.addEventListener('error', () => {
    wrapper.replaceChildren(htmlImageFallback(alt || source || '图片'));
    context.onImageSettled?.();
  });
  image.src = resolved;
  wrapper.appendChild(image);
  target.appendChild(wrapper);
}

function appendHtmlChildren(source: Node, target: Node, context: HtmlRenderContext): void {
  for (const child of Array.from(source.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      target.appendChild(document.createTextNode(child.nodeValue ?? ''));
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE)
      continue;
    const element = child as Element;
    const name = element.tagName.toLowerCase();
    if (HTML_SKIP_TAGS.has(name))
      continue;
    if (name === 'img') {
      appendHtmlImage(target, element, context);
      continue;
    }
    if (name === 'br') {
      target.appendChild(document.createTextNode(' '));
      continue;
    }
    if (name === 'a') {
      const link = document.createElement('span');
      link.className = 'cm-md-link cm-md-html-link';
      const href = element.getAttribute('href') ?? '';
      link.dataset.href = href;
      link.setAttribute('role', 'link');
      const title = element.getAttribute('title') ?? href;
      if (title)
        link.title = title;
      appendHtmlChildren(element, link, context);
      target.appendChild(link);
      continue;
    }
    if (HTML_HEADING_TAGS.has(name)) {
      const heading = document.createElement('span');
      heading.className = `cm-md-html-heading cm-md-html-${name}`;
      appendHtmlChildren(element, heading, context);
      target.appendChild(heading);
      continue;
    }
    if (HTML_NATIVE_TAGS.has(name)) {
      const native = document.createElement(name);
      const title = element.getAttribute('title');
      if (title)
        native.title = title;
      appendHtmlChildren(element, native, context);
      target.appendChild(native);
      continue;
    }
    // Block-level and unknown tags are unwrapped: show their children but never raw tag text.
    appendHtmlChildren(element, target, context);
  }
}

function renderHtmlFragment(html: string, context: HtmlRenderContext): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = html;
  const output = document.createDocumentFragment();
  appendHtmlChildren(template.content, output, context);
  return output;
}

class HtmlFragmentWidget extends WidgetType {
  constructor(
    readonly html: string,
    readonly resolveImage: (source: string, alt: string) => string | null,
  ) {
    super();
  }

  eq(other: HtmlFragmentWidget): boolean {
    return this.html === other.html;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement('span');
    wrapper.className = 'cm-md-html-fragment';
    let measureScheduled = false;
    const onImageSettled = () => {
      if (measureScheduled)
        return;
      measureScheduled = true;
      requestAnimationFrame(() => {
        measureScheduled = false;
        if (view.dom.isConnected)
          view.requestMeasure();
      });
    };
    wrapper.appendChild(renderHtmlFragment(this.html, { resolveImage: this.resolveImage, onImageSettled }));
    return wrapper;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

class HtmlSpaceWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const space = document.createElement('span');
    space.className = 'cm-md-html-space';
    space.textContent = ' ';
    return space;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/* --------------------------------------------------------------------------
 * Block-level rendering (fenced code cards and Markdown tables)
 * -------------------------------------------------------------------------- */

type BlockKind = 'code' | 'table';
type TableAlignment = 'left' | 'center' | 'right' | null;

interface BlockRange {
  kind: BlockKind;
  from: number;
  to: number;
  editPos: number;
  info: string;
  label: string;
  code: string;
  raw: string;
}

interface ParsedTable {
  header: string[];
  alignments: TableAlignment[];
  rows: string[][];
}

interface BlockFieldState {
  blocks: BlockRange[];
  htmlAlignments: HtmlAlignmentRange[];
  activeFrom: number | null;
  decorations: DecorationSet;
  replaced: { from: number; to: number }[];
}

const FENCE_OPEN = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const TABLE_BLOCK_PREFIX = /^\s*(?:>|#{1,6}\s|[-*+]\s|\d+[.)]\s)/;

function isEscaped(text: string, index: number): boolean {
  let slashes = 0;
  for (let cursor = index - 1; cursor >= 0 && text[cursor] === '\\'; cursor--)
    slashes++;
  return slashes % 2 === 1;
}

function hasUnescapedPipe(text: string): boolean {
  for (let index = 0; index < text.length; index++) {
    if (text[index] === '|' && !isEscaped(text, index))
      return true;
  }
  return false;
}

function splitTableRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|'))
    text = text.slice(1);
  if (text.endsWith('|') && !isEscaped(text, text.length - 1))
    text = text.slice(0, -1);
  const cells: string[] = [];
  let current = '';
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '\\' && index + 1 < text.length && (text[index + 1] === '|' || text[index + 1] === '\\')) {
      current += text[index + 1];
      index++;
      continue;
    }
    if (char === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseAlignments(cells: string[]): TableAlignment[] | null {
  const alignments: TableAlignment[] = [];
  for (const cell of cells) {
    const value = cell.trim();
    if (!/^:?-+:?$/.test(value))
      return null;
    if (value.startsWith(':') && value.endsWith(':'))
      alignments.push('center');
    else if (value.endsWith(':'))
      alignments.push('right');
    else if (value.startsWith(':'))
      alignments.push('left');
    else
      alignments.push(null);
  }
  return alignments;
}

function parseTable(raw: string): ParsedTable | null {
  const lines = raw.split('\n');
  if (lines.length < 2)
    return null;
  const header = splitTableRow(lines[0]);
  const delimiter = splitTableRow(lines[1]);
  if (header.length === 0 || header.length !== delimiter.length)
    return null;
  const alignments = parseAlignments(delimiter);
  if (!alignments)
    return null;
  const rows: string[][] = [];
  for (const line of lines.slice(2)) {
    if (!line.trim())
      break;
    const cells = splitTableRow(line);
    while (cells.length < header.length)
      cells.push('');
    rows.push(cells.slice(0, header.length));
  }
  return { header, alignments, rows };
}

function scanTable(doc: Text, lineNo: number): { block: BlockRange; nextLine: number } | null {
  if (lineNo >= doc.lines)
    return null;
  const headerLine = doc.line(lineNo);
  const delimiterLine = doc.line(lineNo + 1);
  if (!hasUnescapedPipe(headerLine.text) || !hasUnescapedPipe(delimiterLine.text))
    return null;
  if (TABLE_BLOCK_PREFIX.test(headerLine.text))
    return null;
  const headerCells = splitTableRow(headerLine.text);
  const delimiterCells = splitTableRow(delimiterLine.text);
  if (headerCells.length === 0 || headerCells.length !== delimiterCells.length)
    return null;
  if (!parseAlignments(delimiterCells))
    return null;

  let lastLineNo = lineNo + 1;
  for (let candidate = lineNo + 2; candidate <= doc.lines; candidate++) {
    const candidateText = doc.line(candidate).text;
    if (!candidateText.trim() || !hasUnescapedPipe(candidateText))
      break;
    if (/^ {0,3}(`{3,}|~{3,})/.test(candidateText) || /^\s*>/.test(candidateText))
      break;
    lastLineNo = candidate;
  }
  const lastLine = doc.line(lastLineNo);
  return {
    block: {
      kind: 'table',
      from: headerLine.from,
      to: lastLine.to,
      editPos: headerLine.from,
      info: '',
      label: '表格',
      code: '',
      raw: doc.sliceString(headerLine.from, lastLine.to),
    },
    nextLine: lastLineNo + 1,
  };
}

function scanBlocks(doc: Text): BlockRange[] {
  const blocks: BlockRange[] = [];
  if (doc.length > MAX_BLOCK_SCAN_BYTES)
    return blocks;

  let lineNo = 1;
  while (lineNo <= doc.lines) {
    const current = doc.line(lineNo);
    const open = FENCE_OPEN.exec(current.text);
    if (open && !(open[2].startsWith('`') && open[3].includes('`'))) {
      const marker = open[2][0];
      const markerLength = open[2].length;
      const indent = open[1].length;
      const info = open[3].trim();
      let endLineNo = lineNo;
      let closed = false;
      for (let candidate = lineNo + 1; candidate <= doc.lines; candidate++) {
        const close = FENCE_CLOSE.exec(doc.line(candidate).text);
        if (close && close[1][0] === marker && close[1].length >= markerLength) {
          endLineNo = candidate;
          closed = true;
          break;
        }
        endLineNo = candidate;
      }

      const contentStart = lineNo + 1;
      const contentEnd = closed ? endLineNo - 1 : endLineNo;
      const codeLines: string[] = [];
      for (let candidate = contentStart; candidate <= contentEnd; candidate++) {
        let text = doc.line(candidate).text;
        let strip = 0;
        while (strip < indent && strip < text.length && text[strip] === ' ')
          strip++;
        codeLines.push(text.slice(strip));
      }
      const endLine = doc.line(endLineNo);
      blocks.push({
        kind: 'code',
        from: current.from,
        to: endLine.to,
        editPos: contentStart <= contentEnd ? doc.line(contentStart).from : current.to,
        info,
        label: info.split(/\s+/)[0] || '代码',
        code: codeLines.join('\n'),
        raw: doc.sliceString(current.from, endLine.to),
      });
      lineNo = endLineNo + 1;
      continue;
    }

    const table = scanTable(doc, lineNo);
    if (table) {
      blocks.push(table.block);
      lineNo = table.nextLine;
      continue;
    }
    lineNo++;
  }
  return blocks;
}

function activeBlockAt(blocks: BlockRange[], head: number): BlockRange | null {
  for (const block of blocks) {
    if (head >= block.from && head <= block.to)
      return block;
  }
  return null;
}

function scanHtmlAlignments(doc: Text, blocks: BlockRange[]): HtmlAlignmentRange[] {
  const skipRanges = blocks.filter((block) => block.kind === 'code' || block.kind === 'table');
  const ranges: HtmlAlignmentRange[] = [];
  const stack: { align: HtmlAlign | null; startLine: number }[] = [];
  let inComment = false;

  for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
    const line = doc.line(lineNo);
    if (skipRanges.some((range) => line.from >= range.from && line.from <= range.to))
      continue;
    const trimmed = line.text.trim();
    if (inComment) {
      if (trimmed.includes('-->'))
        inComment = false;
      continue;
    }
    if (trimmed.startsWith('<!--')) {
      if (!trimmed.includes('-->'))
        inComment = true;
      continue;
    }
    if (line.text.length - line.text.trimStart().length > 3)
      continue;
    const tag = parseHtmlTag(trimmed);
    if (!tag || tag.name !== 'div')
      continue;
    if (tag.closing) {
      const popped = stack.pop();
      if (popped?.align && popped.startLine + 1 <= lineNo - 1)
        ranges.push({ fromLine: popped.startLine + 1, toLine: lineNo - 1, align: popped.align });
      continue;
    }
    if (tag.selfClosing)
      continue;
    const parentAlign = stack.length > 0 ? stack[stack.length - 1].align : null;
    stack.push({ align: alignmentFromHtmlAttrs(tag.attrs) ?? parentAlign, startLine: lineNo });
  }
  return ranges;
}

function appendHighlightedCode(container: HTMLElement, code: string, language: Language | null): void {
  if (!code) {
    container.classList.add('cm-md-code-empty');
    container.textContent = '（空代码块）';
    return;
  }
  if (!language) {
    container.textContent = code;
    return;
  }
  try {
    const tree = language.parser.parse(code);
    let position = 0;
    highlightTree(tree, shiroHighlightStyle, (from, to, classes) => {
      if (from > position)
        container.appendChild(document.createTextNode(code.slice(position, from)));
      const span = document.createElement('span');
      if (classes)
        span.className = classes;
      span.textContent = code.slice(from, to);
      container.appendChild(span);
      position = to;
    });
    if (position < code.length)
      container.appendChild(document.createTextNode(code.slice(position)));
  } catch {
    container.textContent = code;
  }
}

const INLINE_SOURCE = '(`[^`\\n]+`|\\*\\*[^*\\n]+\\*\\*|__[^_\\n]+__|~~[^~\\n]+~~|!\\[[^\\]\\n]*\\]\\([^)\\n]+\\)|\\[[^\\]\\n]+\\]\\([^)\\n]+\\)|\\*[^*\\n]+\\*|_[^_\\n]+_)';

function appendInlineMarkdown(parent: HTMLElement, text: string): void {
  const pattern = new RegExp(INLINE_SOURCE, 'g');
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last)
      parent.appendChild(document.createTextNode(text.slice(last, match.index)));
    const token = match[0];
    if (token.startsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    } else if (token.startsWith('**') || token.startsWith('__')) {
      const strong = document.createElement('strong');
      appendInlineMarkdown(strong, token.slice(2, -2));
      parent.appendChild(strong);
    } else if (token.startsWith('~~')) {
      const strike = document.createElement('del');
      appendInlineMarkdown(strike, token.slice(2, -2));
      parent.appendChild(strike);
    } else if (token.startsWith('![')) {
      const link = document.createElement('span');
      link.className = 'md-table-link';
      const label = token.slice(2, token.indexOf(']'));
      link.textContent = label || '图片';
      parent.appendChild(link);
    } else if (token.startsWith('[')) {
      const linkStart = token.indexOf(']');
      const urlStart = token.indexOf('](') + 2;
      const url = token.slice(urlStart, -1);
      const link = document.createElement('span');
      link.className = 'md-table-link';
      link.dataset.href = url;
      link.title = url;
      appendInlineMarkdown(link, token.slice(1, linkStart));
      parent.appendChild(link);
    } else if (token.startsWith('*')) {
      const emphasis = document.createElement('em');
      appendInlineMarkdown(emphasis, token.slice(1, -1));
      parent.appendChild(emphasis);
    } else {
      const emphasis = document.createElement('em');
      appendInlineMarkdown(emphasis, token.slice(1, -1));
      parent.appendChild(emphasis);
    }
    last = match.index + token.length;
  }
  if (last < text.length)
    parent.appendChild(document.createTextNode(text.slice(last)));
}

function buildTableElement(parsed: ParsedTable): HTMLTableElement {
  const table = document.createElement('table');
  table.className = 'cm-md-table';
  const head = document.createElement('thead');
  const headerRow = document.createElement('tr');
  parsed.header.forEach((cellText, index) => {
    const cell = document.createElement('th');
    if (parsed.alignments[index])
      cell.style.textAlign = parsed.alignments[index] ?? '';
    appendInlineMarkdown(cell, cellText);
    headerRow.appendChild(cell);
  });
  head.appendChild(headerRow);
  table.appendChild(head);

  if (parsed.rows.length > 0) {
    const body = document.createElement('tbody');
    for (const row of parsed.rows) {
      const rowElement = document.createElement('tr');
      row.forEach((cellText, index) => {
        const cell = document.createElement('td');
        if (parsed.alignments[index])
          cell.style.textAlign = parsed.alignments[index] ?? '';
        appendInlineMarkdown(cell, cellText);
        rowElement.appendChild(cell);
      });
      body.appendChild(rowElement);
    }
    table.appendChild(body);
  }
  return table;
}

function editBlock(view: EditorView, block: BlockRange): void {
  const position = Math.max(0, Math.min(block.editPos, view.state.doc.length));
  view.dispatch({
    selection: { anchor: position },
    effects: EditorView.scrollIntoView(position, { y: 'nearest' }),
  });
  view.focus();
}

type BlockAction = (button: HTMLButtonElement) => void | Promise<void>;

function blockAction(label: string, title: string, action: BlockAction): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cm-md-block-action';
  button.textContent = label;
  button.title = title;
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    void action(button);
  });
  return button;
}

function createBlockBar(label: string, actions: HTMLElement): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'cm-md-block-bar';
  const language = document.createElement('span');
  language.className = 'cm-md-block-lang';
  language.textContent = label;
  bar.append(language, actions);
  return bar;
}

class CodeBlockWidget extends WidgetType {
  constructor(
    readonly block: BlockRange,
    readonly copyText: (text: string) => Promise<boolean>,
  ) {
    super();
  }

  eq(other: CodeBlockWidget): boolean {
    return this.block.from === other.block.from &&
      this.block.to === other.block.to &&
      this.block.info === other.block.info &&
      this.block.code === other.block.code;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'cm-md-block-widget';
    const card = document.createElement('div');
    card.className = 'cm-md-block-card cm-md-codeblock-card';

    const actions = document.createElement('span');
    actions.className = 'cm-md-block-actions';
    const copy = blockAction('复制', '复制代码（不包含 ``` 围栏）', async (button) => {
      if (button.disabled)
        return;
      button.disabled = true;
      button.textContent = '复制中…';
      const copied = await this.copyText(this.block.code);
      button.textContent = copied ? '已复制' : '复制失败';
      window.setTimeout(() => {
        if (button.isConnected) {
          button.disabled = false;
          button.textContent = '复制';
        }
      }, 1500);
    });
    const edit = blockAction('编辑', '在源码中编辑这个代码块', () => editBlock(view, this.block));
    actions.append(copy, edit);
    const bar = createBlockBar(this.block.label, actions);

    const pre = document.createElement('pre');
    pre.className = 'cm-md-codeblock-pre';
    const code = document.createElement('code');
    appendHighlightedCode(code, this.block.code, codeFenceLanguage(this.block.info));
    pre.appendChild(code);
    card.append(bar, pre);
    wrapper.appendChild(card);
    return wrapper;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class TableBlockWidget extends WidgetType {
  constructor(readonly block: BlockRange) {
    super();
  }

  eq(other: TableBlockWidget): boolean {
    return this.block.from === other.block.from &&
      this.block.to === other.block.to &&
      this.block.raw === other.block.raw;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'cm-md-block-widget';
    const card = document.createElement('div');
    card.className = 'cm-md-block-card cm-md-table-card';
    const actions = document.createElement('span');
    actions.className = 'cm-md-block-actions';
    actions.append(blockAction('编辑', '在源码中编辑这个表格', () => editBlock(view, this.block)));
    const bar = createBlockBar('表格', actions);
    const scroller = document.createElement('div');
    scroller.className = 'cm-md-table-scroll';
    const parsed = parseTable(this.block.raw);
    if (parsed) {
      scroller.appendChild(buildTableElement(parsed));
    } else {
      const fallback = document.createElement('pre');
      fallback.className = 'cm-md-codeblock-pre';
      fallback.textContent = this.block.raw;
      scroller.appendChild(fallback);
    }
    card.append(bar, scroller);
    wrapper.appendChild(card);
    return wrapper;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

function makeBlockDecorations(blocks: BlockRange[], activeFrom: number | null, options: MarkdownPreviewOptions): Pick<BlockFieldState, 'decorations' | 'replaced'> {
  const ranges: Range<Decoration>[] = [];
  const replaced: { from: number; to: number }[] = [];
  for (const block of blocks) {
    if (activeFrom === block.from)
      continue;
    const widget = block.kind === 'code'
      ? new CodeBlockWidget(block, options.copyText)
      : new TableBlockWidget(block);
    ranges.push(Decoration.replace({ block: true, widget }).range(block.from, block.to));
    replaced.push({ from: block.from, to: block.to });
  }
  return { decorations: Decoration.set(ranges, true), replaced };
}

function createBlockField(options: MarkdownPreviewOptions): StateField<BlockFieldState> {
  return StateField.define<BlockFieldState>({
    create(state) {
      const blocks = scanBlocks(state.doc);
      const htmlAlignments = scanHtmlAlignments(state.doc, blocks);
      const active = activeBlockAt(blocks, state.selection.main.head);
      return {
        blocks,
        htmlAlignments,
        activeFrom: active?.from ?? null,
        ...makeBlockDecorations(blocks, active?.from ?? null, options),
      };
    },
    update(value, transaction) {
      if (transaction.docChanged) {
        const blocks = scanBlocks(transaction.state.doc);
        const htmlAlignments = scanHtmlAlignments(transaction.state.doc, blocks);
        const active = activeBlockAt(blocks, transaction.state.selection.main.head);
        const activeFrom = active?.from ?? null;
        return { blocks, htmlAlignments, activeFrom, ...makeBlockDecorations(blocks, activeFrom, options) };
      }
      const active = activeBlockAt(value.blocks, transaction.state.selection.main.head);
      const activeFrom = active?.from ?? null;
      if (activeFrom === value.activeFrom)
        return value;
      return {
        blocks: value.blocks,
        htmlAlignments: value.htmlAlignments,
        activeFrom,
        ...makeBlockDecorations(value.blocks, activeFrom, options),
      };
    },
    provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
  });
}

/* --------------------------------------------------------------------------
 * Inline decorations (headings, emphasis, links, lists, inline widgets)
 * -------------------------------------------------------------------------- */

function buildDecorations(view: EditorView, options: MarkdownPreviewOptions, blockField: StateField<BlockFieldState>): DecorationSet {
  const doc = view.state.doc;
  const parts: Range<Decoration>[] = [];
  const blockState = view.state.field(blockField, false);
  const replacedRanges = blockState?.replaced ?? [];
  const activeLines = new Set<number>();
  for (const range of view.state.selection.ranges) {
    activeLines.add(doc.lineAt(range.from).number);
    activeLines.add(doc.lineAt(range.to).number);
  }
  if (blockState?.activeFrom != null) {
    const activeBlock = blockState.blocks.find((block) => block.from === blockState.activeFrom);
    if (activeBlock) {
      const firstLine = doc.lineAt(activeBlock.from).number;
      const lastLine = doc.lineAt(activeBlock.to).number;
      for (let number = firstLine; number <= lastLine; number++)
        activeLines.add(number);
    }
  }
  const isActive = (position: number) => activeLines.has(doc.lineAt(position).number);
  const viewportFirst = doc.lineAt(view.viewport.from).number;
  const viewportLast = doc.lineAt(view.viewport.to).number;
  const insideReplaced = (from: number, to: number) =>
    replacedRanges.some((range) => from >= range.from && to <= range.to);

  const hide = (from: number, to: number) => {
    if (to > from && !insideReplaced(from, to))
      parts.push(hidden.range(from, to));
  };
  const addMark = (from: number, to: number, className: string) => {
    if (to > from && !insideReplaced(from, to))
      parts.push(mark(className).range(from, to));
  };
  const addLine = (lineStart: number, className: string) => {
    if (replacedRanges.some((range) => lineStart >= range.from && lineStart <= range.to))
      return;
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

  const htmlAlignments = blockState?.htmlAlignments ?? [];
  if (htmlAlignments.length > 0) {
    for (let number = viewportFirst; number <= viewportLast; number++) {
      let selected: HtmlAlignmentRange | null = null;
      for (const range of htmlAlignments) {
        if (number >= range.fromLine && number <= range.toLine && (!selected || range.fromLine > selected.fromLine))
          selected = range;
      }
      if (selected && selected.align !== 'left') {
        addLine(doc.line(number).from, selected.align === 'center' ? 'cm-md-html-align-center' : 'cm-md-html-align-right');
      }
    }
  }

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

  const openHtmlTags: { name: string; to: number; style?: string }[] = [];
  const handleInlineHtmlTag = (node: SyntaxNode): void => {
    if (node.to > doc.lineAt(node.from).to)
      return;
    const raw = doc.sliceString(node.from, node.to).trim();
    const tag = parseHtmlTag(raw);
    if (!tag)
      return;
    const lineActive = isActive(node.from);
    if (tag.name === 'img') {
      if (!lineActive) {
        parts.push(Decoration.replace({
          widget: new HtmlFragmentWidget(raw, options.resolveImage),
        }).range(node.from, node.to));
      }
      return;
    }
    if (tag.closing) {
      for (let index = openHtmlTags.length - 1; index >= 0; index--) {
        if (openHtmlTags[index].name === tag.name) {
          const open = openHtmlTags[index];
          if (open.style && node.from > open.to)
            addMark(open.to, node.from, open.style);
          openHtmlTags.splice(index, 1);
          break;
        }
      }
    } else if (!tag.selfClosing && !HTML_VOID_TAGS.has(tag.name)) {
      openHtmlTags.push({ name: tag.name, to: node.to, style: HTML_INLINE_MARKS[tag.name] });
    }
    if (lineActive)
      return;
    if (tag.name === 'br') {
      parts.push(Decoration.replace({ widget: new HtmlSpaceWidget() }).range(node.from, node.to));
      return;
    }
    hide(node.from, node.to);
  };

  for (const visible of view.visibleRanges) {
    tree.iterate({
      from: visible.from,
      to: visible.to,
      enter: (reference) => {
        const node = reference.node;
        const name = reference.name;
        if (insideReplaced(node.from, node.to))
          return false;

        if (name === 'HTMLBlock') {
          const firstLine = doc.lineAt(node.from);
          const lastLine = doc.lineAt(Math.max(node.from, node.to - 1));
          if (firstLine.number !== lastLine.number)
            return false;
          const raw = doc.sliceString(node.from, node.to).trim();
          if (!raw)
            return false;
          const tag = parseHtmlTag(raw);
          if (tag?.name === 'div') {
            hide(node.from, node.to);
            return false;
          }
          if (/^<!--[\s\S]*-->$/.test(raw)) {
            hide(node.from, node.to);
            return false;
          }
          if (isActive(node.from))
            return false;
          parts.push(Decoration.replace({
            widget: new HtmlFragmentWidget(raw, options.resolveImage),
          }).range(node.from, node.to));
          return false;
        }
        if (name === 'HTMLTag') {
          handleInlineHtmlTag(node);
          return false;
        }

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
            const parent = node.parent;
            const inline = !(parent?.name === 'Paragraph' &&
              doc.sliceString(parent.from, node.from).trim() === '' &&
              doc.sliceString(node.to, parent.to).trim() === '');
            const resolved = options.resolveImage(source, alt);
            parts.push(Decoration.replace({
              widget: new ImageWidget(resolved ?? '', source, alt, inline),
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

export function markdownLivePreview(options: MarkdownPreviewOptions): Extension {
  const blockField = createBlockField(options);
  const inlinePlugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildDecorations(view, options, blockField);
      }

      update(update: ViewUpdate) {
        const treeChanged = syntaxTree(update.state) !== syntaxTree(update.startState);
        if (update.docChanged || update.viewportChanged || update.selectionSet || treeChanged)
          this.decorations = buildDecorations(update.view, options, blockField);
      }
    },
    {
      decorations: (plugin) => plugin.decorations,
    },
  );
  return [blockField, inlinePlugin];
}
