import appIconUrl from './assets/shiro-icon.png';
import codeFileIcon from './assets/file-icons/code.png';
import cppFileIcon from './assets/file-icons/cpp.png';
import csharpFileIcon from './assets/file-icons/csharp.png';
import cssFileIcon from './assets/file-icons/css.png';
import dartFileIcon from './assets/file-icons/dart.png';
import diffFileIcon from './assets/file-icons/diff.png';
import dockerfileFileIcon from './assets/file-icons/dockerfile.png';
import epubFileIcon from './assets/file-icons/epub.png';
import goFileIcon from './assets/file-icons/go.png';
import htmlFileIcon from './assets/file-icons/html.png';
import imageFileIcon from './assets/file-icons/image.png';
import javaFileIcon from './assets/file-icons/java.png';
import javascriptFileIcon from './assets/file-icons/javascript.png';
import jsonFileIcon from './assets/file-icons/json.png';
import kotlinFileIcon from './assets/file-icons/kotlin.png';
import luaFileIcon from './assets/file-icons/lua.png';
import markdownFileIcon from './assets/file-icons/markdown.png';
import pdfFileIcon from './assets/file-icons/pdf.png';
import perlFileIcon from './assets/file-icons/perl.png';
import powershellFileIcon from './assets/file-icons/powershell.png';
import pythonFileIcon from './assets/file-icons/python.png';
import rFileIcon from './assets/file-icons/r.png';
import rubyFileIcon from './assets/file-icons/ruby.png';
import rustFileIcon from './assets/file-icons/rust.png';
import scalaFileIcon from './assets/file-icons/scala.png';
import shellFileIcon from './assets/file-icons/shell.png';
import sqlFileIcon from './assets/file-icons/sql.png';
import swiftFileIcon from './assets/file-icons/swift.png';
import textFileIcon from './assets/file-icons/text.png';
import tomlFileIcon from './assets/file-icons/toml.png';
import typescriptFileIcon from './assets/file-icons/typescript.png';
import videoFileIcon from './assets/file-icons/video.png';
import xmlFileIcon from './assets/file-icons/xml.png';
import yamlFileIcon from './assets/file-icons/yaml.png';

export function svgIcon(name: string, size = 16, className = ''): string {
  const paths: Record<string, string> = {
    plus: '<path d="M8 3.2v9.6M3.2 8h9.6"/>',
    close: '<path d="M4 4l8 8M12 4l-8 8"/>',
    minimize: '<path d="M3 11.2h10"/>',
    maximize: '<rect x="3.4" y="3.4" width="9.2" height="9.2" rx="1.1"/>',
    restore:
      '<rect x="5.2" y="3.2" width="7.6" height="7.6" rx="1"/><path d="M10.8 10.8v1.1a1 1 0 0 1-1 1H4.2a1 1 0 0 1-1-1V6.2a1 1 0 0 1 1-1h1.1"/>',
    sun:
      '<circle cx="8" cy="8" r="2.8"/><path d="M8 1.4v1.3M8 13.3v1.3M1.4 8h1.3M13.3 8h1.3M3.3 3.3l.9.9M11.8 11.8l.9.9M12.7 3.3l-.9.9M4.2 11.8l-.9.9"/>',
    moon: '<path d="M13.2 9.7A5.5 5.5 0 0 1 6.3 2.8a5.6 5.6 0 1 0 6.9 6.9Z"/>',
    outline: '<path d="M5.3 4h8M5.3 8h8M5.3 12h8"/><circle cx="2.5" cy="4" r=".8" fill="currentColor" stroke="none"/><circle cx="2.5" cy="8" r=".8" fill="currentColor" stroke="none"/><circle cx="2.5" cy="12" r=".8" fill="currentColor" stroke="none"/>',
    search: '<circle cx="7" cy="7" r="4"/><path d="M10 10l3.2 3.2"/>',
    folder:
      '<path d="M1.8 4.2a1 1 0 0 1 1-1h3.1l1.3 1.5h5.9a1 1 0 0 1 1 1v5.6a1 1 0 0 1-1 1H2.8a1 1 0 0 1-1-1Z"/>',
    external:
      '<path d="M9.2 2.6h4.2v4.2M13.2 2.8 7.5 8.5M6.4 3.4H3.6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9.6"/>',
    check: '<path d="M3 8.4l3.1 3.1L13 4.6"/>',
    alert: '<path d="M8 2.2 14.2 13H1.8Z"/><path d="M8 6.2v3.2"/><circle cx="8" cy="11.3" r=".7" fill="currentColor" stroke="none"/>',
    info: '<circle cx="8" cy="8" r="5.9"/><path d="M8 7.2v3.6"/><circle cx="8" cy="4.9" r=".7" fill="currentColor" stroke="none"/>',
    chevronDown: '<path d="M4.2 6.2 8 10l3.8-3.8"/>',
    chevronRight: '<path d="M6.2 4.2 10 8l-3.8 3.8"/>',
    image:
      '<rect x="2" y="3" width="12" height="10" rx="1.4"/><circle cx="5.7" cy="6.4" r="1.1"/><path d="M2.6 11.4 6 8.4l2.1 1.9 1.9-1.7 3.3 3"/>',
    fileText:
      '<path d="M4 1.8h5.3L12.2 4.6V14a.8.8 0 0 1-.8.8H4a.8.8 0 0 1-.8-.8V2.6a.8.8 0 0 1 .8-.8Z"/><path d="M9.1 1.9v3h3M5.5 7.5h5M5.5 10h5M5.5 12.5h3.2"/>',
    fileCode:
      '<path d="M4 1.8h5.3L12.2 4.6V14a.8.8 0 0 1-.8.8H4a.8.8 0 0 1-.8-.8V2.6a.8.8 0 0 1 .8-.8Z"/><path d="M9.1 1.9v3h3M6.2 8l-1.3 1.4 1.3 1.4M9.8 8l1.3 1.4-1.3 1.4"/>',
    fileBrackets:
      '<path d="M4 1.8h5.3L12.2 4.6V14a.8.8 0 0 1-.8.8H4a.8.8 0 0 1-.8-.8V2.6a.8.8 0 0 1 .8-.8Z"/><path d="M9.1 1.9v3h3M5.2 8.2c-.8.3-.8 1.5 0 1.8M10.8 8.2c.8.3.8 1.5 0 1.8M8.2 7.7 7.8 11"/>',
    wrap: '<path d="M2.5 4h11M2.5 8h8.2a2 2 0 1 1 0 4H7.2M9 10.2 7.2 12l1.8 1.8"/>',
    palette:
      '<path d="M8 1.8a6.2 6.2 0 1 0 0 12.4c.9 0 1.4-.6 1.4-1.3 0-.4-.2-.7-.5-1-.2-.3-.4-.5-.4-.9 0-.7.6-1.2 1.3-1.2h1.1a3.3 3.3 0 0 0 3.3-3.3C14.2 4 11.5 1.8 8 1.8Z"/><circle cx="4.8" cy="7.2" r=".8" fill="currentColor" stroke="none"/><circle cx="6.9" cy="4.7" r=".8" fill="currentColor" stroke="none"/><circle cx="10.3" cy="4.8" r=".8" fill="currentColor" stroke="none"/>',
    keyboard:
      '<rect x="1.5" y="3.2" width="13" height="9.6" rx="1.4"/><path d="M4 6h.01M6.5 6h.01M9 6h.01M11.5 6h.01M4 8.4h.01M6.5 8.4h.01M9 8.4h.01M11.5 8.4h.01M5 10.6h6"/>',
    save: '<path d="M2.5 2.5h8.6l2.4 2.4v8.6h-11Z"/><path d="M5 2.8v3.1h5V2.8M5 13.2V9.5h6v3.7"/>',
    rotate: '<path d="M13 7.2A5.2 5.2 0 1 0 11.7 11"/><path d="M13 3.2v4H9"/>',
    copy: '<rect x="5.2" y="5.2" width="8" height="8" rx="1"/><path d="M10.6 5.2V3.8a1 1 0 0 0-1-1H3.8a1 1 0 0 0-1 1v5.8a1 1 0 0 0 1 1h1.4"/>',
    cut: '<circle cx="4.2" cy="12" r="1.8"/><circle cx="11.8" cy="12" r="1.8"/><path d="M5.4 10.7 11.4 2.6M10.6 10.7 4.6 2.6"/>',
    paste: '<path d="M5.5 3H4a1 1 0 0 0-1 1v9.2a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-1.5"/><rect x="5.4" y="1.8" width="5.2" height="2.6" rx=".8"/>',
    undo: '<path d="M6.2 3.3 3 6.5l3.2 3.2M3.2 6.5h6.6a3.3 3.3 0 0 1 3.3 3.3v2.2"/>',
    redo: '<path d="M9.8 3.3 13 6.5l-3.2 3.2M12.8 6.5H6.2a3.3 3.3 0 0 0-3.3 3.3v2.2"/>',
    zoomIn: '<circle cx="7" cy="7" r="4"/><path d="M10 10l3.2 3.2M5.2 7h3.6M7 5.2v3.6"/>',
    zoomOut: '<circle cx="7" cy="7" r="4"/><path d="M10 10l3.2 3.2M5.2 7h3.6"/>',
    fit: '<path d="M2.2 6V2.2H6M10 2.2h3.8V6M13.8 10v3.8H10M6 13.8H2.2V10"/>',
    play: '<path d="M4.6 2.5 13 8l-8.4 5.5Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="3.6" y="2.7" width="3.1" height="10.6" rx="0.8" fill="currentColor" stroke="none"/><rect x="9.3" y="2.7" width="3.1" height="10.6" rx="0.8" fill="currentColor" stroke="none"/>',
    volume: '<path d="M2 5.8h2.2L7.2 3.2v9.6L4.2 10.2H2Z"/><path d="M9.4 5.4a3.6 3.6 0 0 1 0 5.2M11.4 3.5a6.3 6.3 0 0 1 0 9"/>',
    mute: '<path d="M2 5.8h2.2L7.2 3.2v9.6L4.2 10.2H2Z"/><path d="m10.2 5.6 3.4 4.8M13.6 5.6l-3.4 4.8"/>',
    fullscreen: '<path d="M2.2 6V2.2H6M10 2.2h3.8V6M13.8 10v3.8H10M6 13.8H2.2V10"/>',
    exitFullscreen: '<path d="M6 2.2V6H2.2M13.8 6H10V2.2M10 13.8V10h3.8M2.2 10H6v3.8"/>',
    previous: '<path d="M4 3.2v9.6M12.2 3.2 5.8 8l6.4 4.8Z"/>',
    next: '<path d="M12 3.2v9.6M3.8 3.2 10.2 8l-6.4 4.8Z"/>',
  };
  const body = paths[name] ?? paths.info;
  return `<svg class="ui-icon ${className}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function brandMark(size = 20, className = ''): string {
  return `<img class="app-mark ${className}" src="${appIconUrl}" width="${size}" height="${size}" alt="" draggable="false">`;
}

export const FILE_ICON_IDS = [
  'markdown', 'text', 'image', 'video', 'code', 'pdf', 'epub', 'json', 'yaml', 'toml', 'html', 'css', 'xml',
  'javascript', 'typescript', 'python', 'rust', 'cpp', 'csharp', 'java', 'kotlin', 'scala', 'dart',
  'go', 'ruby', 'swift', 'lua', 'perl', 'r', 'shell', 'powershell', 'sql', 'diff', 'dockerfile',
] as const;

export type FileIconId = (typeof FILE_ICON_IDS)[number];

const FILE_ICON_URLS: Record<FileIconId, string> = {
  markdown: markdownFileIcon,
  text: textFileIcon,
  image: imageFileIcon,
  video: videoFileIcon,
  code: codeFileIcon,
  pdf: pdfFileIcon,
  epub: epubFileIcon,
  json: jsonFileIcon,
  yaml: yamlFileIcon,
  toml: tomlFileIcon,
  html: htmlFileIcon,
  css: cssFileIcon,
  xml: xmlFileIcon,
  javascript: javascriptFileIcon,
  typescript: typescriptFileIcon,
  python: pythonFileIcon,
  rust: rustFileIcon,
  cpp: cppFileIcon,
  csharp: csharpFileIcon,
  java: javaFileIcon,
  kotlin: kotlinFileIcon,
  scala: scalaFileIcon,
  dart: dartFileIcon,
  go: goFileIcon,
  ruby: rubyFileIcon,
  swift: swiftFileIcon,
  lua: luaFileIcon,
  perl: perlFileIcon,
  r: rFileIcon,
  shell: shellFileIcon,
  powershell: powershellFileIcon,
  sql: sqlFileIcon,
  diff: diffFileIcon,
  dockerfile: dockerfileFileIcon,
};

const LANGUAGE_FILE_ICONS: Record<string, FileIconId> = {
  markdown: 'markdown',
  video: 'video',
  text: 'text',
  image: 'image',
  pdf: 'pdf',
  epub: 'epub',
  json: 'json',
  yaml: 'yaml',
  toml: 'toml',
  html: 'html',
  css: 'css',
  xml: 'xml',
  javascript: 'javascript',
  jsx: 'javascript',
  typescript: 'typescript',
  tsx: 'typescript',
  python: 'python',
  rust: 'rust',
  cpp: 'cpp',
  csharp: 'csharp',
  java: 'java',
  kotlin: 'kotlin',
  scala: 'scala',
  dart: 'dart',
  go: 'go',
  ruby: 'ruby',
  swift: 'swift',
  lua: 'lua',
  perl: 'perl',
  r: 'r',
  shell: 'shell',
  powershell: 'powershell',
  sql: 'sql',
  diff: 'diff',
  dockerfile: 'dockerfile',
  svg: 'image',
};

export function fileIconId(language: string): FileIconId {
  return LANGUAGE_FILE_ICONS[language] ?? 'code';
}

export function fileIcon(language: string, size = 15): string {
  const id = fileIconId(language);
  return `<img class="file-type-icon file-icon-${id}" data-icon-id="${id}" src="${FILE_ICON_URLS[id]}" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function languageColor(language: string): string {
  switch (language) {
    case 'markdown':
      return '#6ab7ff';
    case 'json':
      return '#f0b35a';
    case 'yaml':
      return '#d48bff';
    case 'toml':
      return '#ff9a6a';
    case 'javascript':
    case 'jsx':
      return '#f2d05c';
    case 'typescript':
    case 'tsx':
      return '#5aa7ff';
    case 'python':
      return '#79b8ff';
    case 'rust':
      return '#ff9b6a';
    case 'cpp':
      return '#8ba7ff';
    case 'html':
    case 'xml':
      return '#ff8b7c';
    case 'svg':
      return '#e8b86b';
    case 'css':
      return '#6ec9ff';
    case 'shell':
      return '#89e051';
    case 'powershell':
      return '#7aa7ff';
    case 'go':
      return '#63d0e3';
    case 'java':
      return '#e8a33d';
    case 'csharp':
      return '#b48cff';
    case 'kotlin':
    case 'scala':
      return '#c08cff';
    case 'dart':
      return '#4bb7d6';
    case 'ruby':
      return '#ff6b6b';
    case 'swift':
      return '#ff9d6c';
    case 'lua':
      return '#6a9cff';
    case 'perl':
      return '#7da7d9';
    case 'r':
      return '#6db3f2';
    case 'sql':
      return '#e6c07b';
    case 'diff':
      return '#b8c7d9';
    case 'dockerfile':
      return '#5aa7ff';
    case 'pdf':
      return '#ff7a7a';
    case 'epub':
      return '#8c9eff';
    case 'image':
      return '#a8b3c4';
    case 'video':
      return '#7dd3fc';
    default:
      return '#96a0b0';
  }
}
