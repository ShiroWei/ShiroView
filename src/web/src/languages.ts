import { cpp } from '@codemirror/lang-cpp';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { yaml } from '@codemirror/lang-yaml';
import { LanguageSupport, StreamLanguage, type Language } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { toml } from '@codemirror/legacy-modes/mode/toml';
import { csharp, dart, java, kotlin, scala } from '@codemirror/legacy-modes/mode/clike';
import { diff } from '@codemirror/legacy-modes/mode/diff';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { go } from '@codemirror/legacy-modes/mode/go';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { r } from '@codemirror/legacy-modes/mode/r';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { mySQL, pgSQL, sqlite, standardSQL } from '@codemirror/legacy-modes/mode/sql';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import type { LanguageId } from './types';

const supports: Partial<Record<LanguageId, LanguageSupport>> = {
  json: json(),
  yaml: yaml(),
  javascript: javascript(),
  typescript: javascript({ typescript: true }),
  jsx: javascript({ jsx: true }),
  tsx: javascript({ jsx: true, typescript: true }),
  python: python(),
  rust: rust(),
  cpp: cpp(),
  html: html(),
  xml: html(),
  svg: html(),
  css: css(),
};
const tomlSupport = StreamLanguage.define(toml);
const shellLanguage = StreamLanguage.define(shell);
const sqlLanguage = StreamLanguage.define(standardSQL);
const mySqlLanguage = StreamLanguage.define(mySQL);
const pgSqlLanguage = StreamLanguage.define(pgSQL);
const sqliteLanguage = StreamLanguage.define(sqlite);
const goLanguage = StreamLanguage.define(go);
const rubyLanguage = StreamLanguage.define(ruby);
const swiftLanguage = StreamLanguage.define(swift);
const powerShellLanguage = StreamLanguage.define(powerShell);
const dockerFileLanguage = StreamLanguage.define(dockerFile);
const diffLanguage = StreamLanguage.define(diff);
const luaLanguage = StreamLanguage.define(lua);
const rLanguage = StreamLanguage.define(r);
const perlLanguage = StreamLanguage.define(perl);
const javaLanguage = StreamLanguage.define(java);
const csharpLanguage = StreamLanguage.define(csharp);
const kotlinLanguage = StreamLanguage.define(kotlin);
const scalaLanguage = StreamLanguage.define(scala);
const dartLanguage = StreamLanguage.define(dart);
const legacyFenceLanguages: Record<string, Language> = {
  java: javaLanguage,
  csharp: csharpLanguage,
  cs: csharpLanguage,
  'c#': csharpLanguage,
  kotlin: kotlinLanguage,
  kt: kotlinLanguage,
  scala: scalaLanguage,
  dart: dartLanguage,
  bash: shellLanguage,
  sh: shellLanguage,
  zsh: shellLanguage,
  shell: shellLanguage,
  console: shellLanguage,
  go: goLanguage,
  golang: goLanguage,
  ruby: rubyLanguage,
  rb: rubyLanguage,
  swift: swiftLanguage,
  powershell: powerShellLanguage,
  ps1: powerShellLanguage,
  pwsh: powerShellLanguage,
  posh: powerShellLanguage,
  dockerfile: dockerFileLanguage,
  docker: dockerFileLanguage,
  diff: diffLanguage,
  patch: diffLanguage,
  lua: luaLanguage,
  r: rLanguage,
  perl: perlLanguage,
  pl: perlLanguage,
  sql: sqlLanguage,
  mysql: mySqlLanguage,
  postgres: pgSqlLanguage,
  postgresql: pgSqlLanguage,
  pgsql: pgSqlLanguage,
  sqlite: sqliteLanguage,
};
const standaloneLegacyLanguages: Partial<Record<LanguageId, Language>> = {
  shell: shellLanguage,
  powershell: powerShellLanguage,
  go: goLanguage,
  java: javaLanguage,
  csharp: csharpLanguage,
  kotlin: kotlinLanguage,
  scala: scalaLanguage,
  dart: dartLanguage,
  ruby: rubyLanguage,
  swift: swiftLanguage,
  lua: luaLanguage,
  perl: perlLanguage,
  r: rLanguage,
  sql: sqlLanguage,
  diff: diffLanguage,
  dockerfile: dockerFileLanguage,
};
const markdownSupport = markdown({
  base: markdownLanguage,
  codeLanguages: (info) => codeFenceLanguage(info),
});

export function codeFenceLanguage(info: string): Language | null {
  const name = info.trim().toLowerCase().split(/\s+/)[0] ?? '';
  switch (name) {
    case 'js':
    case 'javascript':
    case 'mjs':
    case 'cjs':
      return supports.javascript?.language ?? null;
    case 'jsx':
      return supports.jsx?.language ?? null;
    case 'ts':
    case 'typescript':
    case 'mts':
    case 'cts':
      return supports.typescript?.language ?? null;
    case 'tsx':
      return supports.tsx?.language ?? null;
    case 'json':
    case 'jsonc':
      return supports.json?.language ?? null;
    case 'yaml':
    case 'yml':
      return supports.yaml?.language ?? null;
    case 'toml':
      return tomlSupport;
    case 'py':
    case 'python':
      return supports.python?.language ?? null;
    case 'rs':
    case 'rust':
      return supports.rust?.language ?? null;
    case 'c':
    case 'h':
    case 'cc':
    case 'cpp':
    case 'cxx':
    case 'hpp':
    case 'c++':
      return supports.cpp?.language ?? null;
    case 'html':
    case 'htm':
      return supports.html?.language ?? null;
    case 'xml':
      return supports.xml?.language ?? null;
    case 'svg':
      return supports.svg?.language ?? null;
    case 'css':
    case 'scss':
      return supports.css?.language ?? null;
    case 'md':
    case 'markdown':
      return markdownLanguage;
    default:
      return legacyFenceLanguages[name] ?? null;
  }
}

export function languageExtension(language: LanguageId): Extension {
  if (language === 'text' || language === 'image')
    return [];
  if (language === 'markdown')
    return markdownSupport;
  if (language === 'toml')
    return tomlSupport;
  const legacy = standaloneLegacyLanguages[language];
  if (legacy)
    return legacy;
  return supports[language] ?? [];
}

export function detectLanguage(fileName: string): LanguageId {
  const lower = fileName.toLowerCase();
  if (['dockerfile', 'containerfile'].includes(lower))
    return 'dockerfile';
  if (['gemfile', 'rakefile', 'vagrantfile'].includes(lower))
    return 'ruby';
  if (['makefile', '.gitignore', '.gitattributes', '.editorconfig', '.env'].includes(lower))
    return 'text';
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';
  switch (ext) {
    case '.png':
    case '.apng':
    case '.jpg':
    case '.jpeg':
    case '.jfif':
    case '.jpe':
    case '.pjpeg':
    case '.pjp':
    case '.webp':
    case '.gif':
    case '.bmp':
    case '.ico':
    case '.avif':
      return 'image';
    case '.pdf':
      return 'pdf';
    case '.epub':
      return 'epub';
    case '.mp4':
    case '.m4v':
    case '.mov':
    case '.mkv':
    case '.webm':
    case '.avi':
    case '.wmv':
    case '.flv':
    case '.mpg':
    case '.mpeg':
    case '.ogv':
    case '.m3u8':
      return 'video';
    case '.md':
    case '.markdown':
    case '.mdown':
    case '.mkd':
    case '.mdx':
    case '.mkdn':
    case '.mdwn':
    case '.mdtxt':
    case '.rmd':
      return 'markdown';
    case '.json':
    case '.jsonc':
    case '.json5':
    case '.jsonl':
    case '.ndjson':
    case '.geojson':
    case '.har':
      return 'json';
    case '.yaml':
    case '.yml':
      return 'yaml';
    case '.toml':
      return 'toml';
    case '.js':
    case '.mjs':
    case '.cjs':
      return 'javascript';
    case '.jsx':
      return 'jsx';
    case '.ts':
    case '.mts':
    case '.cts':
      return 'typescript';
    case '.tsx':
      return 'tsx';
    case '.py':
    case '.pyw':
    case '.pyi':
      return 'python';
    case '.rs':
      return 'rust';
    case '.c':
    case '.h':
    case '.cc':
    case '.cpp':
    case '.cxx':
    case '.hpp':
    case '.hh':
    case '.hxx':
    case '.ino':
    case '.ipp':
    case '.tpp':
    case '.inl':
      return 'cpp';
    case '.html':
    case '.htm':
    case '.xhtml':
      return 'html';
    case '.css':
    case '.scss':
    case '.sass':
    case '.less':
      return 'css';
    case '.xml':
    case '.xaml':
    case '.plist':
    case '.xsd':
    case '.xsl':
    case '.xslt':
      return 'xml';
    case '.svg':
      return 'svg';
    case '.sh':
    case '.bash':
    case '.zsh':
    case '.ksh':
      return 'shell';
    case '.ps1':
    case '.psm1':
    case '.psd1':
      return 'powershell';
    case '.go':
      return 'go';
    case '.java':
      return 'java';
    case '.cs':
      return 'csharp';
    case '.kt':
    case '.kts':
      return 'kotlin';
    case '.scala':
    case '.sc':
    case '.sbt':
      return 'scala';
    case '.dart':
      return 'dart';
    case '.rb':
    case '.rake':
    case '.gemspec':
      return 'ruby';
    case '.swift':
      return 'swift';
    case '.lua':
      return 'lua';
    case '.pl':
    case '.pm':
      return 'perl';
    case '.r':
      return 'r';
    case '.sql':
      return 'sql';
    case '.diff':
    case '.patch':
      return 'diff';
    case '.dockerfile':
      return 'dockerfile';
    default:
      return 'text';
  }
}

export function languageLabel(language: LanguageId): string {
  switch (language) {
    case 'markdown':
      return 'Markdown';
    case 'text':
      return '纯文本';
    case 'pdf':
      return 'PDF';
    case 'epub':
      return 'EPUB';
    case 'video':
      return '视频';
    case 'json':
      return 'JSON';
    case 'yaml':
      return 'YAML';
    case 'toml':
      return 'TOML';
    case 'javascript':
      return 'JavaScript';
    case 'typescript':
      return 'TypeScript';
    case 'jsx':
      return 'JavaScript JSX';
    case 'tsx':
      return 'TypeScript JSX';
    case 'python':
      return 'Python';
    case 'rust':
      return 'Rust';
    case 'cpp':
      return 'C / C++';
    case 'html':
      return 'HTML';
    case 'css':
      return 'CSS';
    case 'xml':
      return 'XML';
    case 'svg':
      return 'SVG';
    case 'image':
      return '图片';
    case 'shell':
      return 'Shell';
    case 'powershell':
      return 'PowerShell';
    case 'go':
      return 'Go';
    case 'java':
      return 'Java';
    case 'csharp':
      return 'C#';
    case 'kotlin':
      return 'Kotlin';
    case 'scala':
      return 'Scala';
    case 'dart':
      return 'Dart';
    case 'ruby':
      return 'Ruby';
    case 'swift':
      return 'Swift';
    case 'lua':
      return 'Lua';
    case 'perl':
      return 'Perl';
    case 'r':
      return 'R';
    case 'sql':
      return 'SQL';
    case 'diff':
      return 'Diff';
    case 'dockerfile':
      return 'Dockerfile';
    case 'image':
      return '图片';
  }
}

export function languageFromMimeOrName(name: string): LanguageId {
  return detectLanguage(name);
}
