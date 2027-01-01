import type { Text } from '@codemirror/state';
import type { ShiroEditor } from './editor';

export type LanguageId =
  | 'markdown'
  | 'text'
  | 'json'
  | 'yaml'
  | 'toml'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'python'
  | 'rust'
  | 'cpp'
  | 'html'
  | 'css'
  | 'xml'
  | 'svg'
  | 'shell'
  | 'powershell'
  | 'go'
  | 'java'
  | 'csharp'
  | 'kotlin'
  | 'scala'
  | 'dart'
  | 'ruby'
  | 'swift'
  | 'lua'
  | 'perl'
  | 'r'
  | 'sql'
  | 'diff'
  | 'dockerfile'
  | 'image'
  | 'pdf'
  | 'epub'
  | 'video';

export type EncodingId = 'utf-8' | 'utf-16le' | 'utf-16be' | 'gb18030' | 'ansi';
export type EolId = 'crlf' | 'lf' | 'cr';

export interface OpenedFile {
  id: string;
  path: string;
  name: string;
  kind: 'markdown' | 'text' | 'image' | 'pdf' | 'epub' | 'video';
  content?: string;
  dataUrl?: string;
  mime?: string;
  size: number;
  encoding?: EncodingId;
  encodingLabel?: string;
  bom?: boolean;
  eol?: EolId;
  dirToken?: string;
  playlist?: string[];
}

export type FileListKind = 'image' | 'video' | 'pdf' | 'epub' | 'text' | 'other' | 'folder';

export interface FileListEntry {
  path: string;
  name: string;
  kind: FileListKind;
}

export interface FolderListing {
  directory: string;
  entries: FileListEntry[];
}

export interface ImageState {
  dataUrl: string;
  mime: string;
  size: number;
  zoom: number;
  fit: boolean;
  width: number;
  height: number;
  playlist: string[];
  index: number;
}

export interface BookState {
  size: number;
  mime: string;
  chapter?: string;
}

export interface VideoState {
  size: number;
  mime: string;
  playlist: string[];
  index: number;
}

export interface Tab {
  id: string;
  path: string | null;
  name: string;
  kind: 'markdown' | 'text' | 'image' | 'pdf' | 'epub' | 'video';
  language: LanguageId;
  markdownRich: boolean;
  htmlPreview?: boolean;
  wrap: boolean;
  encoding: EncodingId;
  bom: boolean;
  eol: EolId;
  encodingLabel: string;
  dirToken: string | null;
  editor: ShiroEditor | null;
  pane: HTMLElement;
  dirty: boolean;
  savedDoc: Text | null;
  savedMeta: string;
  image?: ImageState;
  book?: BookState;
  video?: VideoState;
  dispose?: () => void;
  words: number;
  chars: number;
  lines: number;
}

export interface InitMessage {
  type: 'init';
  files: string[];
  maximized: boolean;
}

export type HostEvent =
  | InitMessage
  | { type: 'windowState'; maximized: boolean }
  | { type: 'requestClose' };

export interface HostResponse {
  type: 'response';
  reqId: number;
  ok: boolean;
  data?: unknown;
  error?: string;
  code?: string;
  path?: string;
}

export interface OpenFileResult extends OpenedFile {}
