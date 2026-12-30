import { EditorView, type ViewUpdate } from '@codemirror/view';
import ePub from 'epubjs';
import type { Book, NavItem } from 'epubjs';
import { ShiroEditor } from './editor';
import { HostError, callHost, initHost, onHostEvent, postHost } from './host';
import { brandMark, fileIcon, languageColor, svgIcon } from './icons';
import { detectLanguage, languageLabel } from './languages';
import type {
  EncodingId,
  EolId,
  HostEvent,
  ImageState,
  InitMessage,
  LanguageId,
  OpenedFile,
  Tab,
} from './types';
import './styles.css';

type Theme = 'dark' | 'light';
type ToastKind = 'info' | 'success' | 'error';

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

const DEFAULT_FONT_SIZE = 14;
const RECENT_KEY = 'shiroview.recent';
const THEME_KEY = 'shiroview.theme';
const FONT_KEY = 'shiroview.fontSize';
const OUTLINE_KEY = 'shiroview.outline';
const WEB_ORIGIN = 'https://shiroview.local';
const APP_VERSION = '0.3.0';
const HTML_PREVIEW_SHORTCUT = 'shiroview-html-preview-shortcut';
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
        <div class="tabs" id="tabs" role="tablist" aria-label="打开的文件"></div>
        <button type="button" class="icon-button new-tab" id="new-tab" title="新建 Markdown (Ctrl+N)" aria-label="新建标签页">${svgIcon('plus', 15)}</button>
        <div class="tabbar-spacer" id="tabbar-spacer"></div>
      </div>

      <div class="workspace">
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
  private outlineOpen = false;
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
  private lastTitlebarClick = 0;
  private lastTitlebarPoint = { x: 0, y: 0 };

  private titlebar!: HTMLElement;
  private titlebarDrag!: HTMLElement;
  private titlebarDoc!: HTMLElement;
  private themeToggle!: HTMLButtonElement;
  private winMax!: HTMLButtonElement;
  private winClose!: HTMLButtonElement;
  private tabbar!: HTMLElement;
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
    this.renderWelcomeRecent();
    this.updateLayoutVisibility();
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
      this.outlineOpen = localStorage.getItem(OUTLINE_KEY) === '1';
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

  private setFontSize(value: number): void {
    const next = Math.max(11, Math.min(24, Math.round(value)));
    if (next === this.fontSize)
      return;
    this.fontSize = next;
    this.applyFontSize(true);
  }

  private adjustFontSize(delta: number): void {
    this.setFontSize(this.fontSize + delta);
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
    if (event.key === 'Tab') {
      event.preventDefault();
      this.closePopup(false);
      this.cycleTab(event.shiftKey ? -1 : 1);
    }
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
    if (tab.language === 'html' && tab.htmlPreview) {
      tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame')?.focus();
      return;
    }
    tab.editor?.focus();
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
    if (hasTabs)
      this.renderTabs();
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
      resolveImage: (source, alt) => this.resolveImage(tab, source, alt),
      copyText: (text) => this.copyTextToClipboard(text),
      openExternal: (url) => postHost('openExternal', { url }),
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
    const image: ImageState = {
      dataUrl: data.dataUrl ?? '',
      mime: data.mime ?? 'image/png',
      size: data.size ?? 0,
      zoom: 1,
      fit: true,
      width: 0,
      height: 0,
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
    toolbar.append(zoomOut, zoomLabel, zoomIn, el('span', 'image-tool-sep'), fitButton, actualButton);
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

    img.src = image.dataUrl;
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
    const prevButton = el('button', 'book-tool', '上一页');
    prevButton.type = 'button';
    const nextButton = el('button', 'book-tool', '下一页');
    nextButton.type = 'button';
    tocButton.disabled = true;
    prevButton.disabled = true;
    nextButton.disabled = true;
    const chapterLabel = el('span', 'book-label', '正在加载 EPUB…');
    toolbar.append(tocButton, prevButton, nextButton, chapterLabel);

    const body = el('div', 'epub-body');
    const tocPanel = el('div', 'epub-toc');
    tocPanel.hidden = true;
    const reader = el('div', 'epub-reader');
    reader.append(el('div', 'book-loading', '正在加载 EPUB…'));
    body.append(tocPanel, reader);
    pane.append(toolbar, body);
    this.editorsEl.append(pane);
    const tab = this.createBookTab(data, id, name, path, 'epub', pane);

    let disposed = false;
    let loadedBook: Book | null = null;
    tab.dispose = () => {
      disposed = true;
      loadedBook?.destroy();
      loadedBook = null;
      tab.book = undefined;
    };

    const showError = (message: string) => {
      if (tab.book)
        tab.book.chapter = '打开失败';
      chapterLabel.textContent = '打开失败';
      chapterLabel.title = message;
      tocButton.disabled = true;
      prevButton.disabled = true;
      nextButton.disabled = true;
      tocPanel.hidden = true;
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
        const updateChapter = (href: string | undefined) => {
          if (!href)
            return;
          const label = labelForHref(href);
          if (!label)
            return;
          chapterLabel.textContent = label;
          if (tab.book) {
            tab.book.chapter = label;
            if (this.activeId === tab.id)
              this.refreshStatus();
          }
        };

        rendition.on('relocated', (location: { start?: { href?: string } }) => {
          updateChapter(location.start?.href);
        });

        for (const entry of tocEntries) {
          const button = el('button', 'book-toc-item', entry.label);
          button.type = 'button';
          button.title = entry.label;
          button.style.paddingLeft = `${12 + entry.depth * 14}px`;
          button.addEventListener('click', () => {
            tocPanel.hidden = true;
            tocButton.classList.remove('is-active');
            void rendition.display(entry.href).catch((error) => this.toast(errorMessage(error), 'error', 3000));
          });
          tocPanel.append(button);
        }
        if (tocEntries.length === 0) {
          tocButton.disabled = true;
          tocPanel.append(el('div', 'book-toc-empty', '这本书没有可用目录。'));
        }
        else {
          tocButton.disabled = false;
        }

        tocButton.addEventListener('click', () => {
          tocPanel.hidden = !tocPanel.hidden;
          tocButton.classList.toggle('is-active', !tocPanel.hidden);
        });
        prevButton.addEventListener('click', () => {
          void rendition.prev().catch(() => {});
        });
        nextButton.addEventListener('click', () => {
          void rendition.next().catch(() => {});
        });

        await rendition.display();
        if (disposed) {
          book.destroy();
          loadedBook = null;
          return;
        }
        reader.querySelector('.book-loading')?.remove();
        prevButton.disabled = false;
        nextButton.disabled = false;
        try {
          const current = (await rendition.currentLocation()) as { href?: string; start?: { href?: string } };
          updateChapter(current.start?.href ?? current.href);
        } catch {
          // The relocated event will provide the same information.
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

  private async openPath(path: string, focus = true): Promise<Tab | null> {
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
    else
      tab = this.createTextTab(data, data.id, data.name, data.path);
    this.tabs.push(tab);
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
    const changed = this.activeId !== id;
    this.activeId = id;
    for (const item of this.tabs)
      item.pane.hidden = item.id !== id;
    if (changed)
      this.renderTabs();
    else
      this.updateTabVisual(tab);
    this.tabbar.hidden = false;
    this.editorsEl.hidden = false;
    this.welcomeEl.hidden = true;
    tab.editor?.measure();
    this.updateOutlineVisibility();
    if (this.outlineOpen)
      this.refreshOutline();
    this.refreshStatus();
    this.updateWindowTitle();
    this.renderTitlebarDoc();
    if (focus && tab.editor) {
      requestAnimationFrame(() => {
        if (this.activeId === tab.id && !this.modalOpen)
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

  private destroyTab(tab: Tab): void {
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
    const wasActive = tab.id === this.activeId;
    tab.dispose?.();
    tab.dispose = undefined;
    tab.editor?.destroy();
    tab.editor = null;
    tab.pane.remove();
    this.tabs.splice(index, 1);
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
    return `${WEB_ORIGIN}/doc/${encodeURIComponent(tab.dirToken)}/${encodeURIComponent(tab.name)}`;
  }

  private buildHtmlPreviewDocument(tab: Tab, source: string): string {
    let html = source;
    const baseHref = this.htmlPreviewHref(tab);
    if (baseHref && !/<base\b/i.test(html)) {
      const href = baseHref.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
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
    return html + HTML_PREVIEW_BRIDGE;
  }

  private renderHtmlPreview(tab: Tab): void {
    if (!tab.editor)
      return;
    let frame = tab.pane.querySelector<HTMLIFrameElement>('.html-preview-frame');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.className = 'html-preview-frame';
      frame.title = `${tab.name} 预览`;
      frame.setAttribute('sandbox', 'allow-scripts');
      tab.pane.append(frame);
    }
    frame.srcdoc = this.buildHtmlPreviewDocument(tab, tab.editor.view.state.doc.toString());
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
      const dimensions = tab.image.width > 0
        ? `${tab.image.width} × ${tab.image.height}`
        : '读取尺寸…';
      this.statusLeft.append(el('span', 'status-cursor', dimensions));
      this.statusRight.append(el('span', 'status-stat', formatBytes(tab.image.size)));
      this.statusRight.append(el('span', 'status-language', '图片'));
      this.statusRight.append(el('span', 'status-muted', tab.image.mime));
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
        { label: '显示大纲', shortcut: 'Ctrl+Shift+O', checked: this.outlineOpen, disabled: !markdown, action: () => this.toggleOutline() },
        { separator: true },
        { label: '增大字号', shortcut: 'Ctrl+=', action: () => this.adjustFontSize(1) },
        { label: '减小字号', shortcut: 'Ctrl+-', action: () => this.adjustFontSize(-1) },
        { label: '重置字号', shortcut: 'Ctrl+0', action: () => this.setFontSize(DEFAULT_FONT_SIZE) },
        { separator: true },
        { label: this.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题', shortcut: 'Ctrl+Shift+T', action: () => this.toggleTheme() },
      ];
    }
    return [
      { label: '默认应用设置…', action: () => postHost('openDefaultApps') },
      { separator: true },
      { label: '快捷键', shortcut: 'F1', action: () => this.showShortcuts() },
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
          ['字号', ['Ctrl', '+ / - / 0']],
          ['快捷键一览', ['F1']],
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
