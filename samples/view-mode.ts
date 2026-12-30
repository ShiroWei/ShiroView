type ViewMode = 'rich' | 'source';

export interface DocumentState {
  name: string;
  mode: ViewMode;
  dirty: boolean;
}

export function switchMode(mode: ViewMode): string {
  return mode === 'rich' ? '实时预览' : '源码';
}

const document: DocumentState = {
  name: 'README.md',
  mode: 'rich',
  dirty: false,
};

console.log(switchMode(document.mode));
