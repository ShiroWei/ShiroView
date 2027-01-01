import { EditorView, type ViewUpdate } from '@codemirror/view';
import ePub from 'epubjs';
import Hls from 'hls.js';
import type { Book, NavItem } from 'epubjs';
import { ShiroEditor } from './editor';
import { HostError, callHost, initHost, onHostEvent, postHost } from './host';
import { brandMark, fileIcon, languageColor, svgIcon } from './icons';
import { detectLanguage, languageLabel } from './languages';
import type {
  EncodingId,
  EolId,
  FileListEntry,
  FolderListing,
  HostEvent,
  ImageState,
  InitMessage,
  LanguageId,
  OpenedFile,
  Tab,
  VideoState,
} from './types';
import './styles.css';

type Theme = 'dark' | 'light';
type EditorFontId = 'system' | 'cascadia' | 'jetbrains' | 'consolas' | 'courier';
type ReadingFontId = 'system' | 'serif' | 'kai' | 'mono';
type ToastKind = 'info' | 'success' | 'error';
type FilePanelFilter = 'same' | 'all';

interface RecentEntry {
  path: string;
  name: string;
}

interface MenuItem {
  label?: string;
  shortcut?: string;
  action?: () => void | Promise<void>;
  separator?: boolean;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
}

interface PopupOptions {
  items: MenuItem[];
  anchor?: HTMLElement;
  x?: number;
  y?: number;
  placement?: 'below' | 'above';
  minWidth?: number;
  kind?: 'menu' | 'status' | 'context';
}

interface ModalButton {
  id: string;
  label: string;
  kind?: 'primary' | 'danger' | 'default';
}

interface ModalOptions {
  title: string;
  body: string | Node;
  buttons: ModalButton[];
  initialFocus?: string;
  wide?: boolean;
}

interface HeadingEntry {
  level: number;
  label: string;
  line: number;
  from: number;
}

interface Stats {
  words: number;
  chars: number;
  lines: number;
}

interface VideoThumbnail {
  time: number;
  dataUrl: string;
}

interface VideoPrepareResult {
  state: 'running' | 'ready';
  jobId?: string;
  token?: string;
  name?: string;
  size?: number;
}

interface VideoController {
  focus(): void;
  handleKeyDown(event: KeyboardEvent): boolean;
  cancelHold(): void;
  pause(): void;
  activate(): void;
  syncFullscreen(): void;
}

interface ImageController {
  handleKeyDown(event: KeyboardEvent): boolean;
}

const DEFAULT_FONT_SIZE = 14;
const RECENT_KEY = 'shiroview.recent';
const THEME_KEY = 'shiroview.theme';
const FONT_KEY = 'shiroview.fontSize';
const OUTLINE_KEY = 'shiroview.outline';
const FILE_PANEL_KEY = 'shiroview.filePanel.v2';
const FILE_PANEL_FILTER_KEY = 'shiroview.filePanelFilter';
const EDITOR_FONT_KEY = 'shiroview.editorFont';
const READING_FONT_KEY = 'shiroview.readingFont';
const INDENT_KEY = 'shiroview.indentSize';
const EDITOR_FONTS: Record<EditorFontId, { label: string; css: string }> = {
  system: { label: '系统默认', css: '' },
  cascadia: { label: 'Cascadia Code', css: '"Cascadia Code", "Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace' },
  jetbrains: { label: 'JetBrains Mono', css: '"JetBrains Mono", "Cascadia Code", Consolas, "Microsoft YaHei UI", monospace' },
  consolas: { label: 'Consolas', css: 'Consolas, "Cascadia Mono", "Microsoft YaHei UI", monospace' },
  courier: { label: 'Courier New', css: '"Courier New", Consolas, "Microsoft YaHei UI", monospace' },
};
const READING_FONTS: Record<ReadingFontId, { label: string; css: string }> = {
  system: { label: '系统默认', css: '' },
  serif: { label: '衬线（宋体）', css: 'Georgia, "Times New Roman", "Songti SC", SimSun, serif' },
  kai: { label: '楷体', css: 'KaiTi, STKaiti, "Kaiti SC", serif' },
  mono: { label: '等宽', css: 'Consolas, "Cascadia Mono", "Courier New", "Microsoft YaHei UI", monospace' },
};
const WEB_ORIGIN = 'https://shiroview.local';
const HTML_PREVIEW_ORIGIN = 'https://preview.shiroview.local';
const APP_VERSION = '0.6.0';
const HTML_PREVIEW_SHORTCUT = 'shiroview-html-preview-shortcut';
const HTML_PREVIEW_RENDER = 'shiroview-html-preview-render';
const EPUB_FONT_KEY = 'shiroview.epub.fontSize';
const EPUB_FONT_FAMILY_KEY = 'shiroview.epub.fontFamily';
const EPUB_THEME_KEY = 'shiroview.epub.theme';
const EPUB_PROGRESS_KEY = 'shiroview.epub.progress';
const EPUB_BOOKMARKS_KEY = 'shiroview.epub.bookmarks';
const EPUB_FONT_SIZES: readonly number[] = [80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200];
type EpubThemeId = 'paper' | 'white' | 'green' | 'dark';
type EpubFontFamilyId = 'default' | 'serif' | 'sans' | 'kai' | 'mono';
interface EpubProgress { cfi: string; chapter: string; percent: number; updatedAt: number; }
interface EpubBookmark { cfi: string; chapter: string; percent: number; createdAt: number; }
interface EpubLocationPart {
  cfi?: string;
  href?: string;
  index?: number;
  percentage?: number;
  displayed?: { page?: number; total?: number };
}
interface EpubLocation {
  start?: EpubLocationPart;
  end?: EpubLocationPart;
  atStart?: boolean;
  atEnd?: boolean;
}
const EPUB_THEMES: Record<EpubThemeId, { label: string; css: string }> = {
  paper: {
    label: '纸张',
    css: [
      'html, body { background: #f5efe2 !important; color: #332e24 !important; }',
      'h1, h2, h3, h4, h5, h6, p, li, blockquote, dd, dt, td, th, figcaption { color: #332e24 !important; }',
      'a { color: #1d4ed8 !important; }',
      'pre, code, kbd, samp { background: #e9e1d0 !important; color: #3b2f1b !important; }',
      ':root { color-scheme: light; }',
    ].join('\n'),
  },
  white: {
    label: '白色',
    css: [
      'html, body { background: #ffffff !important; color: #1f2933 !important; }',
      'h1, h2, h3, h4, h5, h6, p, li, blockquote, dd, dt, td, th, figcaption { color: #1f2933 !important; }',
      'a { color: #1d4ed8 !important; }',
      'pre, code, kbd, samp { background: #f1f5f9 !important; color: #334155 !important; }',
      ':root { color-scheme: light; }',
    ].join('\n'),
  },
  green: {
    label: '护眼',
    css: [
      'html, body { background: #e7f2e6 !important; color: #20372a !important; }',
      'h1, h2, h3, h4, h5, h6, p, li, blockquote, dd, dt, td, th, figcaption { color: #20372a !important; }',
      'a { color: #1d4ed8 !important; }',
      'pre, code, kbd, samp { background: #d9e9d7 !important; color: #1f3528 !important; }',
      ':root { color-scheme: light; }',
    ].join('\n'),
  },
  dark: {
    label: '夜间',
    css: [
      'html, body { background: #17191d !important; color: #d9e1ec !important; }',
      'h1, h2, h3, h4, h5, h6, p, li, blockquote, dd, dt, td, th, figcaption { color: #d9e1ec !important; }',
      'a { color: #7cc4ff !important; }',
      'pre, code, kbd, samp { background: #22262e !important; color: #e2e8f0 !important; }',
      ':root { color-scheme: dark; }',
    ].join('\n'),
  },
};
const EPUB_FONT_SELECTORS = 'html, body, h1, h2, h3, h4, h5, h6, p, li, blockquote, dd, dt, td, th, figcaption, a, span, div';
const EPUB_FONT_FAMILIES: Record<EpubFontFamilyId, { label: string; css: string }> = {
  default: { label: '默认字体', css: '' },
  serif: { label: '衬线（宋体）', css: 'Georgia, "Times New Roman", "Songti SC", SimSun, serif' },
  sans: { label: '无衬线（雅黑）', css: '"Segoe UI", "Microsoft YaHei", "PingFang SC", Arial, sans-serif' },
  kai: { label: '楷体', css: 'KaiTi, STKaiti, "Kaiti SC", serif' },
  mono: { label: '等宽', css: 'Consolas, "Cascadia Mono", "Courier New", monospace' },
};

function readLocalObject<T>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw)
      return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, T> : {};
  } catch {
    return {};
  }
}

function writeLocalObject(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage failures; reading remains usable without persistence.
  }
}

function readEpubFontSize(): number {
  try {
    const value = Number(localStorage.getItem(EPUB_FONT_KEY));
    if (EPUB_FONT_SIZES.includes(value))
      return value;
  } catch {
    // Fall through to the default.
  }
  return 100;
}

function readEpubTheme(): EpubThemeId {
  try {
    const value = localStorage.getItem(EPUB_THEME_KEY);
    if (value && value in EPUB_THEMES)
      return value as EpubThemeId;
  } catch {
    // Fall through to the default.
  }
  return 'paper';
}

function readEpubFontFamily(): EpubFontFamilyId {
  try {
    const value = localStorage.getItem(EPUB_FONT_FAMILY_KEY);
    if (value && value in EPUB_FONT_FAMILIES)
      return value as EpubFontFamilyId;
  } catch {
    // Fall through to the default.
  }
  return 'default';
}

function chevronIcon(direction: 'left' | 'right'): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(namespace, 'path');
  path.setAttribute('d', direction === 'left' ? 'M14.5 5 7.5 12l7 7' : 'M9.5 5l7 7-7 7');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}
const HTML_PREVIEW_BRIDGE = `<script>
(function () {
  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return;
    event.preventDefault();
    var id = href.slice(1);
    try { id = decodeURIComponent(id); } catch (error) {}
    var element = id ? (document.getElementById(id) || document.getElementsByName(id)[0]) : null;
    if (element && element.scrollIntoView) element.scrollIntoView();
    else if (!id && window.scrollTo) window.scrollTo(0, 0);
    try {
      if (window.history && window.history.replaceState)
        window.history.replaceState(null, '', href);
    } catch (error) {}
  }, true);
  document.addEventListener('keydown', function (event) {
    if (event.ctrlKey && event.shiftKey && (event.key === 'M' || event.key === 'm')) {
      event.preventDefault();
      window.parent.postMessage({ type: '${HTML_PREVIEW_SHORTCUT}' }, '*');
    }
  }, true);
})();
</script>`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className)
    node.className = className;
  if (text)
    node.textContent = text;
  return node;
}

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node)
    throw new Error(`Missing element #${id}`);
  return node as T;
}

function pathBaseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

function pathDirName(path: string): string {
  const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'));
  return index > 0 ? path.slice(0, index) : '';
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0)
    return '0 B';
  if (bytes < 1024)
    return `${bytes} B`;
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0)
    return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  if (hours > 0)
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function waitForMediaEvent(media: HTMLMediaElement, eventName: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let finished = false;
    const finish = (error?: Error): void => {
      if (finished)
        return;
      finished = true;
      window.clearTimeout(timer);
      media.removeEventListener(eventName, onEvent);
      media.removeEventListener('error', onError);
      if (error)
        reject(error);
      else
        resolve();
    };
    const onEvent = (): void => finish();
    const onError = (): void => finish(new Error('media error'));
    const timer = window.setTimeout(() => finish(new Error('media timeout')), timeoutMs);
    media.addEventListener(eventName, onEvent, { once: true });
    media.addEventListener('error', onError, { once: true });
  });
}

function metaKey(tab: Pick<Tab, 'encoding' | 'bom' | 'eol'>): string {
  return `${tab.encoding}|${tab.bom ? '1' : '0'}|${tab.eol}`;
}

function defaultWrap(language: LanguageId): boolean {
  return language === 'markdown' || language === 'text';
}

function encodingLabel(encoding: EncodingId, bom: boolean): string {
  switch (encoding) {
    case 'utf-8':
      return bom ? 'UTF-8 BOM' : 'UTF-8';
    case 'utf-16le':
      return 'UTF-16 LE';
    case 'utf-16be':
      return 'UTF-16 BE';
    case 'gb18030':
      return 'GB18030';
    case 'ansi':
      return 'ANSI';
  }
}

function countStats(text: string): Stats {
  const cjk = text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g)?.length ?? 0;
  const withoutCjk = text.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g, ' ');
  const latin = withoutCjk.match(/[A-Za-z0-9_]+/g)?.length ?? 0;
  return {
    words: cjk + latin,
    chars: Array.from(text).length,
    lines: text.length === 0 ? 1 : text.split('\n').length,
  };
}

function stripInlineMarkdown(source: string): string {
  return source
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~]/g, '')
    .trim();
}

function extractHeadings(text: string): HeadingEntry[] {
  const lines = text.split('\n');
  const headings: HeadingEntry[] = [];
  let offset = 0;
  let fenceChar = '';
  let fenceLength = 0;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const lineStart = offset;
    offset += line.length + 1;
    const trimmed = line.trimStart();
    const fence = /^(`{3,}|~{3,})/.exec(trimmed);
    if (fence) {
      if (!fenceChar) {
        fenceChar = fence[1][0];
        fenceLength = fence[1].length;
      } else if (trimmed.startsWith(fenceChar.repeat(fenceLength))) {
        fenceChar = '';
        fenceLength = 0;
      }
      continue;
    }
    if (fenceChar)
      continue;
    const match = /^(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/.exec(line);
    if (!match)
      continue;
    const label = stripInlineMarkdown(match[2]);
    if (!label)
      continue;
    headings.push({
      level: match[1].length,
      label,
      line: index + 1,
      from: lineStart,
    });
  }
  return headings;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error)
    return error.message;
  return String(error);
}

function shellHtml(): string {
  return `
    <div class="app-shell">
      <header class="titlebar" id="titlebar">
        <div class="brand" aria-label="ShiroView">
          ${brandMark(22)}
          <span class="brand-name">ShiroView</span>
        </div>
        <nav class="menubar" id="menubar" aria-label="主菜单">
          <button type="button" class="menu-button" data-menu="file">文件</button>
          <button type="button" class="menu-button" data-menu="edit">编辑</button>
          <button type="button" class="menu-button" data-menu="view">查看</button>
          <button type="button" class="menu-button" data-menu="help">帮助</button>
        </nav>
        <div class="titlebar-drag" id="titlebar-drag">
          <span class="titlebar-doc" id="titlebar-doc"></span>
        </div>
        <div class="titlebar-actions">
          <button type="button" class="icon-button title-action" id="theme-toggle" title="切换主题" aria-label="切换主题"></button>
          <div class="window-controls" aria-label="窗口控制">
            <button type="button" class="win-button" id="win-min" title="最小化" aria-label="最小化">${svgIcon('minimize', 13)}</button>
            <button type="button" class="win-button" id="win-max" title="最大化" aria-label="最大化"></button>
            <button type="button" class="win-button win-close" id="win-close" title="关闭" aria-label="关闭">${svgIcon('close', 13)}</button>
          </div>
        </div>
      </header>

      <div class="tabbar" id="tabbar" hidden>
        <button type="button" class="icon-button files-toggle" id="files-toggle" title="文件列表 (Ctrl+Shift+E)" aria-label="切换文件列表" aria-pressed="false">${svgIcon('folder', 15)}</button>
        <div class="tabs" id="tabs" role="tablist" aria-label="打开的文件"></div>
        <button type="button" class="icon-button new-tab" id="new-tab" title="新建 Markdown (Ctrl+N)" aria-label="新建标签页">${svgIcon('plus', 15)}</button>
        <div class="tabbar-spacer" id="tabbar-spacer"></div>
      </div>

      <div class="workspace">
        <aside class="file-panel" id="file-panel" aria-label="文件列表" hidden>
          <div class="file-panel-header">
            <span>文件</span>
            <button type="button" class="icon-button small" id="file-panel-close" title="隐藏文件列表 (Ctrl+Shift+E)" aria-label="隐藏文件列表">${svgIcon('close', 12)}</button>
          </div>
          <div class="file-panel-folder" id="file-panel-dir"></div>
          <div class="file-filter" role="group" aria-label="文件筛选">
            <button type="button" class="file-filter-button" id="file-filter-same" title="只显示与当前文件同类型的文件" aria-pressed="false">同类型</button>
            <button type="button" class="file-filter-button" id="file-filter-all" title="显示 ShiroView 能打开的全部文件" aria-pressed="true">全部</button>
          </div>
          <div class="file-list" id="file-list"></div>
        </aside>
        <aside class="outline-panel" id="outline-panel" aria-label="文档大纲" hidden>
          <div class="outline-header">
            <span>大纲</span>
            <button type="button" class="icon-button small" id="outline-close" title="隐藏大纲" aria-label="隐藏大纲">${svgIcon('close', 12)}</button>
          </div>
          <div class="outline-list" id="outline-list"></div>
        </aside>
        <main class="editor-area" id="editor-area">
          <section class="welcome" id="welcome">
            <div class="welcome-inner">
              <div class="welcome-glow"></div>
              <div class="welcome-logo">${brandMark(82, 'welcome-mark')}</div>
              <h1 class="welcome-title">ShiroView</h1>
              <p class="welcome-tagline">快速、轻盈的文件查看与编辑工具</p>
              <div class="welcome-actions">
                <button type="button" class="primary-button" id="welcome-open">
                  ${svgIcon('folder', 16)}
                  <span>打开文件</span>
                  <kbd>Ctrl O</kbd>
                </button>
                <button type="button" class="secondary-button" id="welcome-new">
                  ${svgIcon('plus', 15)}
                  <span>新建 Markdown</span>
                </button>
              </div>
              <div class="recent" id="recent-section" hidden>
                <div class="recent-heading">最近打开</div>
                <div class="recent-list" id="recent-list"></div>
              </div>
              <div class="welcome-tips">
                <span><kbd>Ctrl</kbd><kbd>O</kbd> 打开</span>
                <span><kbd>Ctrl</kbd><kbd>N</kbd> 新建</span>
                <span><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>M</kbd> 切换 Markdown 模式</span>
                <span><kbd>F1</kbd> 快捷键</span>
              </div>
            </div>
            <div class="welcome-footer">C++20 · Win32 · WebView2 · CodeMirror 6</div>
          </section>
          <section class="editors" id="editors" hidden></section>
        </main>
      </div>

      <footer class="statusbar" id="statusbar">
        <div class="status-left" id="status-left"></div>
        <div class="status-right" id="status-right"></div>
      </footer>

      <div class="toast-stack" id="toasts" aria-live="polite"></div>
      <div id="menu-root"></div>
      <div id="modal-root"></div>
    </div>
  `;
}

class ShiroViewApp {
  private theme: Theme = 'dark';
  private fontSize = DEFAULT_FONT_SIZE;
  private editorFont: EditorFontId = 'system';
  private readingFont: ReadingFontId = 'system';
  private indentSize: number | null = null;
  private outlineOpen = false;
  private filePanelOpen = false;
  private filePanelFilter: FilePanelFilter = 'all';
  private fileListEntries: FileListEntry[] = [];
  private fileListDirectory = '';
  private fileListRequest = 0;
  private fileListLoaded = false;
  private fileListLoading = false;
  private fileListError = '';
  private fileFolderChildren = new Map<string, FileListEntry[]>();
  private expandedFileFolders = new Set<string>();
  private fileFolderLoading = new Set<string>();
  private fileFolderErrors = new Map<string, string>();
  private fileFolderGeneration = 0;
  private tabs: Tab[] = [];
  private activeId: string | null = null;
  private recent: RecentEntry[] = [];
  private untitledCounter = 0;
  private maximized = false;
  private popup: { element: HTMLElement; anchor?: HTMLElement; kind: 'menu' | 'status' | 'context' } | null = null;
  private modalOpen = false;
  private closing = false;
  private statsTimers = new Map<string, number>();
  private outlineTimer: number | null = null;
  private htmlPreviewRenders = 0;
  private lastTitlebarClick = 0;
  private lastTitlebarPoint = { x: 0, y: 0 };
  private videoControllers = new Map<string, VideoController>();
  private imageControllers = new Map<string, ImageController>();
  private videoFullscreenTabId: string | null = null;

  private titlebar!: HTMLElement;
  private titlebarDrag!: HTMLElement;
  private titlebarDoc!: HTMLElement;
  private themeToggle!: HTMLButtonElement;
  private winMax!: HTMLButtonElement;
  private winClose!: HTMLButtonElement;
  private tabbar!: HTMLElement;
  private filesToggle!: HTMLButtonElement;
  private filePanel!: HTMLElement;
  private filePanelDir!: HTMLElement;
  private fileList!: HTMLElement;
  private fileFilterSame!: HTMLButtonElement;
  private fileFilterAll!: HTMLButtonElement;
  private tabsEl!: HTMLElement;
  private newTabButton!: HTMLButtonElement;
  private tabbarSpacer!: HTMLElement;
  private editorsEl!: HTMLElement;
  private welcomeEl!: HTMLElement;
  private recentSection!: HTMLElement;
  private recentList!: HTMLElement;
  private outlinePanel!: HTMLElement;
  private outlineList!: HTMLElement;
  private outlineClose!: HTMLButtonElement;
  private statusLeft!: HTMLElement;
  private statusRight!: HTMLElement;
  private toastsEl!: HTMLElement;
  private menuRoot!: HTMLElement;
  private modalRoot!: HTMLElement;

  constructor() {
    this.loadPreferences();
    const root = byId<HTMLElement>('app');
    root.innerHTML = shellHtml();
    this.cacheElements();
    this.bindShellEvents();
    this.bindGlobalEvents();
    this.applyTheme(this.theme, false);
    this.applyFontSize(false);
    this.applyEditorFont(this.editorFont, false);
    this.applyReadingFont(this.readingFont, false);
    this.renderWelcomeRecent();
    this.updateLayoutVisibility();
    this.syncFileFilterButtons();
    this.refreshStatus();
    this.updateWindowTitle();
    this.renderTitlebarDoc();
    this.updateMaxButton();

    initHost();
    onHostEvent((event) => {
      void this.handleHostEvent(event);
    });
    postHost('setTheme', { dark: this.theme === 'dark' });
    postHost('ready');
  }

  private cacheElements(): void {
    this.titlebar = byId('titlebar');
    this.titlebarDrag = byId('titlebar-drag');
    this.titlebarDoc = byId('titlebar-doc');
    this.themeToggle = byId<HTMLButtonElement>('theme-toggle');
    this.winMax = byId<HTMLButtonElement>('win-max');
    this.winClose = byId<HTMLButtonElement>('win-close');
    this.tabbar = byId('tabbar');
    this.filesToggle = byId('files-toggle');
    this.filePanel = byId('file-panel');
    this.filePanelDir = byId('file-panel-dir');
    this.fileList = byId('file-list');
    this.fileFilterSame = byId('file-filter-same');
    this.fileFilterAll = byId('file-filter-all');
    this.tabsEl = byId('tabs');
    this.newTabButton = byId<HTMLButtonElement>('new-tab');
    this.tabbarSpacer = byId('tabbar-spacer');
    this.editorsEl = byId('editors');
    this.welcomeEl = byId('welcome');
    this.recentSection = byId('recent-section');
    this.recentList = byId('recent-list');
    this.outlinePanel = byId('outline-panel');
    this.outlineList = byId('outline-list');
    this.outlineClose = byId<HTMLButtonElement>('outline-close');
    this.statusLeft = byId('status-left');
    this.statusRight = byId('status-right');
    this.toastsEl = byId('toasts');
    this.menuRoot = byId('menu-root');
    this.modalRoot = byId('modal-root');
  }

  private loadPreferences(): void {
    try {
      const storedTheme = localStorage.getItem(THEME_KEY);
      if (storedTheme === 'light' || storedTheme === 'dark')
        this.theme = storedTheme;
      const storedFont = Number(localStorage.getItem(FONT_KEY));
      if (Number.isFinite(storedFont) && storedFont >= 11 && storedFont <= 24)
        this.fontSize = Math.round(storedFont);
      const storedEditorFont = localStorage.getItem(EDITOR_FONT_KEY);
      if (storedEditorFont && storedEditorFont in EDITOR_FONTS)
        this.editorFont = storedEditorFont as EditorFontId;
      const storedReadingFont = localStorage.getItem(READING_FONT_KEY);
      if (storedReadingFont && storedReadingFont in READING_FONTS)
        this.readingFont = storedReadingFont as ReadingFontId;
      const storedIndent = localStorage.getItem(INDENT_KEY);
      if (storedIndent && storedIndent !== 'auto') {
        const indent = Number(storedIndent);
        if (Number.isInteger(indent) && indent >= 1 && indent <= 8)
          this.indentSize = indent;
      }
      this.outlineOpen = localStorage.getItem(OUTLINE_KEY) === '1';
      this.filePanelOpen = localStorage.getItem(FILE_PANEL_KEY) === '1';
      this.filePanelFilter = localStorage.getItem(FILE_PANEL_FILTER_KEY) === 'same' ? 'same' : 'all';
      const storedRecent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') as unknown;
      if (Array.isArray(storedRecent)) {
        this.recent = storedRecent
          .filter((item): item is RecentEntry =>
            typeof item === 'object' && item !== null &&
            typeof (item as RecentEntry).path === 'string' &&
            typeof (item as RecentEntry).name === 'string')
          .slice(0, 6);
      }
    } catch {
      // local preferences are optional
    }
    document.documentElement.dataset.theme = this.theme;
  }

  private saveRecent(): void {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(this.recent));
    } catch {
      // ignore storage limits
    }
  }

  private addRecent(path: string, name: string): void {
    const lower = path.toLowerCase();
    this.recent = this.recent.filter((entry) => entry.path.toLowerCase() !== lower);
    this.recent.unshift({ path, name });
    this.recent = this.recent.slice(0, 6);
    this.saveRecent();
    this.renderWelcomeRecent();
  }

  private removeRecent(path: string): void {
    const lower = path.toLowerCase();
    const next = this.recent.filter((entry) => entry.path.toLowerCase() !== lower);
    if (next.length !== this.recent.length) {
      this.recent = next;
      this.saveRecent();
      this.renderWelcomeRecent();
    }
  }

  private applyTheme(theme: Theme, notify = true): void {
    this.theme = theme;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
    this.themeToggle.innerHTML = svgIcon(theme === 'dark' ? 'sun' : 'moon', 16);
    const label = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题';
    this.themeToggle.title = label;
    this.themeToggle.setAttribute('aria-label', label);
    if (notify)
      postHost('setTheme', { dark: theme === 'dark' });
  }

  private toggleTheme(): void {
    this.applyTheme(this.theme === 'dark' ? 'light' : 'dark');
  }

  private applyFontSize(announce = true): void {
    document.documentElement.style.setProperty('--editor-font-size', `${this.fontSize}px`);
    document.documentElement.style.setProperty('--md-font-size', `${this.fontSize + 2}px`);
    try {
      localStorage.setItem(FONT_KEY, String(this.fontSize));
    } catch {
      // ignore
    }
    for (const tab of this.tabs)
      tab.editor?.measure();
    if (announce)
      this.toast(`字号 ${this.fontSize} px`, 'info', 1200);
  }

  private setFontSize(value: number, announce = true): void {
    const next = Math.max(11, Math.min(24, Math.round(value)));
    if (next === this.fontSize)
      return;
    this.fontSize = next;
    this.applyFontSize(announce);
  }

  private adjustFontSize(delta: number): void {
    this.setFontSize(this.fontSize + delta);
  }

  private applyEditorFont(font: EditorFontId, persist = true): void {
    this.editorFont = font;
    const css = EDITOR_FONTS[font].css;
    if (css)
      document.documentElement.style.setProperty('--font-mono', css);
    else
      document.documentElement.style.removeProperty('--font-mono');
    if (persist) {
      try {
        localStorage.setItem(EDITOR_FONT_KEY, font);
      } catch {
        // Persistence is optional.
      }
    }
    for (const tab of this.tabs)
      tab.editor?.measure();
  }

  private applyReadingFont(font: ReadingFontId, persist = true): void {
    this.readingFont = font;
    const css = READING_FONTS[font].css;
    if (css)
      document.documentElement.style.setProperty('--font-reading', css);
    else
      document.documentElement.style.removeProperty('--font-reading');
    if (persist) {
      try {
        localStorage.setItem(READING_FONT_KEY, font);
      } catch {
        // Persistence is optional.
      }
    }
    for (const tab of this.tabs)
      tab.editor?.measure();
  }

  private setIndentSize(size: number | null, persist = true): void {
    const normalized = size == null ? null : Math.max(1, Math.min(8, Math.round(size)));
    this.indentSize = normalized;
    if (persist) {
      try {
        localStorage.setItem(INDENT_KEY, normalized == null ? 'auto' : String(normalized));
      } catch {
        // Persistence is optional.
      }
    }
    for (const tab of this.tabs)
      tab.editor?.setIndent(normalized);
  }

  private resetPreferences(): void {
    this.applyTheme('dark');
    this.setFontSize(DEFAULT_FONT_SIZE, false);
    this.applyEditorFont('system');
    this.applyReadingFont('system');
    this.setIndentSize(null);
  }

  private bindShellEvents(): void {
    this.themeToggle.addEventListener('click', () => this.toggleTheme());
    byId('win-min').addEventListener('click', () => postHost('minimize'));
    this.winMax.addEventListener('click', () => postHost('toggleMaximize'));
    this.winClose.addEventListener('click', () => {
      void this.requestAppClose();
    });

    byId('menubar').addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element))
        return;
      const button = target.closest<HTMLElement>('.menu-button');
      if (!button)
        return;
      const name = button.dataset.menu;
      if (!name)
        return;
      if (this.popup && this.popup.kind === 'menu' && this.popup.anchor === button) {
        this.closePopup(false);
        return;
      }
      this.openPopup({ items: this.buildMainMenu(name), anchor: button, placement: 'below', minWidth: 226, kind: 'menu' });
    });

    this.tabsEl.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element))
        return;
      const tabElement = target.closest<HTMLElement>('.tab');
      if (!tabElement || !tabElement.dataset.tabId)
        return;
      if (target.closest('.tab-close')) {
        event.stopPropagation();
        void this.closeTab(tabElement.dataset.tabId);
        return;
      }
      this.switchTab(tabElement.dataset.tabId);
    });

    this.tabsEl.addEventListener('auxclick', (event) => {
      if (event.button !== 1)
        return;
      const target = event.target;
      if (!(target instanceof Element))
        return;
      const tabElement = target.closest<HTMLElement>('.tab');
      if (tabElement?.dataset.tabId) {
        event.preventDefault();
        void this.closeTab(tabElement.dataset.tabId);
      }
    });

    this.tabsEl.addEventListener('keydown', (event) => {
      const target = event.target;
      if (!(target instanceof Element))
        return;
      const tabElement = target.closest<HTMLElement>('.tab');
      if (!tabElement?.dataset.tabId)
        return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.switchTab(tabElement.dataset.tabId);
      } else if (event.key === 'Delete') {
        event.preventDefault();
        void this.closeTab(tabElement.dataset.tabId);
      }
    });

    this.newTabButton.addEventListener('click', () => this.newUntitled('markdown'));
    this.filesToggle.addEventListener('click', () => this.toggleFilePanel());
    byId('file-panel-close').addEventListener('click', () => this.toggleFilePanel());
    this.fileFilterSame.addEventListener('click', () => this.setFileFilter('same'));
    this.fileFilterAll.addEventListener('click', () => this.setFileFilter('all'));
    byId('welcome-open').addEventListener('click', () => {
      void this.openDialog();
    });
    byId('welcome-new').addEventListener('click', () => this.newUntitled('markdown'));
    this.outlineClose.addEventListener('click', () => this.toggleOutline());

    this.titlebarDrag.addEventListener('mousedown', (event) => {
      if (event.button !== 0)
        return;
      event.preventDefault();
      if (this.isDoubleTitleClick(event.clientX, event.clientY)) {
        this.toggleMaximize();
        return;
      }
      postHost('startDrag');
    });
    this.tabbarSpacer.addEventListener('mousedown', (event) => {
      if (event.button !== 0)
        return;
      event.preventDefault();
      if (this.isDoubleTitleClick(event.clientX, event.clientY)) {
        this.toggleMaximize();
        return;
      }
      postHost('startDrag');
    });
  }

  private isDoubleTitleClick(x: number, y: number): boolean {
    const now = performance.now();
    const isDouble = now - this.lastTitlebarClick < 380 &&
      Math.abs(x - this.lastTitlebarPoint.x) < 5 &&
      Math.abs(y - this.lastTitlebarPoint.y) < 5;
    this.lastTitlebarClick = isDouble ? 0 : now;
    this.lastTitlebarPoint = { x, y };
    return isDouble;
  }

  private toggleMaximize(): void {
    postHost('toggleMaximize');
  }

  private updateMaxButton(): void {
    this.winMax.innerHTML = svgIcon(this.maximized ? 'restore' : 'maximize', 13);
    const label = this.maximized ? '还原' : '最大化';
    this.winMax.title = label;
    this.winMax.setAttribute('aria-label', label);
  }

  private bindGlobalEvents(): void {
    window.addEventListener('keydown', (event) => {
      if (this.modalOpen)
        return;
      this.handleGlobalKeydown(event);
    }, true);

    document.addEventListener('pointerdown', (event) => {
      if (!this.popup)
        return;
      const target = event.target;
      if (!(target instanceof Node))
        return;
      if (this.popup.element.contains(target))
        return;
      if (this.popup.anchor && this.popup.anchor.contains(target))
        return;
      if (target instanceof Element && (target.closest('.menu-button') || target.closest('.status-button')))
        return;
      this.closePopup(false);
    }, true);

    window.addEventListener('message', (event) => {
      const data = event.data as { type?: unknown } | null;
      if (!data || data.type !== HTML_PREVIEW_SHORTCUT)
        return;
      const tab = this.activeTab();
      if (!tab || tab.language !== 'html' || !tab.htmlPreview)
        return;
      const frame = tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame');
      if (frame?.contentWindow === event.source)
        this.setHtmlPreviewMode(tab, false);
    });

    window.addEventListener('resize', () => {
      this.closePopup(false);
    });

    window.addEventListener('mousemove', (event) => {
      const edge = this.detectResizeEdge(event.clientX, event.clientY);
      if (edge)
        document.documentElement.dataset.resize = edge;
      else
        this.clearResizeHint();
    });

    window.addEventListener('mousedown', (event) => {
      if (event.button !== 0 || this.maximized)
        return;
      const edge = this.detectResizeEdge(event.clientX, event.clientY);
      if (!edge)
        return;
      event.preventDefault();
      event.stopPropagation();
      this.clearResizeHint();
      postHost('startResize', { edge });
    }, true);

    document.documentElement.addEventListener('mouseleave', () => this.clearResizeHint());
  }

  private clearResizeHint(): void {
    delete document.documentElement.dataset.resize;
  }

  private detectResizeEdge(clientX: number, clientY: number): string | null {
    if (this.maximized)
      return null;
    const threshold = 5;
    const left = clientX <= threshold;
    const right = clientX >= window.innerWidth - threshold;
    const top = clientY <= threshold;
    const bottom = clientY >= window.innerHeight - threshold;
    if (left && top)
      return 'top-left';
    if (right && top)
      return 'top-right';
    if (left && bottom)
      return 'bottom-left';
    if (right && bottom)
      return 'bottom-right';
    if (left)
      return 'left';
    if (right)
      return 'right';
    if (top)
      return 'top';
    if (bottom)
      return 'bottom';
    return null;
  }

  private handleGlobalKeydown(event: KeyboardEvent): void {
    const ctrl = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const activeTab = this.activeTab();
    const video = activeTab?.kind === 'video'
      ? this.videoControllers.get(this.activeId ?? '')
      : undefined;
    if (video && !this.popup && !this.isEditingFocus(event.target) && video.handleKeyDown(event))
      return;
    const image = activeTab?.kind === 'image'
      ? this.imageControllers.get(this.activeId ?? '')
      : undefined;
    if (image && !this.popup && !this.isEditingFocus(event.target) && image.handleKeyDown(event))
      return;

    if (event.key === 'F1') {
      event.preventDefault();
      this.closePopup(false);
      void this.showShortcuts();
      return;
    }

    if (event.altKey && !ctrl && key === 'z') {
      event.preventDefault();
      this.closePopup(false);
      this.toggleWrap();
      return;
    }

    if (event.key === 'Escape') {
      if (this.popup) {
        event.preventDefault();
        this.closePopup(true);
      }
      return;
    }

    if (!ctrl)
      return;

    if (event.altKey && key === 'n') {
      event.preventDefault();
      this.closePopup(false);
      this.newUntitled('text');
      return;
    }
    if (key === 'n' && !event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.newUntitled('markdown');
      return;
    }
    if (key === 'o' && !event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      void this.openDialog();
      return;
    }
    if (key === 's') {
      event.preventDefault();
      this.closePopup(false);
      void this.saveActive(event.shiftKey);
      return;
    }
    if (key === 'w' && !event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      void this.closeActiveTab();
      return;
    }
    if (key === 'f' && !event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.activeTab()?.editor?.openSearch(false);
      return;
    }
    if (key === 'h' && !event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.activeTab()?.editor?.openSearch(true);
      return;
    }
    if (key === 'm' && event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.togglePreviewMode();
      return;
    }
    if (key === 'o' && event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.toggleOutline();
      return;
    }
    if (key === 'e' && event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.toggleFilePanel();
      return;
    }
    if (key === 't' && event.shiftKey) {
      event.preventDefault();
      this.closePopup(false);
      this.toggleTheme();
      return;
    }
    if (key === '=' || key === '+') {
      event.preventDefault();
      this.closePopup(false);
      this.adjustFontSize(1);
      return;
    }
    if (key === '-' || key === '_') {
      event.preventDefault();
      this.closePopup(false);
      this.adjustFontSize(-1);
      return;
    }
    if (key === '0') {
      event.preventDefault();
      this.closePopup(false);
      this.setFontSize(DEFAULT_FONT_SIZE);
      return;
    }
    if (key === ',' && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      this.closePopup(false);
      void this.showPreferences();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      this.closePopup(false);
      this.cycleTab(event.shiftKey ? -1 : 1);
    }
  }

  private isEditingFocus(target: EventTarget | null): boolean {
    const element = target instanceof Element ? target : document.activeElement;
    if (!(element instanceof Element))
      return false;
    if (element.closest('.cm-editor, input, textarea, select'))
      return true;
    const editable = element.closest('[contenteditable]');
    return editable instanceof HTMLElement && editable.isContentEditable;
  }

  private cycleTab(delta: number): void {
    if (this.tabs.length < 2)
      return;
    const index = this.tabs.findIndex((tab) => tab.id === this.activeId);
    if (index < 0)
      return;
    const next = (index + delta + this.tabs.length) % this.tabs.length;
    this.switchTab(this.tabs[next].id);
  }

  private activeTab(): Tab | undefined {
    return this.tabs.find((tab) => tab.id === this.activeId);
  }

  private focusActiveEditor(): void {
    const tab = this.activeTab();
    if (!tab || this.modalOpen)
      return;
    if (tab.kind === 'video') {
      this.videoControllers.get(tab.id)?.focus();
      return;
    }
    if (tab.language === 'html' && tab.htmlPreview) {
      tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame')?.focus();
      return;
    }
    tab.editor?.focus();
  }

  private async setVideoFullscreen(tab: Tab, fullscreen: boolean): Promise<void> {
    try {
      const result = await callHost<{ fullscreen: boolean }>('setFullscreen', { fullscreen });
      if (fullscreen && !result.fullscreen) {
        this.toast('无法切换到全屏。', 'error', 2200);
        return;
      }
      let active = result.fullscreen;
      if (active && (this.activeId !== tab.id || !this.tabs.includes(tab))) {
        await callHost<{ fullscreen: boolean }>('setFullscreen', { fullscreen: false }).catch(() => {});
        active = false;
      }
      if (active)
        this.videoFullscreenTabId = tab.id;
      else if (this.videoFullscreenTabId === tab.id)
        this.videoFullscreenTabId = null;
      document.documentElement.dataset.videoFullscreen = this.videoFullscreenTabId ? '1' : '';
      for (const controller of this.videoControllers.values())
        controller.syncFullscreen();
      if (this.videoFullscreenTabId === tab.id)
        this.videoControllers.get(tab.id)?.focus();
    } catch (error) {
      this.toast(errorMessage(error) || (fullscreen ? '无法切换到全屏。' : '无法退出全屏。'), 'error', 2500);
    }
  }

  private toggleVideoFullscreen(tab: Tab): void {
    void this.setVideoFullscreen(tab, this.videoFullscreenTabId !== tab.id);
  }

  private focusActiveEditorIfIdle(): void {
    if (this.modalOpen)
      return;
    const active = document.activeElement;
    if (!active || active === document.body || active === document.documentElement || active.classList.contains('menu-item'))
      this.focusActiveEditor();
  }

  private updateLayoutVisibility(): void {
    const hasTabs = this.tabs.length > 0;
    this.tabbar.hidden = !hasTabs;
    this.editorsEl.hidden = !hasTabs;
    this.welcomeEl.hidden = hasTabs;
    this.updateFilePanelVisibility();
    if (hasTabs)
      this.renderTabs();
  }

  private toggleFilePanel(): void {
    this.filePanelOpen = !this.filePanelOpen;
    try {
      localStorage.setItem(FILE_PANEL_KEY, this.filePanelOpen ? '1' : '0');
    } catch {
      // ignore
    }
    this.updateFilePanelVisibility();
    if (this.filePanelOpen) {
      void this.refreshFileList(true);
    } else {
      this.fileListRequest++;
      this.fileListLoading = false;
    }
  }

  private setFileFilter(filter: FilePanelFilter): void {
    if (this.filePanelFilter === filter)
      return;
    this.filePanelFilter = filter;
    try {
      localStorage.setItem(FILE_PANEL_FILTER_KEY, filter);
    } catch {
      // ignore
    }
    this.syncFileFilterButtons();
    this.renderFileList();
  }

  private syncFileFilterButtons(): void {
    this.fileFilterSame.classList.toggle('is-active', this.filePanelFilter === 'same');
    this.fileFilterAll.classList.toggle('is-active', this.filePanelFilter === 'all');
    this.fileFilterSame.setAttribute('aria-pressed', this.filePanelFilter === 'same' ? 'true' : 'false');
    this.fileFilterAll.setAttribute('aria-pressed', this.filePanelFilter === 'all' ? 'true' : 'false');
  }

  private updateFilePanelVisibility(): void {
    this.filePanel.hidden = !(this.filePanelOpen && this.tabs.length > 0);
    this.filesToggle.classList.toggle('is-active', this.filePanelOpen);
    this.filesToggle.setAttribute('aria-pressed', this.filePanelOpen ? 'true' : 'false');
  }

  private fileCategoryForTab(tab: Tab): string {
    if (tab.kind === 'image' || tab.kind === 'video' || tab.kind === 'pdf' || tab.kind === 'epub')
      return tab.kind;
    return tab.language;
  }

  private fileCategoryForEntry(entry: FileListEntry): string {
    if (entry.kind === 'folder')
      return 'folder';
    if (entry.kind === 'other')
      return 'other';
    if (entry.kind === 'image' || entry.kind === 'video' || entry.kind === 'pdf' || entry.kind === 'epub')
      return entry.kind;
    return detectLanguage(entry.name);
  }

  private async refreshFileList(force = false): Promise<void> {
    const tab = this.activeTab();
    if (!this.filePanelOpen)
      return;
    if (!tab?.path) {
      this.fileListEntries = [];
      this.fileListDirectory = '';
      this.fileListLoaded = false;
      this.fileListLoading = false;
      this.fileListError = '';
      this.resetFileFolders();
      this.renderFileList();
      return;
    }
    const directory = pathDirName(tab.path);
    if (!force && this.fileListLoaded && this.fileListDirectory.toLowerCase() === directory.toLowerCase()) {
      this.renderFileList();
      return;
    }
    const request = ++this.fileListRequest;
    if (force || this.fileListDirectory.toLowerCase() !== directory.toLowerCase()) {
      this.resetFileFolders();
    }
    if (this.fileListDirectory.toLowerCase() !== directory.toLowerCase()) {
      this.fileListEntries = [];
      this.fileListError = '';
    }
    this.fileListDirectory = directory;
    this.fileListLoaded = false;
    this.fileListLoading = true;
    this.fileListError = '';
    this.renderFileList();
    try {
      const listing = await callHost<FolderListing>('listFolder', { path: tab.path });
      if (request !== this.fileListRequest || this.activeId !== tab.id)
        return;
      this.fileListDirectory = listing.directory || directory;
      this.fileListEntries = listing.entries ?? [];
      this.fileListLoaded = true;
      this.fileListLoading = false;
      this.renderFileList();
    } catch (error) {
      if (request !== this.fileListRequest)
        return;
      this.fileListEntries = [];
      this.fileListLoaded = false;
      this.fileListLoading = false;
      this.fileListError = errorMessage(error) || '无法读取文件列表。';
      this.renderFileList();
    }
  }

  private renderFileList(): void {
    this.syncFileFilterButtons();
    const tab = this.activeTab();
    const directory = this.fileListDirectory || (tab?.path ? pathDirName(tab.path) : '');
    this.filePanelDir.textContent = directory ? pathBaseName(directory) : '';
    this.filePanelDir.title = directory;
    this.fileList.replaceChildren();
    if (!tab?.path) {
      this.fileList.append(el('div', 'file-list-empty', '当前标签还没有保存为文件。'));
      return;
    }
    if (this.fileListError) {
      this.fileList.append(el('div', 'file-list-error', this.fileListError));
      return;
    }
    if (this.fileListLoading && this.fileListEntries.length === 0) {
      this.fileList.append(el('div', 'file-list-empty', '正在读取文件列表…'));
      return;
    }
    const category = this.fileCategoryForTab(tab);
    const entries = this.filePanelFilter === 'same'
      ? this.fileListEntries.filter((entry) => entry.kind !== 'folder' && this.fileCategoryForEntry(entry) === category)
      : this.fileListEntries;
    if (entries.length === 0) {
      this.fileList.append(el('div', 'file-list-empty', this.filePanelFilter === 'same'
        ? '这个文件夹里没有同类型的可预览文件。'
        : '这个文件夹里没有文件。'));
      return;
    }
    const currentPath = tab.path.toLowerCase();
    const fragment = document.createDocumentFragment();
    this.appendFileListEntries(fragment, entries, 0, currentPath);
    this.fileList.append(fragment);
    if (this.filePanelOpen)
      this.fileList.querySelector<HTMLElement>('.file-list-item.is-active')?.scrollIntoView({ block: 'nearest' });
  }

  private resetFileFolders(): void {
    this.fileFolderGeneration++;
    this.fileFolderChildren.clear();
    this.expandedFileFolders.clear();
    this.fileFolderLoading.clear();
    this.fileFolderErrors.clear();
  }

  private toggleFileFolder(entry: FileListEntry): void {
    const key = entry.path.toLowerCase();
    if (this.expandedFileFolders.has(key)) {
      this.expandedFileFolders.delete(key);
      this.renderFileList();
      return;
    }
    this.expandedFileFolders.add(key);
    if (this.fileFolderChildren.has(key) || this.fileFolderLoading.has(key)) {
      this.renderFileList();
      return;
    }
    const generation = this.fileFolderGeneration;
    this.fileFolderLoading.add(key);
    this.fileFolderErrors.delete(key);
    this.renderFileList();
    void callHost<FolderListing>('listFolder', { path: entry.path }).then((listing) => {
      if (generation !== this.fileFolderGeneration)
        return;
      this.fileFolderLoading.delete(key);
      this.fileFolderChildren.set(key, listing.entries ?? []);
      this.renderFileList();
    }).catch((error) => {
      if (generation !== this.fileFolderGeneration)
        return;
      this.fileFolderLoading.delete(key);
      this.fileFolderErrors.set(key, errorMessage(error) || '无法读取文件夹。');
      this.renderFileList();
    });
  }

  private appendFileListEntries(parent: DocumentFragment | HTMLElement, entries: FileListEntry[], depth: number,
    currentPath: string): void {
    for (const entry of entries) {
      if (entry.kind === 'folder') {
        const key = entry.path.toLowerCase();
        const expanded = this.expandedFileFolders.has(key);
        const button = el('button', 'file-list-item file-list-folder');
        button.type = 'button';
        button.title = entry.path;
        button.style.paddingLeft = `${8 + depth * 14}px`;
        const chevron = el('span', 'file-list-chevron');
        chevron.innerHTML = svgIcon('chevronRight', 12);
        chevron.classList.toggle('is-expanded', expanded);
        const icon = el('span', 'file-list-icon');
        icon.innerHTML = svgIcon('folder', 16);
        button.append(chevron, icon, el('span', 'file-list-name', entry.name));
        button.addEventListener('click', () => this.toggleFileFolder(entry));
        parent.append(button);
        if (!expanded)
          continue;
        if (this.fileFolderLoading.has(key)) {
          const note = el('div', 'file-list-empty file-list-child-note', '正在读取文件夹…');
          note.style.paddingLeft = `${22 + depth * 14}px`;
          parent.append(note);
          continue;
        }
        const error = this.fileFolderErrors.get(key);
        if (error) {
          const note = el('div', 'file-list-error file-list-child-note', error);
          note.style.paddingLeft = `${22 + depth * 14}px`;
          parent.append(note);
          continue;
        }
        const children = this.fileFolderChildren.get(key);
        if (!children)
          continue;
        if (children.length === 0) {
          const note = el('div', 'file-list-empty file-list-child-note', '空文件夹');
          note.style.paddingLeft = `${22 + depth * 14}px`;
          parent.append(note);
          continue;
        }
        this.appendFileListEntries(parent, children, depth + 1, currentPath);
        continue;
      }
      const button = el('button', 'file-list-item');
      button.type = 'button';
      button.title = entry.path;
      button.style.paddingLeft = `${8 + depth * 14}px`;
      const isActive = entry.path.toLowerCase() === currentPath;
      button.classList.toggle('is-active', isActive);
      if (isActive)
        button.setAttribute('aria-current', 'true');
      if (this.filePanelFilter === 'all') {
        const spacer = el('span', 'file-list-chevron file-list-chevron-spacer');
        button.append(spacer);
      }
      const icon = el('span', 'file-list-icon');
      icon.innerHTML = fileIcon(entry.kind === 'other' ? 'text' : detectLanguage(entry.name), 16);
      button.append(icon, el('span', 'file-list-name', entry.name));
      button.addEventListener('click', () => {
        const current = this.activeTab();
        const replaceCurrent = current && (
          (current.kind === 'image' && entry.kind === 'image') ||
          (current.kind === 'video' && entry.kind === 'video')
        ) ? current : undefined;
        void this.openPath(entry.path, true, replaceCurrent);
      });
      parent.append(button);
    }
  }

  private renderWelcomeRecent(): void {
    this.recentSection.hidden = this.recent.length === 0;
    this.recentList.replaceChildren();
    for (const entry of this.recent) {
      const language = detectLanguage(entry.name);
      const button = el('button', 'recent-item');
      button.type = 'button';
      button.title = entry.path;
      const icon = el('span', 'recent-icon');
      icon.innerHTML = fileIcon(language, 18);
      const text = el('span', 'recent-text');
      text.append(el('span', 'recent-name', entry.name));
      text.append(el('span', 'recent-dir', pathDirName(entry.path)));
      button.append(icon, text);
      button.addEventListener('click', () => {
        void this.openPath(entry.path);
      });
      this.recentList.append(button);
    }
  }

  private renderTabs(): void {
    this.tabsEl.replaceChildren();
    for (const tab of this.tabs) {
      const tabElement = el('div', `tab${tab.id === this.activeId ? ' is-active' : ''}${tab.dirty ? ' is-dirty' : ''}`);
      tabElement.dataset.tabId = tab.id;
      tabElement.setAttribute('role', 'tab');
      tabElement.setAttribute('aria-selected', tab.id === this.activeId ? 'true' : 'false');
      tabElement.tabIndex = 0;
      tabElement.title = tab.path ?? tab.name;

      const iconWrap = el('span', 'tab-icon-wrap');
      const icon = el('span', 'tab-icon');
      icon.innerHTML = fileIcon(tab.language, 18);
      const dirty = el('span', 'tab-dirty');
      dirty.title = '有未保存的更改';
      iconWrap.append(icon, dirty);

      const name = el('span', 'tab-name', tab.name);
      const close = el('button', 'tab-close');
      close.type = 'button';
      close.tabIndex = -1;
      close.title = '关闭标签页 (Ctrl+W)';
      close.setAttribute('aria-label', `关闭 ${tab.name}`);
      close.innerHTML = svgIcon('close', 11);
      tabElement.append(iconWrap, name, close);
      this.tabsEl.append(tabElement);
    }
    const active = this.tabsEl.querySelector<HTMLElement>('.tab.is-active');
    if (active)
      active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private updateTabVisual(tab: Tab): void {
    const tabElement = this.tabsEl.querySelector<HTMLElement>(`.tab[data-tab-id="${CSS.escape(tab.id)}"]`);
    if (!tabElement)
      return;
    tabElement.classList.toggle('is-dirty', tab.dirty);
    tabElement.classList.toggle('is-active', tab.id === this.activeId);
    tabElement.setAttribute('aria-selected', tab.id === this.activeId ? 'true' : 'false');
    tabElement.title = tab.path ?? tab.name;
  }

  private recomputeDirty(tab: Tab): void {
    if (!tab.editor || !tab.savedDoc) {
      tab.dirty = false;
      return;
    }
    tab.dirty = !tab.editor.view.state.doc.eq(tab.savedDoc) || metaKey(tab) !== tab.savedMeta;
  }

  private updateStats(tab: Tab): void {
    if (!tab.editor)
      return;
    const stats = countStats(tab.editor.view.state.doc.toString());
    tab.words = stats.words;
    tab.chars = stats.chars;
    tab.lines = stats.lines;
  }

  private scheduleStats(tab: Tab): void {
    const existing = this.statsTimers.get(tab.id);
    if (existing)
      window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      this.statsTimers.delete(tab.id);
      if (!this.tabs.some((item) => item.id === tab.id))
        return;
      this.updateStats(tab);
      if (tab.id === this.activeId)
        this.refreshStatus();
    }, 180);
    this.statsTimers.set(tab.id, timer);
  }

  private scheduleOutline(): void {
    if (!this.outlineOpen)
      return;
    if (this.outlineTimer)
      window.clearTimeout(this.outlineTimer);
    this.outlineTimer = window.setTimeout(() => {
      this.outlineTimer = null;
      this.refreshOutline();
    }, 140);
  }

  private onEditorUpdate(tab: Tab, update: ViewUpdate): void {
    if (update.docChanged) {
      const wasDirty = tab.dirty;
      this.recomputeDirty(tab);
      this.scheduleStats(tab);
      if (this.outlineOpen && tab.id === this.activeId)
        this.scheduleOutline();
      if (wasDirty !== tab.dirty) {
        this.updateTabVisual(tab);
        if (tab.id === this.activeId)
          this.updateWindowTitle();
      }
    }
    if ((update.docChanged || update.selectionSet) && tab.id === this.activeId) {
      this.refreshStatus();
      if (this.outlineOpen && update.selectionSet)
        this.updateOutlineActive();
    }
  }

  private resolveImage(tab: Tab, source: string, _alt: string): string | null {
    const raw = source.trim();
    if (!raw)
      return null;
    if (/^(https?:|data:image\/)/i.test(raw))
      return raw;
    if (/^\/\//.test(raw))
      return `https:${raw}`;
    if (!tab.dirToken)
      return null;
    if (/^[A-Za-z]:[\\/]/.test(raw) || raw.startsWith('file:'))
      return null;

    let decoded = raw;
    try {
      decoded = decodeURI(raw);
    } catch {
      // keep the raw path if decoding fails
    }
    const hashIndex = decoded.indexOf('#');
    if (hashIndex >= 0)
      decoded = decoded.slice(0, hashIndex);
    const queryIndex = decoded.indexOf('?');
    const suffix = queryIndex >= 0 ? decoded.slice(queryIndex) : '';
    const pathOnly = queryIndex >= 0 ? decoded.slice(0, queryIndex) : decoded;
    const segments = pathOnly.replace(/\\/g, '/').split('/').filter((segment) => segment.length > 0 && segment !== '.');
    if (segments.length === 0)
      return null;
    const encoded = segments.map((segment) => encodeURIComponent(segment)).join('/');
    return `${WEB_ORIGIN}/doc/${tab.dirToken}/${encoded}${suffix}`;
  }

  private openMarkdownLink(tab: Tab, href: string): void {
    const raw = href.trim();
    if (!raw)
      return;
    if (/^(https?:|mailto:)/i.test(raw)) {
      postHost('openExternal', { url: raw });
      return;
    }
    if (raw.startsWith('//')) {
      postHost('openExternal', { url: `https:${raw}` });
      return;
    }
    if (raw.startsWith('#')) {
      this.scrollMarkdownAnchor(tab, raw.slice(1));
      return;
    }
    const scheme = raw.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
    if (scheme && scheme !== 'file') {
      this.toast('不支持这种链接协议。', 'info', 1600);
      return;
    }
    if (!tab.path) {
      this.toast('当前文档尚未保存，无法打开相对链接。', 'info', 1800);
      return;
    }
    let url: URL;
    try {
      url = new URL(raw, `file:///${tab.path.replace(/\\/g, '/')}`);
    } catch {
      this.toast('无法解析这个链接。', 'info', 1600);
      return;
    }
    if (url.protocol !== 'file:') {
      this.toast('不支持这种链接协议。', 'info', 1600);
      return;
    }
    let pathname = url.pathname;
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      // Keep the encoded pathname when decoding fails.
    }
    if (/^\/[A-Za-z]:\//.test(pathname))
      pathname = pathname.slice(1);
    const target = pathname.replace(/\//g, '\\');
    if (!target) {
      this.toast('无法解析这个链接。', 'info', 1600);
      return;
    }
    void this.openPath(target, true);
  }

  private scrollMarkdownAnchor(tab: Tab, rawAnchor: string): void {
    let anchor = rawAnchor;
    try {
      anchor = decodeURIComponent(anchor);
    } catch {
      // Keep the raw anchor when decoding fails.
    }
    const slug = (value: string): string => value.trim().toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    const wanted = slug(anchor);
    if (!wanted)
      return;
    const headings = tab.pane.querySelectorAll<HTMLElement>('.cm-md-heading, .cm-md-html-heading');
    for (const heading of headings) {
      if (slug(heading.textContent ?? '') === wanted) {
        heading.scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
    }
  }

  private createTextTab(file: OpenedFile, id: string, name: string, path: string | null): Tab {
    const language: LanguageId = file.kind === 'markdown' ? 'markdown' : detectLanguage(name);
    const pane = el('div', 'tab-pane');
    pane.dataset.tabId = id;
    pane.hidden = true;
    const editorHost = el('div', 'editor-host');
    pane.append(editorHost);
    this.editorsEl.append(pane);

    const tab: Tab = {
      id,
      path,
      name,
      kind: language === 'markdown' ? 'markdown' : 'text',
      language,
      markdownRich: language === 'markdown',
      htmlPreview: false,
      wrap: defaultWrap(language),
      encoding: file.encoding ?? 'utf-8',
      bom: file.bom ?? false,
      eol: file.eol ?? 'crlf',
      encodingLabel: file.encodingLabel ?? encodingLabel(file.encoding ?? 'utf-8', file.bom ?? false),
      dirToken: file.dirToken ?? null,
      editor: null,
      pane,
      dirty: false,
      savedDoc: null,
      savedMeta: '',
      words: 0,
      chars: 0,
      lines: 1,
    };

    tab.editor = new ShiroEditor(editorHost, {
      doc: file.content ?? '',
      language,
      markdownRich: tab.markdownRich,
      wrap: tab.wrap,
      indentSize: this.indentSize,
      resolveImage: (source, alt) => this.resolveImage(tab, source, alt),
      copyText: (text) => this.copyTextToClipboard(text),
      openLink: (url) => this.openMarkdownLink(tab, url),
      onUpdate: (update) => this.onEditorUpdate(tab, update),
    });
    tab.savedDoc = tab.editor.view.state.doc;
    tab.savedMeta = metaKey(tab);
    this.updateStats(tab);
    if (language === 'html')
      this.setHtmlPreviewMode(tab, true, false);

    pane.addEventListener('contextmenu', (event) => {
      const target = event.target;
      if (!(target instanceof Element))
        return;
      if (!target.closest('.cm-content, .cm-gutters'))
        return;
      event.preventDefault();
      this.openEditorContextMenu(tab, event.clientX, event.clientY);
    });
    return tab;
  }

  private createImageTab(data: OpenedFile, id: string, name: string, path: string): Tab {
    const playlist = data.playlist && data.playlist.length > 0 ? [...data.playlist] : [path];
    let index = playlist.findIndex((item) => item.toLowerCase() === path.toLowerCase());
    if (index < 0) {
      playlist.push(path);
      index = playlist.length - 1;
    }
    const image: ImageState = {
      dataUrl: data.dataUrl ?? '',
      mime: data.mime ?? 'image/png',
      size: data.size ?? 0,
      zoom: 1,
      fit: true,
      width: 0,
      height: 0,
      playlist,
      index,
    };
    const pane = el('div', 'tab-pane image-pane-wrap');
    pane.dataset.tabId = id;
    pane.hidden = true;
    const view = el('div', 'image-view');
    const toolbar = el('div', 'image-toolbar');
    const zoomOut = el('button', 'image-tool');
    zoomOut.type = 'button';
    zoomOut.title = '缩小';
    zoomOut.setAttribute('aria-label', '缩小');
    zoomOut.innerHTML = svgIcon('zoomOut', 15);
    const zoomLabel = el('span', 'image-zoom-label', '适应');
    const zoomIn = el('button', 'image-tool');
    zoomIn.type = 'button';
    zoomIn.title = '放大';
    zoomIn.setAttribute('aria-label', '放大');
    zoomIn.innerHTML = svgIcon('zoomIn', 15);
    const fitButton = el('button', 'image-text-tool', '适应');
    fitButton.type = 'button';
    fitButton.title = '适应窗口';
    const actualButton = el('button', 'image-text-tool', '1:1');
    actualButton.type = 'button';
    actualButton.title = '原始大小';
    const previousImageButton = el('button', 'image-tool');
    previousImageButton.type = 'button';
    previousImageButton.title = '上一张 (←)';
    previousImageButton.setAttribute('aria-label', '上一张');
    previousImageButton.innerHTML = svgIcon('previous', 15);
    previousImageButton.disabled = index === 0;
    const nextImageButton = el('button', 'image-tool');
    nextImageButton.type = 'button';
    nextImageButton.title = '下一张 (→)';
    nextImageButton.setAttribute('aria-label', '下一张');
    nextImageButton.innerHTML = svgIcon('next', 15);
    nextImageButton.disabled = index === playlist.length - 1;
    const imagePlaylistLabel = el('span', 'image-playlist-label', playlist.length > 1 ? `${index + 1} / ${playlist.length}` : '');
    toolbar.append(zoomOut, zoomLabel, zoomIn, el('span', 'image-tool-sep'), fitButton, actualButton);
    if (playlist.length > 1)
      toolbar.append(el('span', 'image-tool-sep'), previousImageButton, imagePlaylistLabel, nextImageButton);
    const scroll = el('div', 'image-scroll');
    const img = document.createElement('img');
    img.className = 'image-preview';
    img.alt = name;
    img.draggable = false;
    scroll.append(img);
    view.append(toolbar, scroll);
    pane.append(view);
    this.editorsEl.append(pane);

    const tab: Tab = {
      id,
      path,
      name,
      kind: 'image',
      language: 'image',
      markdownRich: false,
      wrap: false,
      encoding: 'utf-8',
      bom: false,
      eol: 'crlf',
      encodingLabel: '',
      dirToken: data.dirToken ?? null,
      editor: null,
      pane,
      dirty: false,
      savedDoc: null,
      savedMeta: '',
      image,
      words: 0,
      chars: 0,
      lines: 1,
    };

    const MIN_IMAGE_ZOOM = 0.1;
    const MAX_IMAGE_ZOOM = 8;
    const WHEEL_ZOOM_SENSITIVITY = 0.0015;

    const updatePanState = () => {
      const canPan = scroll.scrollWidth > scroll.clientWidth + 1 || scroll.scrollHeight > scroll.clientHeight + 1;
      scroll.classList.toggle('is-pannable', canPan);
    };

    const applyZoom = () => {
      if (image.fit) {
        img.style.width = '';
        img.style.maxWidth = '100%';
        img.style.maxHeight = '100%';
        zoomLabel.textContent = img.naturalWidth > 0 ? `${Math.round(fitScale() * 100)}%` : '适应';
        fitButton.classList.add('is-active');
      } else {
        const width = image.width || img.naturalWidth || 100;
        img.style.maxWidth = 'none';
        img.style.maxHeight = 'none';
        img.style.width = `${Math.round(width * image.zoom)}px`;
        img.style.height = 'auto';
        zoomLabel.textContent = `${Math.round(image.zoom * 100)}%`;
        fitButton.classList.remove('is-active');
      }
      zoomLabel.title = '缩放比例（鼠标滚轮缩放；放大后按住拖动平移）';
      updatePanState();
    };

    const fitScale = (): number => {
      const width = image.width || img.naturalWidth || 1;
      const height = image.height || img.naturalHeight || 1;
      const availableWidth = Math.max(100, scroll.clientWidth - 48);
      const availableHeight = Math.max(100, scroll.clientHeight - 48);
      return Math.min(availableWidth / width, availableHeight / height, 1);
    };

    img.addEventListener('load', () => {
      image.width = img.naturalWidth;
      image.height = img.naturalHeight;
      applyZoom();
      if (tab.id === this.activeId)
        this.refreshStatus();
    });
    img.addEventListener('error', () => {
      scroll.replaceChildren(el('div', 'image-error', '图片无法加载'));
    });

    zoomIn.addEventListener('click', () => {
      const base = image.fit ? fitScale() : image.zoom;
      image.fit = false;
      image.zoom = Math.min(MAX_IMAGE_ZOOM, base * 1.25);
      applyZoom();
    });
    zoomOut.addEventListener('click', () => {
      const base = image.fit ? fitScale() : image.zoom;
      image.fit = false;
      image.zoom = Math.max(MIN_IMAGE_ZOOM, base / 1.25);
      applyZoom();
    });
    fitButton.addEventListener('click', () => {
      image.fit = true;
      applyZoom();
    });
    actualButton.addEventListener('click', () => {
      image.fit = false;
      image.zoom = 1;
      applyZoom();
    });

    const zoomAtPointer = (requestedZoom: number, clientX: number, clientY: number) => {
      const current = image.fit ? fitScale() : image.zoom;
      const next = Math.min(MAX_IMAGE_ZOOM, Math.max(MIN_IMAGE_ZOOM, requestedZoom));
      if (Math.abs(next - current) < 0.0001)
        return;
      const before = img.getBoundingClientRect();
      const inside = before.width > 0 && before.height > 0
        && clientX >= before.left && clientX <= before.right
        && clientY >= before.top && clientY <= before.bottom;
      const anchorX = inside ? (clientX - before.left) / before.width : 0.5;
      const anchorY = inside ? (clientY - before.top) / before.height : 0.5;
      image.fit = false;
      image.zoom = next;
      applyZoom();
      if (!inside)
        return;
      const after = img.getBoundingClientRect();
      scroll.scrollLeft += after.left + anchorX * after.width - clientX;
      scroll.scrollTop += after.top + anchorY * after.height - clientY;
    };

    scroll.addEventListener('wheel', (event) => {
      if (!image.width || event.deltaY === 0)
        return;
      event.preventDefault();
      const pageScale = event.deltaMode === 2
        ? Math.max(1, scroll.clientHeight)
        : event.deltaMode === 1 ? 40 : 1;
      const delta = Math.max(-240, Math.min(240, event.deltaY * pageScale));
      const factor = Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY);
      const base = image.fit ? fitScale() : image.zoom;
      zoomAtPointer(base * factor, event.clientX, event.clientY);
    }, { passive: false });

    let panPointer: { id: number; x: number; y: number; left: number; top: number } | null = null;
    const stopPanning = (pointerId?: number) => {
      if (!panPointer || (pointerId !== undefined && panPointer.id !== pointerId))
        return;
      if (scroll.hasPointerCapture(panPointer.id))
        scroll.releasePointerCapture(panPointer.id);
      panPointer = null;
      scroll.classList.remove('is-panning');
    };
    scroll.addEventListener('pointerenter', updatePanState);
    scroll.addEventListener('pointerdown', (event) => {
      if (event.button !== 0)
        return;
      if (scroll.scrollWidth <= scroll.clientWidth && scroll.scrollHeight <= scroll.clientHeight)
        return;
      panPointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: scroll.scrollLeft,
        top: scroll.scrollTop,
      };
      scroll.classList.add('is-panning');
      scroll.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    scroll.addEventListener('pointermove', (event) => {
      if (!panPointer || event.pointerId !== panPointer.id)
        return;
      scroll.scrollLeft = panPointer.left - (event.clientX - panPointer.x);
      scroll.scrollTop = panPointer.top - (event.clientY - panPointer.y);
    });
    scroll.addEventListener('pointerup', (event) => stopPanning(event.pointerId));
    scroll.addEventListener('pointercancel', (event) => stopPanning(event.pointerId));
    scroll.addEventListener('lostpointercapture', (event) => stopPanning(event.pointerId));

    let disposed = false;
    let navigationPending = false;
    const navigateImage = (delta: -1 | 1): void => {
      if (disposed || navigationPending)
        return;
      const next = index + delta;
      if (next < 0 || next >= playlist.length) {
        this.toast(delta < 0 ? '已经是第一张图片。' : '已经是最后一张图片。', 'info', 1400);
        return;
      }
      navigationPending = true;
      void this.openPath(playlist[next], true, tab).finally(() => {
        navigationPending = false;
      });
    };
    previousImageButton.addEventListener('click', () => navigateImage(-1));
    nextImageButton.addEventListener('click', () => navigateImage(1));
    const controller: ImageController = {
      handleKeyDown: (event) => {
        if (disposed || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)
          return false;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
          return false;
        event.preventDefault();
        if (!event.repeat)
          navigateImage(event.key === 'ArrowLeft' ? -1 : 1);
        return true;
      },
    };
    this.imageControllers.set(id, controller);
    tab.dispose = () => {
      disposed = true;
      this.imageControllers.delete(id);
    };
    img.src = image.dataUrl;
    return tab;
  }

  private createVideoTab(data: OpenedFile, id: string, name: string, path: string): Tab {
    const VIDEO_HOLD_DELAY = 280;
    const VIDEO_SEEK_STEP = 5;
    const VIDEO_VOLUME_STEP = 0.05;
    const DIRECT_VIDEO_EXTENSIONS = new Set(['.mp4', '.m4v', '.mov', '.mkv', '.webm']);
    const THUMBNAIL_RATIOS = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92];
    const dot = name.lastIndexOf('.');
    const extension = dot >= 0 ? name.slice(dot).toLowerCase() : '';
    const playlist = data.playlist && data.playlist.length > 0 ? [...data.playlist] : [path];
    let index = playlist.findIndex((item) => item.toLowerCase() === path.toLowerCase());
    if (index < 0) {
      playlist.push(path);
      index = playlist.length - 1;
    }

    const pane = el('div', 'tab-pane video-pane-wrap');
    pane.dataset.tabId = id;
    pane.hidden = true;
    const stage = el('div', 'video-stage');
    stage.tabIndex = -1;

    const video = document.createElement('video');
    video.className = 'video-player';
    video.preload = 'metadata';
    video.playsInline = true;
    video.setAttribute('playsinline', '');

    const bigPlay = el('button', 'video-big-play');
    bigPlay.type = 'button';
    bigPlay.title = '播放 / 暂停（空格）';
    bigPlay.setAttribute('aria-label', '播放');
    bigPlay.innerHTML = svgIcon('play', 38);
    bigPlay.hidden = true;

    const loading = el('div', 'video-loading');
    loading.hidden = true;
    const spinner = el('span', 'video-spinner');
    spinner.setAttribute('aria-hidden', 'true');
    const loadingText = el('div', 'video-loading-text', '正在加载视频…');
    const loadingHint = el('div', 'video-loading-hint');
    loadingHint.hidden = true;
    loading.append(spinner, loadingText, loadingHint);

    const buffering = el('div', 'video-buffering');
    buffering.hidden = true;
    buffering.setAttribute('role', 'status');
    const bufferingSpinner = el('span', 'video-spinner');
    bufferingSpinner.setAttribute('aria-hidden', 'true');
    const bufferingLabel = el('span', 'video-buffering-label', '正在缓冲…');
    buffering.append(bufferingSpinner, bufferingLabel);

    const errorBox = el('div', 'video-error');
    errorBox.hidden = true;
    const errorTitle = el('div', 'video-error-title', '无法播放这个视频');
    const errorText = el('div', 'video-error-text');
    const errorActions = el('div', 'video-error-actions');
    const retryButton = el('button', 'video-error-button', '重试');
    retryButton.type = 'button';
    const systemButton = el('button', 'video-error-button video-error-button-primary', '用系统播放器打开');
    systemButton.type = 'button';
    const ffmpegButton = el('button', 'video-error-button', '下载 FFmpeg');
    ffmpegButton.type = 'button';
    ffmpegButton.hidden = true;
    errorActions.append(retryButton, ffmpegButton, systemButton);
    errorBox.append(errorTitle, errorText, errorActions);

    const controls = el('div', 'video-controls');
    const seekWrap = el('div', 'video-seek-wrap');
    const preview = el('div', 'video-seek-preview');
    preview.hidden = true;
    const previewImg = document.createElement('img');
    previewImg.alt = '';
    const previewTime = el('span', 'video-seek-preview-time', '0:00');
    preview.append(previewImg, previewTime);
    const seekBar = el('div', 'video-seek');
    seekBar.setAttribute('role', 'slider');
    seekBar.setAttribute('aria-label', '播放进度');
    seekBar.tabIndex = -1;
    seekBar.title = '点击或拖动跳转；暂停后可查看预览缩略图';
    const seekBuffer = el('div', 'video-seek-buffer');
    const seekFill = el('div', 'video-seek-fill');
    const seekThumb = el('div', 'video-seek-thumb');
    seekBar.append(seekBuffer, seekFill, seekThumb);
    seekWrap.append(preview, seekBar);

    const controlRow = el('div', 'video-control-row');
    const playButton = el('button', 'video-control video-play-toggle');
    playButton.type = 'button';
    playButton.title = '播放 (空格)';
    playButton.setAttribute('aria-label', '播放');
    playButton.innerHTML = svgIcon('play', 17);
    const timeWrap = el('span', 'video-time');
    const currentTimeLabel = el('span', 'video-time-current', '0:00');
    const durationLabel = el('span', 'video-time-duration', '0:00');
    timeWrap.append(currentTimeLabel, el('span', 'video-time-sep', '/'), durationLabel);
    const playlistLabel = el('span', 'video-playlist-label', playlist.length > 1 ? `${index + 1} / ${playlist.length}` : '');
    const previousVideoButton = el('button', 'video-control video-episode-nav');
    previousVideoButton.type = 'button';
    previousVideoButton.title = '上一集 (Ctrl+←)';
    previousVideoButton.setAttribute('aria-label', '上一集');
    previousVideoButton.innerHTML = svgIcon('previous', 17);
    previousVideoButton.hidden = playlist.length <= 1;
    previousVideoButton.disabled = index === 0;
    const nextVideoButton = el('button', 'video-control video-episode-nav');
    nextVideoButton.type = 'button';
    nextVideoButton.title = '下一集 (Ctrl+→)';
    nextVideoButton.setAttribute('aria-label', '下一集');
    nextVideoButton.innerHTML = svgIcon('next', 17);
    nextVideoButton.hidden = playlist.length <= 1;
    nextVideoButton.disabled = index === playlist.length - 1;
    const speedLabel = el('span', 'video-speed-label', '1×');
    speedLabel.title = '长按 ← / → 可临时变速';
    const muteButton = el('button', 'video-control video-mute-toggle');
    muteButton.type = 'button';
    muteButton.title = '静音 (M)';
    muteButton.setAttribute('aria-label', '静音');
    muteButton.innerHTML = svgIcon('volume', 17);
    const volumeWrap = el('div', 'video-volume');
    const volumeBar = el('div', 'video-volume-bar');
    volumeBar.setAttribute('role', 'slider');
    volumeBar.setAttribute('aria-label', '音量');
    volumeBar.tabIndex = -1;
    volumeBar.title = '音量（↑ / ↓）';
    const volumeFill = el('div', 'video-volume-fill');
    volumeBar.append(volumeFill);
    volumeWrap.append(volumeBar);
    const fullscreenButton = el('button', 'video-control video-fullscreen-toggle');
    fullscreenButton.type = 'button';
    fullscreenButton.title = '全屏 (F)';
    fullscreenButton.setAttribute('aria-label', '全屏');
    fullscreenButton.innerHTML = svgIcon('fullscreen', 17);
    controlRow.append(playButton, timeWrap, previousVideoButton, nextVideoButton, playlistLabel,
        el('span', 'video-control-spacer'), speedLabel, muteButton, volumeWrap, fullscreenButton);
    controls.append(seekWrap, controlRow);

    stage.append(video, bigPlay, loading, buffering, errorBox, controls);
    pane.append(stage);
    this.editorsEl.append(pane);

    const videoState: VideoState = {
      size: data.size ?? 0,
      mime: data.mime ?? '',
      playlist,
      index,
    };
    const tab: Tab = {
      id,
      path,
      name,
      kind: 'video',
      language: 'video',
      markdownRich: false,
      wrap: false,
      encoding: 'utf-8',
      bom: false,
      eol: 'crlf',
      encodingLabel: '',
      dirToken: data.dirToken ?? null,
      editor: null,
      pane,
      dirty: false,
      savedDoc: null,
      savedMeta: '',
      video: videoState,
      words: 0,
      chars: 0,
      lines: 0,
    };

    let disposed = false;
    let sourceKind: 'none' | 'direct' | 'hls' | 'fallback' = 'none';
    let fallbackStarted = false;
    let currentSourceUrl = '';
    let hls: Hls | null = null;
    let thumbProbe: HTMLVideoElement | null = null;
    let thumbnailLoading = false;
    let thumbnailSource = '';
    let thumbnailGeneration = 0;
    let thumbnails: VideoThumbnail[] = [];
    let loadingVisible = false;
    let stallTimer: number | null = null;
    let recoveryAttempts = 0;
    let recoveryInFlight = false;
    let recoveryResetTimer: number | null = null;
    let lastRecoveryAt = 0;
    let pendingResume: { position: number; play: boolean } | null = null;
    let hlsBackgroundStopped = false;
    let thumbnailIdleTimer: number | null = null;
    let pollTimer: number | null = null;
    let seekDragging = false;
    let volumeDragging = false;
    let hold: { direction: -1 | 1; timer: number; active: boolean; previousRate: number } | null = null;
    let playlistNavigating = false;
    const cleanups: (() => void)[] = [];

    const setPlayerState = (state: string): void => {
      pane.dataset.videoState = state;
      stage.dataset.videoState = state;
    };

    const updatePlayButton = (): void => {
      const playing = !video.paused && !video.ended;
      const label = playing ? '暂停' : '播放';
      playButton.innerHTML = svgIcon(playing ? 'pause' : 'play', 17);
      playButton.title = `${label} (空格)`;
      playButton.setAttribute('aria-label', label);
      const canStart = !loadingVisible && errorBox.hidden && video.readyState >= 1;
      const showBigPlay = canStart && video.paused;
      bigPlay.hidden = !showBigPlay;
      bigPlay.setAttribute('aria-label', video.ended ? '重新播放' : '播放');
    };

    const updateTimeUi = (): void => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      currentTimeLabel.textContent = formatMediaTime(current);
      durationLabel.textContent = formatMediaTime(duration);
      const ratio = duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
      seekFill.style.width = `${ratio * 100}%`;
      seekThumb.style.left = `${ratio * 100}%`;
      let buffered = 0;
      if (duration > 0 && video.buffered.length > 0) {
        try {
          buffered = Math.min(1, video.buffered.end(video.buffered.length - 1) / duration);
        } catch {
          buffered = 0;
        }
      }
      seekBuffer.style.width = `${buffered * 100}%`;
    };

    const updateSpeedLabel = (): void => {
      const rate = video.playbackRate || 1;
      const label = Number.isInteger(rate) ? String(rate) : rate.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
      speedLabel.textContent = `${label}×`;
      speedLabel.classList.toggle('is-holding', Boolean(hold?.active));
    };

    const updateVolumeUi = (): void => {
      const volume = Number.isFinite(video.volume) ? video.volume : 0;
      volumeFill.style.width = `${Math.max(0, Math.min(1, volume)) * 100}%`;
      const muted = video.muted || volume <= 0;
      muteButton.innerHTML = svgIcon(muted ? 'mute' : 'volume', 17);
      const label = muted ? '取消静音' : '静音';
      muteButton.title = `${label} (M)`;
      muteButton.setAttribute('aria-label', label);
    };

    const showBuffering = (visible: boolean, text = ''): void => {
      if (visible && (loadingVisible || !errorBox.hidden))
        return;
      buffering.hidden = !visible;
      pane.dataset.buffering = visible ? '1' : '0';
      if (text)
        bufferingLabel.textContent = text;
    };

    const clearStallTimer = (): void => {
      if (stallTimer !== null) {
        window.clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const hideBuffering = (): void => {
      clearStallTimer();
      showBuffering(false);
    };

    const resetRecoveryState = (): void => {
      clearStallTimer();
      if (recoveryResetTimer !== null) {
        window.clearTimeout(recoveryResetTimer);
        recoveryResetTimer = null;
      }
      recoveryInFlight = false;
      pendingResume = null;
      recoveryAttempts = 0;
      lastRecoveryAt = 0;
    };

    const markPlaybackHealthy = (): void => {
      if (recoveryResetTimer !== null)
        window.clearTimeout(recoveryResetTimer);
      if (recoveryAttempts > 0) {
        recoveryResetTimer = window.setTimeout(() => {
          recoveryResetTimer = null;
          recoveryAttempts = 0;
        }, 7000);
      }
    };

    const attemptRecovery = (): void => {
      if (disposed || recoveryInFlight || video.paused || video.ended || loadingVisible || !errorBox.hidden)
        return;
      const now = performance.now();
      if (now - lastRecoveryAt < 4000) {
        scheduleStallCheck(3000);
        return;
      }
      if (recoveryAttempts >= 3) {
        hideBuffering();
        showError('播放长时间无响应，已停止自动重试。');
        return;
      }
      recoveryAttempts++;
      lastRecoveryAt = now;
      recoveryInFlight = true;
      showBuffering(true, '正在尝试恢复播放…');
      const finish = (): void => {
        window.setTimeout(() => {
          if (disposed)
            return;
          recoveryInFlight = false;
          if (!video.paused && !video.ended && (video.seeking || video.readyState < 3))
            scheduleStallCheck(2800);
          else if (!video.paused && !video.ended)
            hideBuffering();
        }, 2400);
      };
      if (sourceKind === 'hls' && hls) {
        hls.startLoad();
        void video.play().catch(() => {});
        finish();
        return;
      }
      if (sourceKind === 'direct' || sourceKind === 'fallback') {
        pendingResume = { position: video.currentTime, play: true };
        try {
          video.load();
        } catch {
          pendingResume = null;
          recoveryInFlight = false;
          showError('播放恢复失败。');
          return;
        }
        finish();
        return;
      }
      recoveryInFlight = false;
      hideBuffering();
      showError('播放长时间无响应。');
    };

    const checkPlaybackStall = (): void => {
      if (disposed || video.paused || video.ended || loadingVisible || !errorBox.hidden) {
        hideBuffering();
        return;
      }
      if (!video.seeking && video.readyState >= 3) {
        hideBuffering();
        return;
      }
      attemptRecovery();
    };

    const scheduleStallCheck = (delay: number): void => {
      clearStallTimer();
      stallTimer = window.setTimeout(() => {
        stallTimer = null;
        checkPlaybackStall();
      }, delay);
    };

    const showLoading = (visible: boolean, text = '', hint = ''): void => {
      if (visible)
        hideBuffering();
      loadingVisible = visible;
      loading.hidden = !visible;
      if (text)
        loadingText.textContent = text;
      loadingHint.hidden = !hint;
      loadingHint.textContent = hint;
      if (visible) {
        bigPlay.hidden = true;
        setPlayerState(text.includes('兼容') ? 'fallback' : 'loading');
      } else {
        updatePlayButton();
      }
    };

    const showError = (message: string): void => {
      loadingHidden();
      resetRecoveryState();
      hideBuffering();
      errorText.textContent = message || '这个视频无法播放。';
      ffmpegButton.hidden = !/ffmpeg/i.test(errorText.textContent ?? '');
      errorBox.hidden = false;
      bigPlay.hidden = true;
      setPlayerState('error');
    };

    const loadingHidden = (): void => {
      loadingVisible = false;
      loading.hidden = true;
    };

    const updateFullscreenButton = (): void => {
      const active = this.videoFullscreenTabId === tab.id;
      fullscreenButton.innerHTML = svgIcon(active ? 'exitFullscreen' : 'fullscreen', 17);
      const label = active ? '退出全屏' : '全屏';
      fullscreenButton.title = `${label} (F)`;
      fullscreenButton.setAttribute('aria-label', label);
    };

    const destroyHls = (): void => {
      if (hls) {
        hls.destroy();
        hls = null;
      }
      hlsBackgroundStopped = false;
    };

    const clearThumbnailIdle = (): void => {
      if (thumbnailIdleTimer !== null) {
        window.clearTimeout(thumbnailIdleTimer);
        thumbnailIdleTimer = null;
      }
    };

    const abortThumbnailProbe = (): void => {
      if (!thumbProbe)
        return;
      const probe = thumbProbe;
      thumbProbe = null;
      probe.pause();
      probe.removeAttribute('src');
      probe.load();
      probe.remove();
    };

    const cancelThumbnailWork = (): void => {
      clearThumbnailIdle();
      if (thumbnailLoading) {
        thumbnailGeneration++;
        thumbnailLoading = false;
        thumbnailSource = '';
        abortThumbnailProbe();
      }
    };

    const scheduleThumbnailGeneration = (delay = 450): void => {
      if (disposed || sourceKind === 'hls' || !currentSourceUrl || pane.hidden || thumbnailLoading)
        return;
      if (thumbnailSource === currentSourceUrl && thumbnails.length > 0)
        return;
      if (!video.paused || video.seeking || loadingVisible || !errorBox.hidden)
        return;
      if (thumbnailIdleTimer !== null)
        return;
      const source = currentSourceUrl;
      thumbnailIdleTimer = window.setTimeout(() => {
        thumbnailIdleTimer = null;
        if (disposed || sourceKind === 'hls' || pane.hidden || currentSourceUrl !== source)
          return;
        if (!video.paused || video.seeking || loadingVisible || !errorBox.hidden)
          return;
        void generateThumbnails(source);
      }, delay);
    };

    const resetThumbnails = (): void => {
      clearThumbnailIdle();
      thumbnailGeneration++;
      thumbnailLoading = false;
      thumbnailSource = '';
      thumbnails = [];
      preview.hidden = true;
      video.removeAttribute('poster');
      seekBar.dataset.thumbCount = '0';
      abortThumbnailProbe();
    };

    const seekBy = (delta: number): void => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      let next = Math.max(0, video.currentTime + delta);
      if (duration > 0)
        next = Math.min(duration, next);
      try {
        video.currentTime = next;
      } catch {
        // A stream without a seekable range can reject seeks; keep playing.
      }
      updateTimeUi();
    };

    const togglePlay = (): void => {
      if (loadingVisible || !errorBox.hidden)
        return;
      if (video.paused || video.ended) {
        // Pausing while a play() promise is pending rejects it with AbortError;
        // real decode/container failures are handled by the video error event.
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const toggleMute = (): void => {
      if (video.muted || video.volume <= 0) {
        video.muted = false;
        if (video.volume <= 0)
          video.volume = 0.2;
      } else {
        video.muted = true;
      }
      updateVolumeUi();
    };

    const adjustVolume = (delta: number): void => {
      const volume = Math.max(0, Math.min(1, video.volume + delta));
      video.volume = volume;
      if (delta > 0)
        video.muted = false;
      else if (volume <= 0)
        video.muted = true;
      updateVolumeUi();
    };

    const toggleFullscreen = (): void => {
      this.toggleVideoFullscreen(tab);
    };

    const updateLoadingAfterReady = (): void => {
      if (disposed)
        return;
      loadingHidden();
      errorBox.hidden = true;
      setPlayerState('ready');
      if (pendingResume) {
        const resume = pendingResume;
        pendingResume = null;
        try {
          video.currentTime = resume.position;
        } catch {
          // Ignore a failed resume position; playback restarts from the current position.
        }
        if (resume.play)
          void video.play().catch(() => {});
      }
      updatePlayButton();
      updateTimeUi();
      if ((sourceKind === 'direct' || sourceKind === 'fallback') && currentSourceUrl && video.paused)
        scheduleThumbnailGeneration(650);
    };

    const finishHold = (seekIfShort: boolean): void => {
      if (!hold)
        return;
      const current = hold;
      window.clearTimeout(current.timer);
      hold = null;
      if (current.active) {
        video.playbackRate = current.previousRate;
      } else if (seekIfShort) {
        seekBy(current.direction * VIDEO_SEEK_STEP);
      }
      updateSpeedLabel();
    };

    const cancelHold = (seekIfShort = false): void => {
      finishHold(seekIfShort);
    };

    const navigatePlaylist = (delta: -1 | 1): void => {
      if (playlistNavigating)
        return;
      const next = index + delta;
      if (next < 0 || next >= playlist.length) {
        this.toast(delta < 0 ? '已经是第一个视频。' : '已经是最后一个视频。', 'info', 1400);
        return;
      }
      playlistNavigating = true;
      void this.openPath(playlist[next], true, tab).finally(() => {
        playlistNavigating = false;
      });
    };
    previousVideoButton.addEventListener('click', () => navigatePlaylist(-1));
    nextVideoButton.addEventListener('click', () => navigatePlaylist(1));

    const handleKeyDown = (event: KeyboardEvent): boolean => {
      if (disposed || event.isComposing)
        return false;
      if (event.ctrlKey || event.metaKey) {
        if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.altKey && !event.shiftKey) {
          event.preventDefault();
          if (!event.repeat)
            navigatePlaylist(event.key === 'ArrowLeft' ? -1 : 1);
          return true;
        }
        return false;
      }
      if (event.altKey)
        return false;
      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowRight': {
          event.preventDefault();
          if (event.repeat || hold)
            return true;
          const direction: -1 | 1 = event.key === 'ArrowRight' ? 1 : -1;
          const previousRate = video.playbackRate || 1;
          const timer = window.setTimeout(() => {
            if (!hold || disposed)
              return;
            hold.active = true;
            video.playbackRate = direction === 1 ? 3 : 0.5;
            updateSpeedLabel();
          }, VIDEO_HOLD_DELAY);
          hold = { direction, timer, active: false, previousRate };
          return true;
        }
        case 'ArrowUp':
        case 'ArrowDown':
          event.preventDefault();
          adjustVolume(event.key === 'ArrowUp' ? VIDEO_VOLUME_STEP : -VIDEO_VOLUME_STEP);
          return true;
        case ' ':
        case 'Spacebar':
          event.preventDefault();
          if (!event.repeat)
            togglePlay();
          return true;
        case 'm':
        case 'M':
          event.preventDefault();
          if (!event.repeat)
            toggleMute();
          return true;
        case 'f':
        case 'F':
          event.preventDefault();
          if (!event.repeat)
            toggleFullscreen();
          return true;
        case 'Escape':
          if (this.videoFullscreenTabId === tab.id) {
            event.preventDefault();
            void this.setVideoFullscreen(tab, false);
            return true;
          }
          return false;
        default:
          return false;
      }
    };

    const onKeyUp = (event: KeyboardEvent): void => {
      if (disposed || !hold)
        return;
      const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (direction && direction === hold.direction) {
        event.preventDefault();
        finishHold(true);
      }
    };

    const onWindowBlur = (): void => {
      cancelHold();
    };

    const onVideoError = (): void => {
      if (disposed || !video.getAttribute('src'))
        return;
      resetRecoveryState();
      hideBuffering();
      if (sourceKind === 'direct' || sourceKind === 'hls') {
        startFallback();
        return;
      }
      if (sourceKind === 'fallback')
        showError('这个视频无法播放。');
    };

    const startDirect = (url: string): void => {
      currentSourceUrl = url;
      sourceKind = 'direct';
      resetRecoveryState();
      setPlayerState('loading');
      showLoading(true, '正在加载视频…');
      video.src = url;
      video.load();
      void video.play().catch(() => {});
    };

    const startHls = (url: string): void => {
      currentSourceUrl = url;
      sourceKind = 'hls';
      resetRecoveryState();
      setPlayerState('loading');
      showLoading(true, '正在加载视频…');
      if (Hls.isSupported()) {
        hls = new Hls({ enableWorker: true, lowLatencyMode: false });
        hls.on(Hls.Events.ERROR, (_event, payload) => {
          if (disposed || !payload.fatal || sourceKind !== 'hls')
            return;
          startFallback();
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (!disposed && sourceKind === 'hls')
            void video.play().catch(() => {});
        });
        hls.loadSource(url);
        hls.attachMedia(video);
      } else {
        video.src = url;
        video.load();
        void video.play().catch(() => {});
      }
    };

    const loadFallbackSource = (token: string, fileName: string): void => {
      if (disposed)
        return;
      currentSourceUrl = this.localDocumentUrl(token, fileName);
      sourceKind = 'fallback';
      resetRecoveryState();
      setPlayerState('loading');
      showLoading(true, '正在加载视频…');
      video.src = currentSourceUrl;
      video.load();
      void video.play().catch(() => {});
    };

    const pollVideoJob = (jobId: string): void => {
      const poll = async (): Promise<void> => {
        if (disposed)
          return;
        try {
          const result = await callHost<VideoPrepareResult>('videoJob', { jobId });
          if (disposed)
            return;
          if (result.state === 'ready' && result.token && result.name) {
            loadFallbackSource(result.token, result.name);
            return;
          }
          if (result.state === 'running') {
            pollTimer = window.setTimeout(() => {
              pollTimer = null;
              void poll();
            }, 500);
            return;
          }
          showError('无法准备这个视频。');
        } catch (error) {
          if (!disposed)
            showError(errorMessage(error));
        }
      };
      void poll();
    };

    const startFallback = (): void => {
      if (disposed || fallbackStarted)
        return;
      fallbackStarted = true;
      resetRecoveryState();
      resetThumbnails();
      destroyHls();
      sourceKind = 'fallback';
      video.pause();
      video.removeAttribute('src');
      video.load();
      errorBox.hidden = true;
      setPlayerState('fallback');
      showLoading(true, '正在准备兼容播放…', '首次打开这类视频需要转换，完成后会自动缓存。');
      void (async () => {
        try {
          const prepared = await callHost<VideoPrepareResult>('prepareVideo', { path });
          if (disposed)
            return;
          if (prepared.state === 'ready' && prepared.token && prepared.name) {
            loadFallbackSource(prepared.token, prepared.name);
            return;
          }
          if (prepared.state === 'running' && prepared.jobId) {
            pollVideoJob(prepared.jobId);
            return;
          }
          showError('无法准备这个视频。');
        } catch (error) {
          if (!disposed)
            showError(errorMessage(error));
        }
      })();
    };

    const startSource = (): void => {
      const url = this.localDocumentUrl(tab.dirToken, name);
      if (extension === '.m3u8') {
        startHls(url);
        return;
      }
      if (DIRECT_VIDEO_EXTENSIONS.has(extension)) {
        startDirect(url);
        return;
      }
      startFallback();
    };

    const retry = (): void => {
      if (disposed)
        return;
      errorBox.hidden = true;
      fallbackStarted = false;
      sourceKind = 'none';
      resetRecoveryState();
      destroyHls();
      resetThumbnails();
      video.pause();
      video.removeAttribute('src');
      video.load();
      startSource();
    };

    const generateThumbnails = async (url: string): Promise<void> => {
      if (disposed || thumbnailLoading || !url || thumbnailSource === url)
        return;
      if (!video.paused || video.seeking || pane.hidden)
        return;
      thumbnailLoading = true;
      thumbnailSource = url;
      const generation = ++thumbnailGeneration;
      const probe = document.createElement('video');
      probe.muted = true;
      probe.playsInline = true;
      probe.preload = 'metadata';
      probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
      probe.src = url;
      thumbProbe = probe;
      document.body.append(probe);
      const cleanup = (): void => {
        if (thumbProbe === probe)
          thumbProbe = null;
        probe.pause();
        probe.removeAttribute('src');
        probe.load();
        probe.remove();
        if (generation === thumbnailGeneration)
          thumbnailLoading = false;
      };
      try {
        await waitForMediaEvent(probe, 'loadedmetadata', 15000);
        if (disposed || generation !== thumbnailGeneration || !Number.isFinite(probe.duration) || probe.duration <= 0) {
          if (generation === thumbnailGeneration)
            thumbnailSource = '';
          cleanup();
          return;
        }
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) {
          if (generation === thumbnailGeneration)
            thumbnailSource = '';
          cleanup();
          return;
        }
        const results: VideoThumbnail[] = [];
        for (const ratio of THUMBNAIL_RATIOS) {
          if (disposed || generation !== thumbnailGeneration) {
            cleanup();
            return;
          }
          const time = Math.max(0, Math.min(probe.duration - 0.05, probe.duration * ratio));
          probe.currentTime = time;
          try {
            await waitForMediaEvent(probe, 'seeked', 6000);
          } catch {
            continue;
          }
          if (disposed || generation !== thumbnailGeneration) {
            cleanup();
            return;
          }
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          if (!probe.videoWidth || !probe.videoHeight)
            continue;
          const width = 176;
          const height = Math.max(1, Math.round(width * probe.videoHeight / probe.videoWidth));
          canvas.width = width;
          canvas.height = height;
          context.drawImage(probe, 0, 0, width, height);
          results.push({ time, dataUrl: canvas.toDataURL('image/jpeg', 0.72) });
        }
        if (!disposed && generation === thumbnailGeneration && results.length > 0) {
          thumbnails = results;
          video.poster = results[0].dataUrl;
          seekBar.dataset.thumbCount = String(results.length);
        } else if (generation === thumbnailGeneration) {
          thumbnailSource = '';
        }
      } catch {
        // Thumbnail extraction is best-effort and must never block playback.
        if (generation === thumbnailGeneration)
          thumbnailSource = '';
      }
      cleanup();
    };

    const showSeekPreview = (ratio: number): void => {
      if (thumbnails.length === 0) {
        preview.hidden = true;
        return;
      }
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const target = ratio * duration;
      let nearest = thumbnails[0];
      for (const thumbnail of thumbnails) {
        if (Math.abs(thumbnail.time - target) < Math.abs(nearest.time - target))
          nearest = thumbnail;
      }
      previewImg.src = nearest.dataUrl;
      previewTime.textContent = formatMediaTime(nearest.time);
      preview.hidden = false;
      const width = seekWrap.clientWidth;
      const half = 90;
      const left = Math.min(Math.max(ratio * width, half), Math.max(half, width - half));
      preview.style.left = `${left}px`;
    };

    const onPlay = (): void => {
      clearThumbnailIdle();
      if (thumbnailLoading)
        cancelThumbnailWork();
      if (hls && hlsBackgroundStopped) {
        hls.startLoad();
        hlsBackgroundStopped = false;
      }
    };
    const onPause = (): void => {
      hideBuffering();
      scheduleThumbnailGeneration();
    };
    const onPlaying = (): void => {
      hideBuffering();
      markPlaybackHealthy();
    };
    const onWaiting = (): void => {
      if (disposed || video.paused || video.ended || loadingVisible || !errorBox.hidden)
        return;
      showBuffering(true, '正在缓冲…');
      scheduleStallCheck(2800);
    };
    const onStalled = (): void => {
      if (disposed || video.paused || video.ended || loadingVisible || !errorBox.hidden)
        return;
      showBuffering(true, '正在等待数据…');
      scheduleStallCheck(2400);
    };
    const onSeeking = (): void => {
      if (disposed || loadingVisible || !errorBox.hidden)
        return;
      cancelThumbnailWork();
      showBuffering(true, '正在定位…');
      scheduleStallCheck(3000);
    };
    const onSeeked = (): void => {
      if (disposed)
        return;
      hideBuffering();
      if (video.paused)
        scheduleThumbnailGeneration();
      else
        markPlaybackHealthy();
    };

    stage.addEventListener('click', (event) => {
      if (!(event.target instanceof Element))
        return;
      if (event.target.closest('.video-controls, .video-error, .video-big-play, .video-loading'))
        return;
      if (loadingVisible || !errorBox.hidden)
        return;
      togglePlay();
    });
    bigPlay.addEventListener('click', (event) => {
      event.stopPropagation();
      togglePlay();
    });
    playButton.addEventListener('click', togglePlay);
    muteButton.addEventListener('click', toggleMute);
    fullscreenButton.addEventListener('click', toggleFullscreen);
    systemButton.addEventListener('click', () => postHost('openWithSystem', { path }));
    ffmpegButton.addEventListener('click', () => postHost('openExternal', { url: 'https://ffmpeg.org/download.html' }));
    retryButton.addEventListener('click', retry);

    video.addEventListener('loadedmetadata', () => {
      if (disposed)
        return;
      updateLoadingAfterReady();
    });
    video.addEventListener('canplay', () => {
      if (disposed)
        return;
      updateLoadingAfterReady();
    });
    video.addEventListener('play', updatePlayButton);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', updatePlayButton);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', updatePlayButton);
    video.addEventListener('ended', onPause);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('stalled', onStalled);
    video.addEventListener('seeking', onSeeking);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('timeupdate', updateTimeUi);
    video.addEventListener('timeupdate', () => {
      if (!video.seeking && video.readyState >= 3)
        hideBuffering();
    });
    video.addEventListener('durationchange', updateTimeUi);
    video.addEventListener('progress', updateTimeUi);
    video.addEventListener('volumechange', updateVolumeUi);
    video.addEventListener('ratechange', updateSpeedLabel);
    video.addEventListener('error', onVideoError);

    const seekRatioAt = (clientX: number): number => {
      const rect = seekBar.getBoundingClientRect();
      return rect.width > 0 ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) : 0;
    };
    const applySeekRatio = (ratio: number): void => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      if (duration <= 0)
        return;
      try {
        video.currentTime = ratio * duration;
      } catch {
        // Ignore seek failures for non-seekable streams.
      }
      updateTimeUi();
    };
    seekBar.addEventListener('pointerdown', (event) => {
      if (event.button !== 0)
        return;
      event.preventDefault();
      event.stopPropagation();
      seekDragging = true;
      seekBar.setPointerCapture(event.pointerId);
      const ratio = seekRatioAt(event.clientX);
      applySeekRatio(ratio);
      showSeekPreview(ratio);
    });
    seekBar.addEventListener('pointermove', (event) => {
      const ratio = seekRatioAt(event.clientX);
      showSeekPreview(ratio);
      if (!seekDragging)
        return;
      event.preventDefault();
      applySeekRatio(ratio);
    });
    const endSeekDrag = (event: PointerEvent): void => {
      if (!seekDragging)
        return;
      seekDragging = false;
      if (seekBar.hasPointerCapture(event.pointerId))
        seekBar.releasePointerCapture(event.pointerId);
    };
    seekBar.addEventListener('pointerup', endSeekDrag);
    seekBar.addEventListener('pointercancel', endSeekDrag);
    seekBar.addEventListener('lostpointercapture', () => { seekDragging = false; });
    seekBar.addEventListener('pointerleave', () => {
      if (!seekDragging)
        preview.hidden = true;
    });

    const volumeRatioAt = (clientX: number): number => {
      const rect = volumeBar.getBoundingClientRect();
      return rect.width > 0 ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) : 0;
    };
    const applyVolumeRatio = (ratio: number): void => {
      video.volume = ratio;
      video.muted = ratio <= 0;
      updateVolumeUi();
    };
    volumeBar.addEventListener('pointerdown', (event) => {
      if (event.button !== 0)
        return;
      event.preventDefault();
      event.stopPropagation();
      volumeDragging = true;
      volumeBar.setPointerCapture(event.pointerId);
      applyVolumeRatio(volumeRatioAt(event.clientX));
    });
    volumeBar.addEventListener('pointermove', (event) => {
      if (!volumeDragging)
        return;
      event.preventDefault();
      applyVolumeRatio(volumeRatioAt(event.clientX));
    });
    const endVolumeDrag = (event: PointerEvent): void => {
      if (!volumeDragging)
        return;
      volumeDragging = false;
      if (volumeBar.hasPointerCapture(event.pointerId))
        volumeBar.releasePointerCapture(event.pointerId);
    };
    volumeBar.addEventListener('pointerup', endVolumeDrag);
    volumeBar.addEventListener('pointercancel', endVolumeDrag);
    volumeBar.addEventListener('lostpointercapture', () => { volumeDragging = false; });

    window.addEventListener('keyup', onKeyUp, true);
    cleanups.push(() => window.removeEventListener('keyup', onKeyUp, true));
    window.addEventListener('blur', onWindowBlur);
    cleanups.push(() => window.removeEventListener('blur', onWindowBlur));
    pane.dataset.buffering = '0';
    setPlayerState('loading');
    updatePlayButton();
    updateTimeUi();
    updateSpeedLabel();
    updateVolumeUi();
    updateFullscreenButton();

    const controller: VideoController = {
      focus: () => {
        if (!disposed)
          stage.focus({ preventScroll: true });
      },
      handleKeyDown,
      cancelHold: () => cancelHold(),
      pause: () => {
        if (disposed)
          return;
        cancelThumbnailWork();
        video.pause();
        if (hls) {
          try {
            hls.stopLoad();
          } catch {
            // hls.js may still be in its manifest phase; pause is best-effort.
          }
          hlsBackgroundStopped = true;
        }
      },
      activate: () => {
        if (!disposed)
          scheduleThumbnailGeneration();
      },
      syncFullscreen: updateFullscreenButton,
    };
    this.videoControllers.set(id, controller);
    tab.dispose = () => {
      if (disposed)
        return;
      disposed = true;
      cancelHold();
      resetRecoveryState();
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
        pollTimer = null;
      }
      resetThumbnails();
      destroyHls();
      video.pause();
      video.removeAttribute('src');
      video.load();
      for (const cleanup of cleanups)
        cleanup();
      this.videoControllers.delete(id);
    };

    startSource();
    return tab;
  }

  private localDocumentUrl(dirToken: string | null | undefined, name: string): string {
    return `${WEB_ORIGIN}/doc/${encodeURIComponent(dirToken ?? '')}/${encodeURIComponent(name)}`;
  }

  private createBookTab(
    data: OpenedFile, id: string, name: string, path: string, kind: 'pdf' | 'epub', pane: HTMLElement,
  ): Tab {
    return {
      id,
      path,
      name,
      kind,
      language: kind,
      markdownRich: false,
      wrap: false,
      encoding: 'utf-8',
      bom: false,
      eol: 'crlf',
      encodingLabel: '',
      dirToken: data.dirToken ?? null,
      editor: null,
      pane,
      dirty: false,
      savedDoc: null,
      savedMeta: '',
      book: {
        size: data.size ?? 0,
        mime: data.mime ?? (kind === 'pdf' ? 'application/pdf' : 'application/epub+zip'),
      },
      words: 0,
      chars: 0,
      lines: 0,
    };
  }

  private createPdfTab(data: OpenedFile, id: string, name: string, path: string): Tab {
    const pane = el('div', 'tab-pane book-pane-wrap');
    pane.dataset.tabId = id;
    pane.hidden = true;
    pane.append(el('div', 'book-loading', '正在加载 PDF…'));
    this.editorsEl.append(pane);
    const tab = this.createBookTab(data, id, name, path, 'pdf', pane);

    let disposed = false;
    let objectUrl: string | null = null;
    tab.dispose = () => {
      disposed = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };

    const showError = (message: string) => {
      const error = el('div', 'book-error');
      error.append(el('strong', 'book-error-title', '无法打开 PDF'), el('p', 'book-error-text', message));
      pane.replaceChildren(error);
    };

    void (async () => {
      try {
        const response = await fetch(this.localDocumentUrl(data.dirToken, name));
        if (!response.ok)
          throw new Error(`资源请求失败（${response.status}）`);
        const blob = await response.blob();
        if (disposed)
          return;
        objectUrl = URL.createObjectURL(blob);
        const frame = document.createElement('iframe');
        frame.className = 'pdf-frame';
        frame.title = name;
        frame.src = objectUrl;
        pane.replaceChildren(frame);
      } catch (error) {
        if (!disposed)
          showError(errorMessage(error));
      }
    })();

    return tab;
  }

  private createEpubTab(data: OpenedFile, id: string, name: string, path: string): Tab {
    const pane = el('div', 'tab-pane book-pane-wrap');
    pane.dataset.tabId = id;
    pane.hidden = true;

    const toolbar = el('div', 'book-toolbar');
    const tocButton = el('button', 'book-tool', '目录');
    tocButton.type = 'button';
    tocButton.title = '显示目录';
    const bookmarkButton = el('button', 'book-tool', '书签');
    bookmarkButton.type = 'button';
    bookmarkButton.title = '显示书签';
    const chapterLabel = el('span', 'book-label', '正在加载 EPUB…');
    const progressLabel = el('span', 'epub-progress-label', '—');
    const themeSelect = el('select', 'book-select book-theme-select');
    themeSelect.title = '阅读背景主题';
    for (const [themeId, themeDefinition] of Object.entries(EPUB_THEMES)) {
      const option = document.createElement('option');
      option.value = themeId;
      option.textContent = themeDefinition.label;
      themeSelect.append(option);
    }
    const fontFamilySelect = el('select', 'book-select book-font-select');
    fontFamilySelect.title = '阅读字体';
    for (const [familyId, familyDefinition] of Object.entries(EPUB_FONT_FAMILIES)) {
      const option = document.createElement('option');
      option.value = familyId;
      option.textContent = familyDefinition.label;
      fontFamilySelect.append(option);
    }
    const fontSmaller = el('button', 'book-tool', 'A-');
    fontSmaller.type = 'button';
    fontSmaller.title = '减小字号';
    fontSmaller.setAttribute('aria-label', '减小字号');
    const fontLabel = el('span', 'book-font-size', '100%');
    const fontLarger = el('button', 'book-tool', 'A+');
    fontLarger.type = 'button';
    fontLarger.title = '增大字号';
    fontLarger.setAttribute('aria-label', '增大字号');
    toolbar.append(tocButton, bookmarkButton, chapterLabel, progressLabel, themeSelect, fontFamilySelect, fontSmaller, fontLabel, fontLarger);

    const progressTrack = el('div', 'epub-progress-track');
    const progressFill = el('span', 'epub-progress-fill');
    progressTrack.append(progressFill);

    const body = el('div', 'epub-body');
    const tocPanel = el('div', 'epub-toc');
    tocPanel.hidden = true;
    const bookmarksPanel = el('div', 'epub-toc epub-bookmarks');
    bookmarksPanel.hidden = true;
    bookmarksPanel.append(el('div', 'bookmark-heading', '阅读书签'));
    const addBookmarkButton = el('button', 'bookmark-add', '＋ 添加当前页');
    addBookmarkButton.type = 'button';
    const bookmarkList = el('div', 'bookmark-list');
    bookmarksPanel.append(addBookmarkButton, bookmarkList);

    const stage = el('div', 'epub-stage');
    const reader = el('div', 'epub-reader');
    reader.append(el('div', 'book-loading', '正在加载 EPUB…'));
    const prevPageButton = el('button', 'epub-page-button is-prev');
    prevPageButton.type = 'button';
    prevPageButton.title = '上一页';
    prevPageButton.setAttribute('aria-label', '上一页');
    prevPageButton.append(chevronIcon('left'));
    const nextPageButton = el('button', 'epub-page-button is-next');
    nextPageButton.type = 'button';
    nextPageButton.title = '下一页';
    nextPageButton.setAttribute('aria-label', '下一页');
    nextPageButton.append(chevronIcon('right'));
    stage.append(reader, prevPageButton, nextPageButton);
    body.append(tocPanel, bookmarksPanel, stage);
    pane.append(toolbar, progressTrack, body);
    this.editorsEl.append(pane);
    const tab = this.createBookTab(data, id, name, path, 'epub', pane);

    let fontSize = readEpubFontSize();
    let theme: EpubThemeId = readEpubTheme();
    let fontFamily: EpubFontFamilyId = readEpubFontFamily();
    fontLabel.textContent = `${fontSize}%`;
    themeSelect.value = theme;
    fontFamilySelect.value = fontFamily;
    const bookKey = (path || name).toLowerCase();
    const controls: Array<HTMLButtonElement | HTMLSelectElement> = [
      tocButton, bookmarkButton, themeSelect, fontFamilySelect, fontSmaller, fontLarger, addBookmarkButton, prevPageButton, nextPageButton,
    ];
    for (const control of controls)
      control.disabled = true;

    let disposed = false;
    let loadedBook: Book | null = null;
    tab.dispose = () => {
      disposed = true;
      loadedBook?.destroy();
      loadedBook = null;
      tab.book = undefined;
    };

    const closePanels = () => {
      tocPanel.hidden = true;
      bookmarksPanel.hidden = true;
      tocButton.classList.remove('is-active');
      bookmarkButton.classList.remove('is-active');
    };

    const showError = (message: string) => {
      if (tab.book)
        tab.book.chapter = '打开失败';
      chapterLabel.textContent = '打开失败';
      chapterLabel.title = message;
      for (const control of controls)
        control.disabled = true;
      closePanels();
      progressLabel.textContent = '—';
      progressFill.style.width = '0%';
      const error = el('div', 'book-error');
      error.append(el('strong', 'book-error-title', '无法打开 EPUB'), el('p', 'book-error-text', message));
      reader.replaceChildren(error);
      if (this.activeId === tab.id)
        this.refreshStatus();
    };

    void (async () => {
      try {
        const response = await fetch(this.localDocumentUrl(data.dirToken, name));
        if (!response.ok)
          throw new Error(`资源请求失败（${response.status}）`);
        const book = ePub(await response.arrayBuffer());
        loadedBook = book;
        if (disposed) {
          book.destroy();
          loadedBook = null;
          return;
        }

        const rendition = book.renderTo(reader, {
          width: '100%',
          height: '100%',
          flow: 'paginated',
          spread: 'auto',
          allowScriptedContent: false,
        });
        const spine = book.spine as unknown as { length?: number };
        const spineCount = Math.max(1, spine.length ?? 1);
        const tocEntries: Array<{ label: string; href: string; depth: number }> = [];
        try {
          const navigation = await book.loaded.navigation;
          const collect = (items: NavItem[], depth: number): void => {
            for (const item of items) {
              tocEntries.push({ label: item.label.trim() || item.href, href: item.href, depth });
              if (item.subitems?.length)
                collect(item.subitems, depth + 1);
            }
          };
          collect(navigation.toc ?? [], 0);
        } catch {
          // A missing or malformed navigation document must not prevent reading.
        }

        const hrefBase = (href: string): string => href.split('#')[0].split('/').pop() ?? href;
        const labelForHref = (href: string | undefined): string => {
          if (!href)
            return '';
          const clean = href.split('#')[0];
          const base = hrefBase(clean);
          const match = tocEntries.find((entry) => {
            const entryClean = entry.href.split('#')[0];
            return entryClean === clean || hrefBase(entryClean) === base;
          });
          return match?.label ?? base;
        };
        const clampPercent = (value: number): number => Math.max(0, Math.min(1, value));
        const percentFor = (location: EpubLocation): number => {
          const start = location.start;
          if (location.atEnd)
            return 1;
          if (location.atStart)
            return 0;
          // Without generated locations, epub.js can report a placeholder
          // percentage of 0 even on later pages. Only trust it when real
          // locations exist; otherwise estimate from spine and page progress.
          if (book.locations.length() > 0 && typeof start?.percentage === 'number')
            return clampPercent(start.percentage);
          const index = start?.index ?? 0;
          const page = start?.displayed?.page ?? 1;
          const total = Math.max(1, start?.displayed?.total ?? 1);
          return clampPercent((index + Math.max(0, page - 1) / total) / spineCount);
        };

        const themeStyleKey = 'shiroview-epub-theme';
        const readingCss = (): string => {
          const fontCss = EPUB_FONT_FAMILIES[fontFamily].css;
          return [
            EPUB_THEMES[theme].css,
            fontCss ? `${EPUB_FONT_SELECTORS} { font-family: ${fontCss} !important; }` : '',
          ].filter(Boolean).join('\n');
        };
        const updateReadingStyle = (): void => {
          // epubjs's type declares getContents() as Contents, but at runtime it
          // returns the array of rendered content documents.
          const contents = rendition.getContents() as unknown as Array<{ addStylesheetCss: (css: string, key?: string) => boolean }>;
          for (const content of contents)
            content.addStylesheetCss(readingCss(), themeStyleKey);
        };
        // epub.js's inject() skips registerCss-only themes for initial and new
        // content, so add the selected theme/font CSS explicitly to each view.
        rendition.hooks.content.register((contents: { addStylesheetCss: (css: string, key?: string) => boolean }) => {
          contents.addStylesheetCss(readingCss(), themeStyleKey);
        });
        const applyTheme = (next: EpubThemeId): void => {
          theme = next;
          updateReadingStyle();
        };
        rendition.themes.override('font-size', `${fontSize}%`, true);

        const applyFontSize = (next: number): void => {
          const currentIndex = Math.max(0, EPUB_FONT_SIZES.indexOf(fontSize));
          const targetIndex = Math.max(0, Math.min(EPUB_FONT_SIZES.length - 1, currentIndex + next));
          fontSize = EPUB_FONT_SIZES[targetIndex];
          fontLabel.textContent = `${fontSize}%`;
          rendition.themes.override('font-size', `${fontSize}%`, true);
          fontSmaller.disabled = fontSize <= EPUB_FONT_SIZES[0];
          fontLarger.disabled = fontSize >= EPUB_FONT_SIZES[EPUB_FONT_SIZES.length - 1];
          try {
            localStorage.setItem(EPUB_FONT_KEY, String(fontSize));
          } catch {
            // Persistence is optional.
          }
        };
        fontSmaller.addEventListener('click', () => applyFontSize(-1));
        fontLarger.addEventListener('click', () => applyFontSize(1));
        themeSelect.addEventListener('change', () => {
          const next = themeSelect.value as EpubThemeId;
          if (!(next in EPUB_THEMES))
            return;
          applyTheme(next);
          try {
            localStorage.setItem(EPUB_THEME_KEY, next);
          } catch {
            // Persistence is optional.
          }
        });
        fontFamilySelect.addEventListener('change', () => {
          const next = fontFamilySelect.value as EpubFontFamilyId;
          if (!(next in EPUB_FONT_FAMILIES))
            return;
          fontFamily = next;
          updateReadingStyle();
          try {
            localStorage.setItem(EPUB_FONT_FAMILY_KEY, next);
          } catch {
            // Persistence is optional.
          }
        });

        const settleLayout = (): Promise<void> => new Promise((resolve) => {
          requestAnimationFrame(() => {
            if (stage.clientWidth > 0 && stage.clientHeight > 0)
              rendition.resize(stage.clientWidth, stage.clientHeight);
            resolve();
          });
        });
        const navigateTo = (target: string): void => {
          // resize() clears the current views in epub.js; display only after the
          // re-layout has completed or navigation is silently lost.
          void settleLayout()
            .then(() => rendition.display(target))
            .catch((error) => this.toast(errorMessage(error), 'error', 3000));
        };
        tocButton.addEventListener('click', () => {
          const open = Boolean(tocPanel.hidden);
          closePanels();
          tocPanel.hidden = !open;
          tocButton.classList.toggle('is-active', open);
          void settleLayout();
        });
        bookmarkButton.addEventListener('click', () => {
          const open = Boolean(bookmarksPanel.hidden);
          closePanels();
          bookmarksPanel.hidden = !open;
          bookmarkButton.classList.toggle('is-active', open);
          if (open)
            renderBookmarks();
          void settleLayout();
        });

        for (const entry of tocEntries) {
          const button = el('button', 'book-toc-item', entry.label);
          button.type = 'button';
          button.title = entry.label;
          button.style.paddingLeft = `${12 + entry.depth * 14}px`;
          button.addEventListener('click', () => {
            closePanels();
            navigateTo(entry.href);
          });
          tocPanel.append(button);
        }
        if (tocEntries.length === 0)
          tocPanel.append(el('div', 'book-toc-empty', '这本书没有可用目录。'));

        let currentLocation: { cfi: string; chapter: string; percent: number } | null = null;
        let bookmarks: EpubBookmark[] = [];
        const bookmarkMap = readLocalObject<EpubBookmark[]>(EPUB_BOOKMARKS_KEY);
        if (Array.isArray(bookmarkMap[bookKey]))
          bookmarks = bookmarkMap[bookKey].filter((item) => item && typeof item.cfi === 'string');
        const persistBookmarks = (): void => {
          const map = readLocalObject<EpubBookmark[]>(EPUB_BOOKMARKS_KEY);
          map[bookKey] = bookmarks;
          writeLocalObject(EPUB_BOOKMARKS_KEY, map);
        };
        const saveProgress = (location: { cfi: string; chapter: string; percent: number }): void => {
          const map = readLocalObject<EpubProgress>(EPUB_PROGRESS_KEY);
          map[bookKey] = { ...location, updatedAt: Date.now() };
          writeLocalObject(EPUB_PROGRESS_KEY, map);
        };
        const closeBookmarkPanel = (): void => {
          bookmarksPanel.hidden = true;
          bookmarkButton.classList.remove('is-active');
        };
        const renderBookmarks = (): void => {
          bookmarkButton.textContent = bookmarks.length > 0 ? `书签 ${bookmarks.length}` : '书签';
          bookmarkList.replaceChildren();
          if (bookmarks.length === 0) {
            bookmarkList.append(el('div', 'bookmark-empty', '还没有书签。翻到想记住的页面后点击“添加当前页”。'));
            return;
          }
          for (const bookmark of bookmarks) {
            const row = el('div', 'bookmark-row');
            const jump = el('button', 'bookmark-jump');
            jump.type = 'button';
            jump.title = bookmark.chapter || '书签';
            jump.append(
              el('span', 'bookmark-label', bookmark.chapter || '书签'),
              el('span', 'bookmark-percent', `${Math.round(clampPercent(bookmark.percent) * 100)}%`),
            );
            jump.addEventListener('click', () => {
              closeBookmarkPanel();
              navigateTo(bookmark.cfi);
            });
            const remove = el('button', 'bookmark-remove', '×');
            remove.type = 'button';
            remove.title = '删除书签';
            remove.setAttribute('aria-label', '删除书签');
            remove.addEventListener('click', (event) => {
              event.stopPropagation();
              bookmarks = bookmarks.filter((item) => item.cfi !== bookmark.cfi);
              persistBookmarks();
              renderBookmarks();
            });
            row.append(jump, remove);
            bookmarkList.append(row);
          }
        };
        renderBookmarks();

        addBookmarkButton.addEventListener('click', () => {
          const location = currentLocation;
          if (!location)
            return;
          if (bookmarks.some((bookmark) => bookmark.cfi === location.cfi)) {
            this.toast('当前页已有书签。', 'info', 1600);
            return;
          }
          bookmarks.push({
            cfi: location.cfi,
            chapter: location.chapter || '书签',
            percent: location.percent,
            createdAt: Date.now(),
          });
          persistBookmarks();
          renderBookmarks();
          this.toast('已添加书签。', 'success', 1600);
        });

        const updateLocation = (location: EpubLocation): void => {
          const start = location.start;
          const href = start?.href;
          const chapter = labelForHref(href);
          const cfi = start?.cfi;
          const percent = percentFor(location);
          const percentText = `${Math.round(percent * 100)}%`;
          progressLabel.textContent = percentText;
          progressFill.style.width = percentText;
          if (chapter) {
            chapterLabel.textContent = chapter;
            chapterLabel.title = chapter;
          }
          if (cfi)
            currentLocation = { cfi, chapter: chapter || '书签', percent };
          prevPageButton.disabled = Boolean(location.atStart);
          nextPageButton.disabled = Boolean(location.atEnd);
          addBookmarkButton.disabled = !currentLocation;
          if (tab.book) {
            tab.book.chapter = chapter || tab.book.chapter;
            if (this.activeId === tab.id)
              this.refreshStatus();
          }
          if (currentLocation)
            saveProgress(currentLocation);
        };
        rendition.on('relocated', (location: EpubLocation) => updateLocation(location));

        const turnPage = (direction: number): void => {
          if ((direction < 0 && prevPageButton.disabled) || (direction > 0 && nextPageButton.disabled))
            return;
          const action = direction < 0 ? rendition.prev() : rendition.next();
          void action.catch(() => {});
        };
        prevPageButton.addEventListener('click', () => turnPage(-1));
        nextPageButton.addEventListener('click', () => turnPage(1));
        const handlePageKey = (event: KeyboardEvent): void => {
          if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey)
            return;
          const target = event.target as HTMLElement | null;
          if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable))
            return;
          const key = event.key;
          if (key === 'ArrowLeft' || key === 'PageUp' || (key === ' ' && event.shiftKey)) {
            event.preventDefault();
            turnPage(-1);
          } else if (key === 'ArrowRight' || key === 'PageDown' || key === ' ') {
            event.preventDefault();
            turnPage(1);
          }
        };
        // epub.js forwards content keydown events from passive listeners, where
        // preventDefault() is not allowed. Listen directly with passive: false.
        rendition.hooks.content.register((contents: { document: Document }) => {
          contents.document.addEventListener('keydown', handlePageKey, { passive: false });
        });

        const savedProgress = readLocalObject<EpubProgress>(EPUB_PROGRESS_KEY)[bookKey];
        const initialTarget = savedProgress && typeof savedProgress.cfi === 'string' ? savedProgress.cfi : undefined;
        try {
          await rendition.display(initialTarget);
        } catch (error) {
          if (!initialTarget)
            throw error;
          await rendition.display();
        }
        if (disposed) {
          book.destroy();
          loadedBook = null;
          return;
        }
        reader.querySelector('.book-loading')?.remove();
        tocButton.disabled = tocEntries.length === 0;
        bookmarkButton.disabled = false;
        themeSelect.disabled = false;
        fontFamilySelect.disabled = false;
        fontSmaller.disabled = fontSize <= EPUB_FONT_SIZES[0];
        fontLarger.disabled = fontSize >= EPUB_FONT_SIZES[EPUB_FONT_SIZES.length - 1];
        addBookmarkButton.disabled = !currentLocation;
        if (!currentLocation) {
          try {
            rendition.reportLocation();
          } catch {
            // The relocated event remains the fallback.
          }
        }
      } catch (error) {
        if (!disposed) {
          loadedBook?.destroy();
          loadedBook = null;
          showError(errorMessage(error));
        }
      }
    })();

    return tab;
  }

  private async openPath(path: string, focus = true, replaceTab?: Tab): Promise<Tab | null> {
    const lower = path.toLowerCase();
    const existing = this.tabs.find((tab) => tab.path && tab.path.toLowerCase() === lower);
    if (existing) {
      this.switchTab(existing.id, focus);
      return existing;
    }

    let data: OpenedFile;
    try {
      data = await callHost<OpenedFile>('openPath', { path });
    } catch (error) {
      this.handleOpenError(error, path);
      return null;
    }

    let tab: Tab;
    if (data.kind === 'image')
      tab = this.createImageTab(data, data.id, data.name, data.path);
    else if (data.kind === 'pdf')
      tab = this.createPdfTab(data, data.id, data.name, data.path);
    else if (data.kind === 'epub')
      tab = this.createEpubTab(data, data.id, data.name, data.path);
    else if (data.kind === 'video')
      tab = this.createVideoTab(data, data.id, data.name, data.path);
    else
      tab = this.createTextTab(data, data.id, data.name, data.path);
    if (replaceTab && this.tabs.includes(replaceTab)) {
      const replacementIndex = this.tabs.indexOf(replaceTab);
      const preserveFullscreen = this.videoFullscreenTabId === replaceTab.id;
      this.releaseTab(replaceTab);
      this.tabs.splice(replacementIndex, 0, tab);
      if (preserveFullscreen) {
        if (tab.kind === 'video') {
          this.videoFullscreenTabId = tab.id;
          for (const controller of this.videoControllers.values())
            controller.syncFullscreen();
        } else {
          this.videoFullscreenTabId = null;
          document.documentElement.dataset.videoFullscreen = '';
          for (const controller of this.videoControllers.values())
            controller.syncFullscreen();
          void callHost<{ fullscreen: boolean }>('setFullscreen', { fullscreen: false }).catch(() => {});
        }
      }
    } else {
      this.tabs.push(tab);
    }
    this.addRecent(data.path, data.name);
    this.updateLayoutVisibility();
    this.switchTab(tab.id, focus);
    return tab;
  }

  private handleOpenError(error: unknown, path: string): void {
    if (error instanceof HostError) {
      if (error.code === 'not_found') {
        this.removeRecent(path);
        this.toast(error.message || '找不到文件。', 'error', 3000);
        return;
      }
      if (error.code === 'unsupported' || error.code === 'binary') {
        void this.showUnsupportedDialog(error, path);
        return;
      }
    }
    void this.showErrorModal('无法打开文件', errorMessage(error), path);
  }

  private async showUnsupportedDialog(error: HostError, path: string): Promise<void> {
    const body = el('div', 'modal-message');
    body.append(el('p', 'modal-lead', error.message));
    body.append(el('div', 'modal-detail', error.path || path));
    const choice = await this.showModal({
      title: '暂时无法预览此文件',
      body,
      buttons: [
        { id: 'open', label: '用系统默认程序打开', kind: 'primary' },
        { id: 'cancel', label: '取消' },
      ],
      initialFocus: 'cancel',
    });
    if (choice === 'open')
      postHost('openWithSystem', { path: error.path || path });
  }

  private newUntitled(kind: 'markdown' | 'text'): void {
    const extension = kind === 'markdown' ? '.md' : '.txt';
    const names = new Set(this.tabs.filter((tab) => !tab.path).map((tab) => tab.name));
    let ordinal = 1;
    let name = `未命名${extension}`;
    while (names.has(name)) {
      ordinal++;
      name = `未命名-${ordinal}${extension}`;
    }
    const id = `untitled-${++this.untitledCounter}`;
    const tab = this.createTextTab(
      {
        id,
        path: '',
        name,
        kind: kind === 'markdown' ? 'markdown' : 'text',
        content: '',
        size: 0,
        encoding: 'utf-8',
        bom: false,
        eol: 'crlf',
        encodingLabel: 'UTF-8',
      },
      id,
      name,
      null,
    );
    tab.encodingLabel = 'UTF-8';
    this.tabs.push(tab);
    this.updateLayoutVisibility();
    this.switchTab(tab.id);
    requestAnimationFrame(() => tab.editor?.focus());
  }

  private switchTab(id: string, focus = true): void {
    const tab = this.tabs.find((item) => item.id === id);
    if (!tab)
      return;
    const previous = this.tabs.find((item) => item.id === this.activeId);
    if (previous && previous.id !== id) {
      if (previous.kind === 'video') {
        this.videoControllers.get(previous.id)?.cancelHold();
        this.videoControllers.get(previous.id)?.pause();
      }
      if (this.videoFullscreenTabId === previous.id)
        void this.setVideoFullscreen(previous, false);
    }
    const changed = this.activeId !== id;
    this.activeId = id;
    for (const item of this.tabs)
      item.pane.hidden = item.id !== id;
    if (tab.kind === 'video')
      this.videoControllers.get(tab.id)?.activate();
    if (changed)
      this.renderTabs();
    else
      this.updateTabVisual(tab);
    this.tabbar.hidden = false;
    this.editorsEl.hidden = false;
    this.welcomeEl.hidden = true;
    tab.editor?.measure();
    this.updateFilePanelVisibility();
    void this.refreshFileList();
    this.updateOutlineVisibility();
    if (this.outlineOpen)
      this.refreshOutline();
    this.refreshStatus();
    this.updateWindowTitle();
    this.renderTitlebarDoc();
    if (focus) {
      requestAnimationFrame(() => {
        if (this.activeId !== tab.id || this.modalOpen)
          return;
        if (tab.kind === 'video')
          this.videoControllers.get(tab.id)?.focus();
        else if (tab.editor)
          this.focusActiveEditor();
      });
    }
    this.closePopup(false);
  }

  private async closeActiveTab(): Promise<void> {
    if (!this.activeId)
      return;
    await this.closeTab(this.activeId);
  }

  private async closeTab(id: string): Promise<void> {
    const tab = this.tabs.find((item) => item.id === id);
    if (!tab)
      return;
    if (tab.dirty) {
      const choice = await this.promptUnsaved(tab);
      if (choice === 'cancel')
        return;
      if (choice === 'save') {
        const saved = await this.saveTab(tab, false);
        if (!saved)
          return;
      }
    }
    this.destroyTab(tab);
  }

  private releaseTab(tab: Tab): void {
    const index = this.tabs.indexOf(tab);
    if (index < 0)
      return;
    const statsTimer = this.statsTimers.get(tab.id);
    if (statsTimer) {
      window.clearTimeout(statsTimer);
      this.statsTimers.delete(tab.id);
    }
    if (tab.id === this.activeId && this.outlineTimer) {
      window.clearTimeout(this.outlineTimer);
      this.outlineTimer = null;
    }
    tab.dispose?.();
    tab.dispose = undefined;
    tab.editor?.destroy();
    tab.editor = null;
    tab.pane.remove();
    this.tabs.splice(index, 1);
  }

  private destroyTab(tab: Tab): void {
    const index = this.tabs.indexOf(tab);
    if (index < 0)
      return;
    const wasActive = tab.id === this.activeId;
    if (this.videoFullscreenTabId === tab.id) {
      this.videoFullscreenTabId = null;
      document.documentElement.dataset.videoFullscreen = '';
      for (const controller of this.videoControllers.values())
        controller.syncFullscreen();
      void callHost<{ fullscreen: boolean }>('setFullscreen', { fullscreen: false }).catch(() => {});
    }
    this.releaseTab(tab);
    if (wasActive) {
      this.activeId = null;
      const next = this.tabs[index] ?? this.tabs[index - 1] ?? null;
      if (next) {
        this.switchTab(next.id);
      } else {
        this.updateLayoutVisibility();
        this.outlinePanel.hidden = true;
        this.refreshStatus();
        this.updateWindowTitle();
        this.renderTitlebarDoc();
      }
    } else {
      this.renderTabs();
    }
  }

  private async promptUnsaved(tab: Tab): Promise<'save' | 'discard' | 'cancel'> {
    const body = el('div', 'modal-message');
    body.append(el('p', 'modal-lead', `“${tab.name}”有未保存的更改。`));
    body.append(el('p', 'modal-subtle', '如果现在关闭，这些更改将会丢失。'));
    return await this.showModal({
      title: '保存更改？',
      body,
      buttons: [
        { id: 'save', label: '保存', kind: 'primary' },
        { id: 'discard', label: '不保存', kind: 'danger' },
        { id: 'cancel', label: '取消' },
      ],
      initialFocus: 'save',
    }) as 'save' | 'discard' | 'cancel';
  }

  private async requestAppClose(): Promise<void> {
    if (this.closing)
      return;
    this.closing = true;
    try {
      this.closePopup(false);
      const dirty = this.tabs.filter((tab) => tab.dirty);
      if (dirty.length === 0) {
        postHost('closeWindow');
        return;
      }
      let choice: string;
      if (dirty.length === 1) {
        const tab = dirty[0];
        const body = el('div', 'modal-message');
        body.append(el('p', 'modal-lead', `“${tab.name}”有未保存的更改。`));
        body.append(el('p', 'modal-subtle', '退出前是否保存？'));
        choice = await this.showModal({
          title: '保存更改？',
          body,
          buttons: [
            { id: 'save', label: '保存', kind: 'primary' },
            { id: 'discard', label: '不保存', kind: 'danger' },
            { id: 'cancel', label: '取消' },
          ],
          initialFocus: 'save',
        });
      } else {
        const body = el('div', 'modal-message');
        body.append(el('p', 'modal-lead', `有 ${dirty.length} 个文件尚未保存。`));
        const list = el('div', 'modal-file-list');
        for (const tab of dirty)
          list.append(el('div', 'modal-file-row', tab.name));
        body.append(list);
        body.append(el('p', 'modal-subtle', '退出前是否全部保存？'));
        choice = await this.showModal({
          title: '有文件尚未保存',
          body,
          buttons: [
            { id: 'save', label: '全部保存', kind: 'primary' },
            { id: 'discard', label: '全部不保存', kind: 'danger' },
            { id: 'cancel', label: '取消' },
          ],
          initialFocus: 'save',
        });
      }
      if (choice === 'cancel') {
        postHost('closeCancelled');
        return;
      }
      if (choice === 'save') {
        for (const tab of dirty) {
          const saved = await this.saveTab(tab, false);
          if (!saved) {
            postHost('closeCancelled');
            return;
          }
        }
      }
      postHost('closeWindow');
    } finally {
      this.closing = false;
    }
  }

  private async handleHostEvent(event: HostEvent): Promise<void> {
    if (event.type === 'init') {
      this.maximized = event.maximized;
      this.updateMaxButton();
      const message = event as InitMessage;
      for (const path of message.files)
        await this.openPath(path);
      this.refreshStatus();
      this.updateWindowTitle();
      this.renderTitlebarDoc();
      this.focusActiveEditor();
    } else if (event.type === 'windowState') {
      this.maximized = event.maximized;
      this.updateMaxButton();
      this.clearResizeHint();
    } else if (event.type === 'requestClose') {
      await this.requestAppClose();
    }
  }

  private async openDialog(): Promise<void> {
    try {
      const result = await callHost<{ paths: string[] }>('openDialog');
      for (const path of result.paths ?? [])
        await this.openPath(path);
    } catch (error) {
      this.toast(errorMessage(error), 'error', 3200);
    }
  }

  private async saveActive(saveAs: boolean): Promise<void> {
    const tab = this.activeTab();
    if (!tab?.editor)
      return;
    if (!saveAs && !tab.dirty)
      return;
    await this.saveTab(tab, saveAs);
  }

  private async saveTab(tab: Tab, saveAs: boolean): Promise<boolean> {
    if (!tab.editor)
      return false;
    if (!saveAs && !tab.dirty)
      return true;
    let targetPath = tab.path;
    if (saveAs || !targetPath) {
      try {
        const chosen = await callHost<{ path: string }>('chooseSavePath', {
          defaultName: tab.path ? pathBaseName(tab.path) : tab.name,
          currentPath: tab.path ?? '',
        });
        if (!chosen.path)
          return false;
        targetPath = chosen.path;
      } catch (error) {
        await this.showErrorModal('无法保存文件', errorMessage(error));
        return false;
      }
    }
    return await this.writeTab(tab, targetPath, true);
  }

  private async writeTab(tab: Tab, targetPath: string, allowEncodingRetry: boolean): Promise<boolean> {
    if (!tab.editor)
      return false;
    const editor = tab.editor;
    const docAtSave = editor.view.state.doc;
    const metaAtSave = metaKey(tab);
    const encodingAtSave = tab.encoding;
    const bomAtSave = tab.bom;
    const eolAtSave = tab.eol;
    const content = docAtSave.toString();

    try {
      const result = await callHost<{ path: string; size: number; dirToken?: string; encodingLabel?: string }>('saveFile', {
        id: tab.id,
        path: targetPath,
        content,
        encoding: encodingAtSave,
        bom: bomAtSave,
        eol: eolAtSave,
      });
      const previousPath = tab.path;
      const pathChanged = previousPath !== result.path;
      if (pathChanged) {
        tab.path = result.path;
        tab.name = pathBaseName(result.path);
        this.applyLanguageFromPath(tab, result.path);
        this.addRecent(result.path, tab.name);
      }
      if (result.dirToken)
        tab.dirToken = result.dirToken;
      if (!pathChanged && result.path !== targetPath)
        tab.path = result.path;
      if (pathChanged && tab.language === 'html' && tab.htmlPreview)
        this.renderHtmlPreview(tab);
      tab.savedDoc = docAtSave;
      tab.savedMeta = metaAtSave;
      tab.encodingLabel = result.encodingLabel ?? encodingLabel(encodingAtSave, bomAtSave);
      this.recomputeDirty(tab);
      this.updateTabVisual(tab);
      if (pathChanged)
        this.renderTabs();
      if (tab.id === this.activeId) {
        this.updateWindowTitle();
        this.refreshStatus();
        this.renderTitlebarDoc();
        if (this.outlineOpen)
          this.refreshOutline();
      }
      this.toast(`已保存 ${tab.name}`, 'success', 1800);
      return true;
    } catch (error) {
      if (error instanceof HostError && error.code === 'encoding' && allowEncodingRetry) {
        const choice = await this.showModal({
          title: '无法以当前编码保存',
          body: error.message,
          buttons: [
            { id: 'utf8', label: '改用 UTF-8 保存', kind: 'primary' },
            { id: 'cancel', label: '取消' },
          ],
          initialFocus: 'utf8',
        });
        if (choice === 'utf8') {
          tab.encoding = 'utf-8';
          tab.bom = false;
          tab.encodingLabel = 'UTF-8';
          this.recomputeDirty(tab);
          this.refreshStatus();
          return await this.writeTab(tab, targetPath, false);
        }
        return false;
      }
      await this.showErrorModal('保存失败', errorMessage(error), targetPath);
      return false;
    }
  }

  private applyLanguageFromPath(tab: Tab, path: string): void {
    const language = detectLanguage(pathBaseName(path));
    if (language === tab.language)
      return;
    tab.language = language;
    tab.kind = language === 'markdown' ? 'markdown' : 'text';
    tab.htmlPreview = false;
    tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame')?.remove();
    const editorHost = tab.pane.querySelector<HTMLElement>('.editor-host');
    if (editorHost)
      editorHost.hidden = false;
    if (tab.editor) {
      tab.editor.setLanguage(language);
      if (language === 'markdown') {
        tab.markdownRich = true;
        tab.editor.setMarkdownRich(true);
      } else {
        tab.markdownRich = false;
        if (language === 'html')
          this.setHtmlPreviewMode(tab, true, false);
      }
    }
  }

  private setMarkdownMode(tab: Tab, rich: boolean): void {
    if (!tab.editor || tab.language !== 'markdown' || tab.markdownRich === rich)
      return;
    tab.markdownRich = rich;
    tab.editor.setMarkdownRich(rich);
    this.refreshStatus();
    this.updateOutlineVisibility();
    if (this.outlineOpen)
      this.refreshOutline();
    tab.editor.focus();
  }

  private htmlPreviewHref(tab: Tab): string | null {
    if (!tab.dirToken)
      return null;
    return `${HTML_PREVIEW_ORIGIN}/doc/${encodeURIComponent(tab.dirToken)}/${encodeURIComponent(tab.name)}`;
  }

  private buildHtmlPreviewDocument(tab: Tab, source: string): string {
    let html = source;
    const baseHref = this.htmlPreviewHref(tab);
    if (baseHref) {
      let resolvedBase: string | null = baseHref;
      if (/<base\b/i.test(html)) {
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        const existingBase = parsed.querySelector('base[href]');
        const existingHref = existingBase?.getAttribute('href')?.trim() ?? '';
        if (existingHref && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(existingHref)) {
          // Keep an authored absolute base (for example a remote docs base).
          resolvedBase = null;
        } else if (existingBase) {
          try {
            // A relative base (such as a saved page's `<base href=".">`) must be
            // resolved against the file location, not the srcdoc parent URL.
            resolvedBase = new URL(existingHref || '.', baseHref).href;
          } catch {
            resolvedBase = baseHref;
          }
        }
      }
      if (resolvedBase) {
        const href = resolvedBase.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
        const baseTag = `<base href="${href}">`;
        const head = /<head\b[^>]*>/i.exec(html);
        const root = /<html\b[^>]*>/i.exec(html);
        if (head) {
          const at = head.index + head[0].length;
          html = `${html.slice(0, at)}${baseTag}${html.slice(at)}`;
        } else if (root) {
          const at = root.index + root[0].length;
          html = `${html.slice(0, at)}<head>${baseTag}</head>${html.slice(at)}`;
        } else {
          let at = 0;
          const declaration = /^\s*<\?xml[^>]*\?>/i.exec(html);
          if (declaration)
            at = declaration[0].length;
          const doctype = /^\s*<!doctype[^>]*>/i.exec(html.slice(at));
          if (doctype)
            at += doctype[0].length;
          html = at > 0
            ? `${html.slice(0, at)}<head>${baseTag}</head>${html.slice(at)}`
            : `<head>${baseTag}</head>${html}`;
        }
      }
    }
    return html + HTML_PREVIEW_BRIDGE;
  }

  private renderHtmlPreview(tab: Tab): void {
    if (!tab.editor)
      return;
    let frame = tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame');
    const created = !frame;
    if (!frame) {
      frame = document.createElement('iframe');
      frame.className = 'html-preview-frame';
      frame.title = `${tab.name} 预览`;
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    }
    const target = frame;
    target.dataset.previewReady = 'pending';
    target.onload = () => {
      if (target.dataset.previewReady !== 'pending' || !target.isConnected)
        return;
      target.dataset.previewReady = 'sent';
      const editor = tab.editor;
      if (!editor || !tab.htmlPreview)
        return;
      const html = this.buildHtmlPreviewDocument(tab, editor.view.state.doc.toString());
      target.contentWindow?.postMessage({ type: HTML_PREVIEW_RENDER, html }, HTML_PREVIEW_ORIGIN);
    };
    target.src = `${HTML_PREVIEW_ORIGIN}/frame?render=${++this.htmlPreviewRenders}`;
    if (created)
      tab.pane.append(target);
  }

  private setHtmlPreviewMode(tab: Tab, preview: boolean, focus = true): void {
    if (!tab.editor || tab.language !== 'html' || Boolean(tab.htmlPreview) === preview)
      return;
    const editorHost = tab.pane.querySelector<HTMLElement>('.editor-host');
    tab.htmlPreview = preview;
    if (preview) {
      if (editorHost)
        editorHost.hidden = true;
      this.renderHtmlPreview(tab);
    } else {
      tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame')?.remove();
      if (editorHost)
        editorHost.hidden = false;
    }
    if (tab.id === this.activeId)
      this.refreshStatus();
    if (focus) {
      if (preview)
        tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame')?.focus();
      else
        tab.editor.focus();
    }
  }

  private togglePreviewMode(): void {
    const tab = this.activeTab();
    if (!tab?.editor || (tab.language !== 'markdown' && tab.language !== 'html')) {
      this.toast('当前文件没有可切换的预览模式。', 'info', 1800);
      return;
    }
    if (tab.language === 'markdown')
      this.setMarkdownMode(tab, !tab.markdownRich);
    else
      this.setHtmlPreviewMode(tab, !tab.htmlPreview);
  }

  private toggleWrap(): void {
    const tab = this.activeTab();
    if (!tab?.editor)
      return;
    tab.wrap = !tab.wrap;
    tab.editor.setWrap(tab.wrap);
    this.refreshStatus();
    this.focusActiveEditor();
  }

  private toggleOutline(): void {
    const tab = this.activeTab();
    if (!tab || tab.language !== 'markdown') {
      this.toast('当前文件没有可显示的大纲。', 'info', 1800);
      return;
    }
    this.outlineOpen = !this.outlineOpen;
    try {
      localStorage.setItem(OUTLINE_KEY, this.outlineOpen ? '1' : '0');
    } catch {
      // ignore
    }
    this.updateOutlineVisibility();
    if (this.outlineOpen)
      this.refreshOutline();
    this.refreshStatus();
    tab.editor?.focus();
  }

  private updateOutlineVisibility(): void {
    const tab = this.activeTab();
    const visible = this.outlineOpen && tab?.language === 'markdown';
    this.outlinePanel.hidden = !visible;
    if (visible)
      this.refreshOutline();
  }

  private refreshOutline(): void {
    const tab = this.activeTab();
    if (!tab || tab.language !== 'markdown' || !tab.editor || !this.outlineOpen)
      return;
    const headings = extractHeadings(tab.editor.view.state.doc.toString());
    this.outlineList.replaceChildren();
    if (headings.length === 0) {
      this.outlineList.append(el('div', 'outline-empty', '暂无标题'));
      return;
    }
    for (const heading of headings) {
      const button = el('button', `outline-item outline-level-${heading.level}`, heading.label);
      button.type = 'button';
      button.dataset.line = String(heading.line);
      button.dataset.from = String(heading.from);
      button.title = heading.label;
      button.addEventListener('click', () => this.jumpToHeading(tab, heading));
      this.outlineList.append(button);
    }
    this.updateOutlineActive();
  }

  private jumpToHeading(tab: Tab, heading: HeadingEntry): void {
    if (!tab.editor)
      return;
    const view = tab.editor.view;
    const line = view.state.doc.line(Math.min(heading.line, view.state.doc.lines));
    const position = Math.min(heading.from, line.to);
    view.dispatch({
      selection: { anchor: position },
      effects: EditorView.scrollIntoView(position, { y: 'start', yMargin: 36 }),
    });
    view.focus();
    this.updateOutlineActive();
  }

  private updateOutlineActive(): void {
    const tab = this.activeTab();
    if (!tab?.editor || !this.outlineOpen)
      return;
    const line = tab.editor.view.state.doc.lineAt(tab.editor.view.state.selection.main.head).number;
    let activeLine = -1;
    for (const item of Array.from(this.outlineList.querySelectorAll<HTMLElement>('.outline-item'))) {
      const headingLine = Number(item.dataset.line || 0);
      if (headingLine <= line)
        activeLine = headingLine;
    }
    for (const item of Array.from(this.outlineList.querySelectorAll<HTMLElement>('.outline-item'))) {
      item.classList.toggle('is-active', Number(item.dataset.line || 0) === activeLine);
    }
  }

  private refreshStatus(): void {
    this.statusLeft.replaceChildren();
    this.statusRight.replaceChildren();
    const tab = this.activeTab();
    if (!tab) {
      this.statusLeft.append(el('span', 'status-muted', '就绪'));
      this.statusRight.append(el('span', 'status-muted', `ShiroView ${APP_VERSION}`));
      return;
    }

    if ((tab.kind === 'pdf' || tab.kind === 'epub') && tab.book) {
      this.statusLeft.append(el('span', 'status-mode-label', tab.kind === 'pdf' ? 'PDF 阅读' : 'EPUB 阅读'));
      if (tab.book.chapter)
        this.statusLeft.append(el('span', 'status-cursor', tab.book.chapter));
      this.statusRight.append(el('span', 'status-stat', formatBytes(tab.book.size)));
      const language = el('span', 'status-language', languageLabel(tab.language));
      language.style.color = languageColor(tab.language);
      this.statusRight.append(language);
      this.statusRight.append(el('span', 'status-muted', tab.book.mime));
      return;
    }

    if (tab.kind === 'image' && tab.image) {
      this.statusLeft.append(el('span', 'status-mode-label', '图片预览'));
      if (tab.image.playlist.length > 1)
        this.statusLeft.append(el('span', 'status-cursor', `${tab.image.index + 1} / ${tab.image.playlist.length}`));
      const dimensions = tab.image.width > 0
        ? `${tab.image.width} × ${tab.image.height}`
        : '读取尺寸…';
      this.statusLeft.append(el('span', 'status-cursor', dimensions));
      this.statusRight.append(el('span', 'status-stat', formatBytes(tab.image.size)));
      this.statusRight.append(el('span', 'status-language', '图片'));
      this.statusRight.append(el('span', 'status-muted', tab.image.mime));
      return;
    }

    if (tab.kind === 'video' && tab.video) {
      this.statusLeft.append(el('span', 'status-mode-label', '视频播放'));
      if (tab.video.playlist.length > 1)
        this.statusLeft.append(el('span', 'status-cursor', `${tab.video.index + 1} / ${tab.video.playlist.length}`));
      this.statusRight.append(el('span', 'status-stat', formatBytes(tab.video.size)));
      const language = el('span', 'status-language', languageLabel(tab.language));
      language.style.color = languageColor(tab.language);
      this.statusRight.append(language);
      this.statusRight.append(el('span', 'status-muted', tab.video.mime));
      return;
    }

    if (tab.language === 'markdown' || tab.language === 'html')
      this.statusLeft.append(this.buildModeSwitch(tab));

    if (tab.editor) {
      const view = tab.editor.view;
      const selection = view.state.selection.main;
      const line = view.state.doc.lineAt(selection.head);
      const column = selection.head - line.from + 1;
      const selected = view.state.selection.ranges.reduce((total, range) => total + (range.to - range.from), 0);
      let cursorText = `行 ${line.number}，列 ${column}`;
      if (selected > 0)
        cursorText += ` · 已选 ${selected.toLocaleString()}`;
      this.statusLeft.append(el('span', 'status-cursor', cursorText));
    }

    const statText = tab.language === 'markdown'
      ? `${tab.words.toLocaleString()} 字`
      : `${tab.chars.toLocaleString()} 字符`;
    const stat = el('span', 'status-stat', statText);
    stat.title = `${tab.lines.toLocaleString()} 行`;
    this.statusRight.append(stat);

    const language = el('span', 'status-language', languageLabel(tab.language));
    language.style.color = languageColor(tab.language);
    this.statusRight.append(language);

    if (tab.editor) {
      const encoding = el('button', 'status-button', tab.encodingLabel);
      encoding.type = 'button';
      encoding.title = '文件编码';
      encoding.addEventListener('click', (event) => {
        event.stopPropagation();
        this.openEncodingMenu(tab, encoding);
      });
      this.statusRight.append(encoding);

      const eol = el('button', 'status-button', tab.eol.toUpperCase());
      eol.type = 'button';
      eol.title = '换行符';
      eol.addEventListener('click', (event) => {
        event.stopPropagation();
        this.openEolMenu(tab, eol);
      });
      this.statusRight.append(eol);
    }

    if (tab.language === 'markdown') {
      const outline = el('button', `status-button status-outline${this.outlineOpen ? ' is-active' : ''}`);
      outline.type = 'button';
      outline.title = '显示或隐藏大纲 (Ctrl+Shift+O)';
      outline.innerHTML = `${svgIcon('outline', 13)}<span>大纲</span>`;
      outline.addEventListener('click', () => this.toggleOutline());
      this.statusRight.append(outline);
    }
  }

  private buildModeSwitch(tab: Tab): HTMLElement {
    const group = el('div', 'mode-switch');
    group.setAttribute('role', 'group');
    if (tab.language === 'html') {
      group.title = 'HTML 预览模式 (Ctrl+Shift+M)';
      const preview = el('button', `mode-button${tab.htmlPreview ? ' is-active' : ''}`, '预览');
      preview.type = 'button';
      preview.setAttribute('aria-pressed', String(Boolean(tab.htmlPreview)));
      preview.addEventListener('click', () => this.setHtmlPreviewMode(tab, true));
      const source = el('button', `mode-button${tab.htmlPreview ? '' : ' is-active'}`, '源码');
      source.type = 'button';
      source.setAttribute('aria-pressed', String(!tab.htmlPreview));
      source.addEventListener('click', () => this.setHtmlPreviewMode(tab, false));
      group.append(preview, source);
      return group;
    }
    group.title = 'Markdown 编辑模式 (Ctrl+Shift+M)';
    const rich = el('button', `mode-button${tab.markdownRich ? ' is-active' : ''}`, '实时预览');
    rich.type = 'button';
    rich.setAttribute('aria-pressed', String(tab.markdownRich));
    rich.addEventListener('click', () => this.setMarkdownMode(tab, true));
    const source = el('button', `mode-button${!tab.markdownRich ? ' is-active' : ''}`, '源码');
    source.type = 'button';
    source.setAttribute('aria-pressed', String(!tab.markdownRich));
    source.addEventListener('click', () => this.setMarkdownMode(tab, false));
    group.append(rich, source);
    return group;
  }

  private setEncoding(tab: Tab, encoding: EncodingId, bom: boolean, label: string): void {
    if (tab.encoding === encoding && tab.bom === bom)
      return;
    tab.encoding = encoding;
    tab.bom = bom;
    tab.encodingLabel = label;
    this.recomputeDirty(tab);
    this.updateTabVisual(tab);
    this.refreshStatus();
    if (tab.id === this.activeId)
      this.updateWindowTitle();
    this.focusActiveEditor();
  }

  private openEncodingMenu(tab: Tab, anchor: HTMLElement): void {
    if (this.popup && this.popup.anchor === anchor) {
      this.closePopup(false);
      return;
    }
    const items: MenuItem[] = [];
    if (tab.encoding === 'ansi') {
      items.push({
        label: tab.encodingLabel,
        checked: true,
        action: () => this.setEncoding(tab, 'ansi', false, tab.encodingLabel),
      });
      items.push({ separator: true });
    }
    const choices: { encoding: EncodingId; bom: boolean; label: string }[] = [
      { encoding: 'utf-8', bom: false, label: 'UTF-8' },
      { encoding: 'utf-8', bom: true, label: 'UTF-8 BOM' },
      { encoding: 'utf-16le', bom: true, label: 'UTF-16 LE' },
      { encoding: 'utf-16be', bom: true, label: 'UTF-16 BE' },
      { encoding: 'gb18030', bom: false, label: 'GB18030' },
    ];
    for (const choice of choices) {
      const checked = choice.encoding === tab.encoding && choice.bom === tab.bom;
      items.push({
        label: choice.label,
        checked,
        action: () => this.setEncoding(tab, choice.encoding, choice.bom, choice.label),
      });
    }
    this.openPopup({ items, anchor, placement: 'above', minWidth: 190, kind: 'status' });
  }

  private openEolMenu(tab: Tab, anchor: HTMLElement): void {
    if (this.popup && this.popup.anchor === anchor) {
      this.closePopup(false);
      return;
    }
    const choices: { eol: EolId; label: string }[] = [
      { eol: 'crlf', label: 'CRLF（Windows）' },
      { eol: 'lf', label: 'LF（Unix / macOS）' },
      { eol: 'cr', label: 'CR（旧式 Mac）' },
    ];
    this.openPopup({
      items: choices.map((choice) => ({
        label: choice.label,
        checked: tab.eol === choice.eol,
        action: () => {
          tab.eol = choice.eol;
          this.recomputeDirty(tab);
          this.updateTabVisual(tab);
          this.refreshStatus();
          if (tab.id === this.activeId)
            this.updateWindowTitle();
          this.focusActiveEditor();
        },
      })),
      anchor,
      placement: 'above',
      minWidth: 206,
      kind: 'status',
    });
  }

  private buildMainMenu(name: string): MenuItem[] {
    const tab = this.activeTab();
    const editor = tab?.editor;
    if (name === 'file') {
      return [
        { label: '新建 Markdown', shortcut: 'Ctrl+N', action: () => this.newUntitled('markdown') },
        { label: '新建纯文本', shortcut: 'Ctrl+Alt+N', action: () => this.newUntitled('text') },
        { label: '打开文件…', shortcut: 'Ctrl+O', action: () => this.openDialog() },
        { separator: true },
        { label: '保存', shortcut: 'Ctrl+S', disabled: !editor, action: () => this.saveActive(false) },
        { label: '另存为…', shortcut: 'Ctrl+Shift+S', disabled: !editor, action: () => this.saveActive(true) },
        { separator: true },
        { label: '关闭标签页', shortcut: 'Ctrl+W', disabled: !tab, action: () => this.closeActiveTab() },
        { label: '退出', shortcut: 'Alt+F4', action: () => this.requestAppClose() },
      ];
    }
    if (name === 'edit') {
      const hasSelection = Boolean(editor?.selectedText());
      return [
        { label: '撤销', shortcut: 'Ctrl+Z', disabled: !editor, action: () => this.editAction('undo') },
        { label: '重做', shortcut: 'Ctrl+Y', disabled: !editor, action: () => this.editAction('redo') },
        { separator: true },
        { label: '剪切', shortcut: 'Ctrl+X', disabled: !hasSelection, action: () => this.editAction('cut') },
        { label: '复制', shortcut: 'Ctrl+C', disabled: !hasSelection, action: () => this.editAction('copy') },
        { label: '粘贴', shortcut: 'Ctrl+V', disabled: !editor, action: () => this.editAction('paste') },
        { label: '全选', shortcut: 'Ctrl+A', disabled: !editor, action: () => this.editAction('selectAll') },
        { separator: true },
        { label: '查找', shortcut: 'Ctrl+F', disabled: !editor, action: () => this.editAction('find') },
        { label: '替换', shortcut: 'Ctrl+H', disabled: !editor, action: () => this.editAction('replace') },
      ];
    }
    if (name === 'view') {
      const markdown = tab?.language === 'markdown';
      const html = tab?.language === 'html';
      const previewMode = markdown || html;
      const previewLabel = markdown
        ? (tab.markdownRich ? '切换到源码模式' : '切换到实时预览')
        : (html ? (tab.htmlPreview ? '切换到源码模式' : '切换到预览') : '预览 / 源码模式');
      return [
        {
          label: previewLabel,
          shortcut: 'Ctrl+Shift+M',
          disabled: !previewMode,
          action: () => this.togglePreviewMode(),
        },
        { label: '自动换行', shortcut: 'Alt+Z', checked: tab?.wrap ?? false, disabled: !editor, action: () => this.toggleWrap() },
        { label: '文件列表', shortcut: 'Ctrl+Shift+E', checked: this.filePanelOpen, disabled: !tab, action: () => this.toggleFilePanel() },
        { label: '显示大纲', shortcut: 'Ctrl+Shift+O', checked: this.outlineOpen, disabled: !markdown, action: () => this.toggleOutline() },
        { separator: true },
        { label: '增大字号', shortcut: 'Ctrl+=', action: () => this.adjustFontSize(1) },
        { label: '减小字号', shortcut: 'Ctrl+-', action: () => this.adjustFontSize(-1) },
        { label: '重置字号', shortcut: 'Ctrl+0', action: () => this.setFontSize(DEFAULT_FONT_SIZE) },
        { separator: true },
        { label: this.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题', shortcut: 'Ctrl+Shift+T', action: () => this.toggleTheme() },
        { label: '偏好设置…', shortcut: 'Ctrl+,', action: () => void this.showPreferences() },
      ];
    }
    return [
      { label: '默认应用设置…', action: () => postHost('openDefaultApps') },
      { separator: true },
      { label: '快捷键', shortcut: 'F1', action: () => this.showShortcuts() },
      { label: '第三方许可', action: () => void this.showLicenses() },
      { label: '关于 ShiroView', action: () => this.showAbout() },
    ];
  }

  private editAction(action: 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll' | 'find' | 'replace'): void {
    const tab = this.activeTab();
    const editor = tab?.editor;
    if (!editor)
      return;
    if (action === 'undo') {
      editor.undo();
      editor.focus();
    } else if (action === 'redo') {
      editor.redo();
      editor.focus();
    } else if (action === 'selectAll') {
      editor.selectAll();
      editor.focus();
    } else if (action === 'find') {
      editor.openSearch(false);
    } else if (action === 'replace') {
      editor.openSearch(true);
    } else if (action === 'copy') {
      void this.copySelection(tab);
    } else if (action === 'cut') {
      void this.cutSelection(tab);
    } else if (action === 'paste') {
      void this.pasteClipboard(tab);
    }
  }

  private async copyTextToClipboard(text: string): Promise<boolean> {
    try {
      await callHost('clipboardWrite', { text });
      return true;
    } catch (error) {
      this.toast(`复制失败：${errorMessage(error)}`, 'error', 2600);
      return false;
    }
  }

  private async copySelection(tab: Tab): Promise<void> {
    const editor = tab.editor;
    if (!editor)
      return;
    const text = editor.selectedText();
    if (!text) {
      editor.focus();
      return;
    }
    await this.copyTextToClipboard(text);
    editor.focus();
  }

  private async cutSelection(tab: Tab): Promise<void> {
    const editor = tab.editor;
    if (!editor)
      return;
    const text = editor.selectedText();
    if (!text) {
      editor.focus();
      return;
    }
    try {
      await callHost('clipboardWrite', { text });
      editor.deleteSelection();
    } catch (error) {
      this.toast(`剪切失败：${errorMessage(error)}`, 'error', 2600);
    }
    editor.focus();
  }

  private async pasteClipboard(tab: Tab): Promise<void> {
    const editor = tab.editor;
    if (!editor)
      return;
    try {
      const result = await callHost<{ text: string }>('clipboardRead');
      if (result.text)
        editor.replaceSelection(result.text);
      else
        editor.focus();
    } catch (error) {
      this.toast(`粘贴失败：${errorMessage(error)}`, 'error', 2600);
    }
  }

  private openEditorContextMenu(tab: Tab, x: number, y: number): void {
    if (!tab.editor)
      return;
    const hasSelection = Boolean(tab.editor.selectedText());
    this.openPopup({
      items: [
        { label: '撤销', shortcut: 'Ctrl+Z', action: () => this.editAction('undo') },
        { label: '重做', shortcut: 'Ctrl+Y', action: () => this.editAction('redo') },
        { separator: true },
        { label: '剪切', shortcut: 'Ctrl+X', disabled: !hasSelection, action: () => this.editAction('cut') },
        { label: '复制', shortcut: 'Ctrl+C', disabled: !hasSelection, action: () => this.editAction('copy') },
        { label: '粘贴', shortcut: 'Ctrl+V', action: () => this.editAction('paste') },
        { label: '全选', shortcut: 'Ctrl+A', action: () => this.editAction('selectAll') },
        { separator: true },
        { label: '查找', shortcut: 'Ctrl+F', action: () => this.editAction('find') },
        { label: '替换', shortcut: 'Ctrl+H', action: () => this.editAction('replace') },
      ],
      x,
      y,
      minWidth: 190,
      kind: 'context',
    });
  }

  private openPopup(options: PopupOptions): void {
    this.closePopup(false);
    const popup = el('div', `menu-popup${options.kind === 'context' ? ' context-menu' : ''}`);
    popup.setAttribute('role', 'menu');
    const buttons: HTMLButtonElement[] = [];
    for (const item of options.items) {
      if (item.separator) {
        popup.append(el('div', 'menu-sep'));
        continue;
      }
      const button = el('button', 'menu-item');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.disabled = Boolean(item.disabled);
      const check = el('span', 'menu-check');
      if (item.checked)
        check.innerHTML = svgIcon('check', 12);
      const label = el('span', 'menu-label', item.label ?? '');
      if (item.danger)
        label.classList.add('is-danger');
      const shortcut = el('span', 'menu-shortcut', item.shortcut ?? '');
      button.append(check, label, shortcut);
      button.addEventListener('click', () => {
        const action = item.action;
        this.closePopup(false);
        if (action) {
          void Promise.resolve(action()).finally(() => {
            this.focusActiveEditorIfIdle();
          });
        }
      });
      buttons.push(button);
      popup.append(button);
    }

    popup.addEventListener('keydown', (event) => {
      const enabled = Array.from(popup.querySelectorAll<HTMLButtonElement>('.menu-item:not(:disabled)'));
      const current = document.activeElement instanceof HTMLButtonElement ? enabled.indexOf(document.activeElement) : -1;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        enabled[(current + 1 + enabled.length) % enabled.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        enabled[(current - 1 + enabled.length) % enabled.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        enabled[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        enabled[enabled.length - 1]?.focus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.closePopup(true);
      } else if (event.key === 'Tab') {
        event.preventDefault();
        this.closePopup(true);
      }
    });

    if (options.minWidth)
      popup.style.minWidth = `${options.minWidth}px`;
    this.menuRoot.append(popup);

    const bounds = popup.getBoundingClientRect();
    let left = options.x ?? 0;
    let top = options.y ?? 0;
    if (options.anchor) {
      const anchor = options.anchor.getBoundingClientRect();
      left = anchor.left;
      top = options.placement === 'above' ? anchor.top - bounds.height - 6 : anchor.bottom + 4;
      if (options.kind === 'status' && left + bounds.width > window.innerWidth - 8)
        left = anchor.right - bounds.width;
    }
    if (options.kind === 'context' && left + bounds.width > window.innerWidth - 8)
      left = Math.max(8, left - bounds.width);
    if (options.kind === 'context' && top + bounds.height > window.innerHeight - 8)
      top = Math.max(8, top - bounds.height);
    left = Math.max(8, Math.min(left, window.innerWidth - bounds.width - 8));
    top = Math.max(8, Math.min(top, window.innerHeight - bounds.height - 8));
    popup.style.left = `${Math.round(left)}px`;
    popup.style.top = `${Math.round(top)}px`;
    options.anchor?.classList.add('is-active');
    this.popup = { element: popup, anchor: options.anchor, kind: options.kind ?? 'menu' };
    requestAnimationFrame(() => buttons.find((button) => !button.disabled)?.focus());
  }

  private closePopup(restoreFocus: boolean): void {
    if (!this.popup)
      return;
    this.popup.anchor?.classList.remove('is-active');
    this.popup.element.remove();
    this.popup = null;
    if (restoreFocus)
      this.focusActiveEditor();
  }

  private toast(message: string, kind: ToastKind = 'info', duration = 2600): void {
    while (this.toastsEl.children.length >= 4)
      this.toastsEl.firstElementChild?.remove();
    const toast = el('div', `toast toast-${kind}`);
    toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    const icon = el('span', 'toast-icon');
    icon.innerHTML = svgIcon(kind === 'success' ? 'check' : kind === 'error' ? 'alert' : 'info', 15);
    const text = el('span', 'toast-text', message);
    toast.append(icon, text);
    toast.addEventListener('click', () => toast.remove());
    this.toastsEl.append(toast);
    window.setTimeout(() => toast.remove(), duration);
  }

  private async showErrorModal(title: string, message: string, detail?: string): Promise<void> {
    const body = el('div', 'modal-message');
    body.append(el('p', 'modal-lead', message));
    if (detail)
      body.append(el('div', 'modal-detail', detail));
    await this.showModal({ title, body, buttons: [{ id: 'ok', label: '好', kind: 'primary' }] });
  }

  private showModal(options: ModalOptions): Promise<string> {
    return new Promise<string>((resolve) => {
      this.closePopup(false);
      this.modalOpen = true;
      const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const backdrop = el('div', 'modal-backdrop');
      const modal = el('div', `modal${options.wide ? ' modal-wide' : ''}`);
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      const titleId = `modal-title-${Date.now()}`;
      modal.setAttribute('aria-labelledby', titleId);
      const header = el('div', 'modal-header');
      const title = el('h2', 'modal-title', options.title);
      title.id = titleId;
      header.append(title);
      const content = el('div', 'modal-body');
      if (typeof options.body === 'string')
        content.append(el('p', 'modal-lead', options.body));
      else
        content.append(options.body);
      const footer = el('div', 'modal-footer');
      const modalButtons: HTMLButtonElement[] = [];
      let finished = false;
      const finish = (id: string) => {
        if (finished)
          return;
        finished = true;
        this.modalOpen = false;
        window.removeEventListener('keydown', onKey, true);
        backdrop.remove();
        if (previousFocus && previousFocus.isConnected)
          previousFocus.focus();
        else
          this.focusActiveEditor();
        resolve(id);
      };
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          finish('cancel');
          return;
        }
        if (event.key !== 'Tab')
          return;
        const focusable = Array.from(modal.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ));
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const current = document.activeElement instanceof HTMLElement ? focusable.indexOf(document.activeElement) : -1;
        event.preventDefault();
        const next = event.shiftKey
          ? focusable[(current <= 0 ? focusable.length : current) - 1]
          : focusable[(current + 1) % focusable.length];
        next.focus();
      };
      for (const buttonInfo of options.buttons) {
        const button = el('button', `modal-button${buttonInfo.kind === 'primary' ? ' modal-button-primary' : ''}${buttonInfo.kind === 'danger' ? ' modal-button-danger' : ''}`, buttonInfo.label);
        button.type = 'button';
        button.addEventListener('click', () => {
          for (const other of modalButtons)
            other.disabled = true;
          finish(buttonInfo.id);
        });
        modalButtons.push(button);
        footer.append(button);
      }
      modal.append(header, content, footer);
      backdrop.append(modal);
      this.modalRoot.append(backdrop);
      window.addEventListener('keydown', onKey, true);
      const initial = modalButtons.find((button, index) => options.buttons[index].id === options.initialFocus) ??
        modalButtons.find((button, index) => options.buttons[index].kind === 'primary') ??
        modalButtons[0];
      requestAnimationFrame(() => initial?.focus());
    });
  }

  private async showPreferences(): Promise<void> {
    const makeSelect = (
      setting: string,
      value: string,
      choices: Array<[string, string]>,
    ): HTMLSelectElement => {
      const select = el('select', 'settings-select');
      select.dataset.setting = setting;
      for (const [optionValue, label] of choices) {
        const option = document.createElement('option');
        option.value = optionValue;
        option.textContent = label;
        select.append(option);
      }
      select.value = value;
      return select;
    };
    const makeRow = (label: string, hint: string, control: HTMLElement): HTMLElement => {
      const row = el('label', 'settings-row');
      const copy = el('span', 'settings-copy');
      copy.append(el('span', 'settings-label', label), el('span', 'settings-hint', hint));
      row.append(copy, control);
      return row;
    };
    const makeSection = (title: string, rows: HTMLElement[]): HTMLElement => {
      const section = el('section', 'settings-section');
      section.append(el('h3', 'settings-heading', title));
      section.append(...rows);
      return section;
    };
    const fontChoices = (
      definitions: Record<string, { label: string }>,
    ): Array<[string, string]> => Object.entries(definitions).map(([id, definition]) => [id, definition.label]);

    const body = el('div', 'settings');
    const themeSelect = makeSelect('theme', this.theme, [['dark', '深色'], ['light', '浅色']]);
    const editorFontSelect = makeSelect('editorFont', this.editorFont, fontChoices(EDITOR_FONTS));
    const readingFontSelect = makeSelect('readingFont', this.readingFont, fontChoices(READING_FONTS));

    const fontSizeInput = el('input', 'settings-range');
    fontSizeInput.type = 'range';
    fontSizeInput.min = '11';
    fontSizeInput.max = '24';
    fontSizeInput.step = '1';
    fontSizeInput.value = String(this.fontSize);
    fontSizeInput.dataset.setting = 'fontSize';
    fontSizeInput.setAttribute('aria-label', '字号');
    const fontSizeValue = el('span', 'settings-value', `${this.fontSize} px`);
    const fontSizeControl = el('div', 'settings-range-wrap');
    fontSizeControl.append(fontSizeInput, fontSizeValue);

    const indentChoices: Array<[string, string]> = [['auto', '自动（按语言默认）']];
    for (let size = 1; size <= 8; size++)
      indentChoices.push([String(size), `${size} 空格`]);
    const indentSelect = makeSelect(
      'indentSize',
      this.indentSize == null ? 'auto' : String(this.indentSize),
      indentChoices,
    );

    const resetNote = el('span', 'settings-reset-note', '恢复主题、字体、字号与缩进；不会删除最近文件、书签和阅读进度。');
    const resetButton = el('button', 'settings-reset', '恢复默认');
    resetButton.type = 'button';
    resetButton.dataset.setting = 'reset';

    const syncControls = (): void => {
      themeSelect.value = this.theme;
      editorFontSelect.value = this.editorFont;
      readingFontSelect.value = this.readingFont;
      fontSizeInput.value = String(this.fontSize);
      fontSizeValue.textContent = `${this.fontSize} px`;
      indentSelect.value = this.indentSize == null ? 'auto' : String(this.indentSize);
    };

    themeSelect.addEventListener('change', () => this.applyTheme(themeSelect.value as Theme));
    editorFontSelect.addEventListener('change', () => {
      const next = editorFontSelect.value as EditorFontId;
      if (next in EDITOR_FONTS)
        this.applyEditorFont(next);
    });
    readingFontSelect.addEventListener('change', () => {
      const next = readingFontSelect.value as ReadingFontId;
      if (next in READING_FONTS)
        this.applyReadingFont(next);
    });
    fontSizeInput.addEventListener('input', () => {
      this.setFontSize(Number(fontSizeInput.value), false);
      fontSizeValue.textContent = `${this.fontSize} px`;
    });
    indentSelect.addEventListener('change', () => {
      this.setIndentSize(indentSelect.value === 'auto' ? null : Number(indentSelect.value));
    });
    resetButton.addEventListener('click', () => {
      this.resetPreferences();
      syncControls();
      resetNote.textContent = '已恢复默认设置；不会删除最近文件、书签和阅读进度。';
    });

    body.append(
      makeSection('外观', [
        makeRow('主题', '应用界面与编辑器的明暗配色。', themeSelect),
      ]),
      makeSection('字体', [
        makeRow('编辑器字体', '用于代码编辑器、Markdown 源码与代码块。', editorFontSelect),
        makeRow('Markdown 字体', '用于 Markdown 实时预览正文；缺少字体时自动回退。', readingFontSelect),
        makeRow('字号', '同时调整编辑器与 Markdown 预览，默认 14 px。', fontSizeControl),
      ]),
      makeSection('编辑', [
        makeRow('缩进宽度', '“自动”保留各语言当前规则；手动选择会统一覆盖。', indentSelect),
      ]),
    );
    const resetRow = el('div', 'settings-reset-row');
    resetRow.append(resetButton, resetNote);
    body.append(resetRow);

    await this.showModal({
      title: '偏好设置',
      body,
      buttons: [{ id: 'done', label: '完成', kind: 'primary' }],
      initialFocus: 'done',
      wide: true,
    });
  }

  private async showShortcuts(): Promise<void> {
    const sections: { title: string; rows: [string, string[]][] }[] = [
      {
        title: '文件',
        rows: [
          ['新建 Markdown', ['Ctrl', 'N']],
          ['新建纯文本', ['Ctrl', 'Alt', 'N']],
          ['打开文件', ['Ctrl', 'O']],
          ['保存', ['Ctrl', 'S']],
          ['另存为', ['Ctrl', 'Shift', 'S']],
          ['关闭标签页', ['Ctrl', 'W']],
          ['切换标签页', ['Ctrl', 'Tab']],
          ['显示 / 隐藏文件列表', ['Ctrl', 'Shift', 'E']],
        ],
      },
      {
        title: '编辑',
        rows: [
          ['撤销 / 重做', ['Ctrl', 'Z', '/', 'Ctrl', 'Y']],
          ['查找 / 替换', ['Ctrl', 'F', '/', 'Ctrl', 'H']],
          ['全选', ['Ctrl', 'A']],
          ['上下文菜单', ['鼠标右键']],
        ],
      },
      {
        title: 'Markdown、HTML 与视图',
        rows: [
          ['预览 / 源码（Markdown、HTML）', ['Ctrl', 'Shift', 'M']],
          ['自动换行', ['Alt', 'Z']],
          ['显示大纲', ['Ctrl', 'Shift', 'O']],
          ['切换主题', ['Ctrl', 'Shift', 'T']],
          ['偏好设置', ['Ctrl', ',']],
          ['字号', ['Ctrl', '+ / - / 0']],
          ['快捷键一览', ['F1']],
        ],
      },
      {
        title: '图片预览（图片标签聚焦时）',
        rows: [
          ['上一张', ['←']],
          ['下一张', ['→']],
        ],
      },
      {
        title: '视频播放（视频标签聚焦时）',
        rows: [
          ['快退 / 快进（短按 5 秒）', ['←', '→']],
          ['长按临时 0.5× / 3×，松手恢复', ['←', '→']],
          ['音量', ['↑', '↓']],
          ['上一集', ['Ctrl', '←']],
          ['下一集', ['Ctrl', '→']],
          ['播放 / 暂停', ['空格']],
          ['静音', ['M']],
          ['全屏 / 退出全屏', ['F', 'Esc']],
        ],
      },
    ];
    const body = el('div', 'shortcut-sections');
    for (const section of sections) {
      const block = el('section', 'shortcut-section');
      block.append(el('h3', 'shortcut-heading', section.title));
      for (const [label, keys] of section.rows) {
        const row = el('div', 'shortcut-row');
        row.append(el('span', 'shortcut-label', label));
        const combo = el('span', 'shortcut-keys');
        for (const key of keys) {
          if (key === '/' || key === '鼠标右键')
            combo.append(el('span', 'shortcut-sep', key));
          else
            combo.append(el('kbd', '', key));
        }
        row.append(combo);
        block.append(row);
      }
      body.append(block);
    }
    await this.showModal({
      title: '快捷键',
      body,
      buttons: [{ id: 'close', label: '关闭', kind: 'primary' }],
      initialFocus: 'close',
      wide: true,
    });
  }

  private async showLicenses(): Promise<void> {
    const body = el('div', 'license-dialog');
    body.append(el('p', 'license-intro',
      '以下开源许可原文与第三方声明随 ShiroView.exe 一同分发，可在程序内随时查看。'));
    try {
      const result = await callHost<{ licenses: { title: string; text: string }[] }>('getLicenses');
      const sections = el('div', 'license-sections');
      result.licenses.forEach((license, index) => {
        const details = document.createElement('details');
        details.className = 'license-section';
        if (index === 0)
          details.open = true;
        const summary = document.createElement('summary');
        summary.textContent = license.title;
        const text = document.createElement('pre');
        text.className = 'license-text';
        text.textContent = license.text;
        details.append(summary, text);
        sections.append(details);
      });
      if (result.licenses.length === 0)
        sections.append(el('div', 'license-error', '没有找到内嵌的许可文本。'));
      body.append(sections);
    } catch (error) {
      body.append(el('div', 'license-error', errorMessage(error) || '无法读取内嵌许可文本。'));
    }
    await this.showModal({
      title: '第三方许可与声明',
      body,
      buttons: [{ id: 'close', label: '关闭', kind: 'primary' }],
      initialFocus: 'close',
      wide: true,
    });
  }

  private async showAbout(): Promise<void> {
    const body = el('div', 'about');
    const logo = el('div', 'about-logo');
    logo.innerHTML = brandMark(64);
    const text = el('div', 'about-text');
    text.append(el('h3', 'about-name', 'ShiroView'));
    text.append(el('p', 'about-version', `版本 ${APP_VERSION}`));
    text.append(el('p', 'about-tagline', '快速、轻盈的文件查看与编辑工具。'));
    text.append(el('p', 'about-tech', 'C++20 · Win32 · WebView2 · CodeMirror 6'));
    body.append(logo, text);
    await this.showModal({
      title: '关于 ShiroView',
      body,
      buttons: [{ id: 'close', label: '关闭', kind: 'primary' }],
      initialFocus: 'close',
    });
  }

  private updateWindowTitle(): void {
    const tab = this.activeTab();
    const title = tab
      ? `${tab.dirty ? '● ' : ''}${tab.name}${tab.path ? '' : '（未保存）'} - ShiroView`
      : 'ShiroView';
    postHost('setTitle', { title });
  }

  private renderTitlebarDoc(): void {
    const tab = this.activeTab();
    const value = tab ? (tab.path ?? tab.name) : '';
    this.titlebarDoc.textContent = value;
    this.titlebarDoc.title = value;
  }
}

new ShiroViewApp();
