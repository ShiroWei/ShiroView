import type { HostEvent, HostResponse } from './types';

interface WebView2MessageEvent extends MessageEvent {
  data: unknown;
}

interface WebView2 {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (event: WebView2MessageEvent) => void): void;
}

declare global {
  interface Window {
    chrome?: {
      webview?: WebView2;
    };
  }
}

export class HostError extends Error {
  readonly code: string;
  readonly path?: string;

  constructor(message: string, code = 'unknown', path?: string) {
    super(message);
    this.name = 'HostError';
    this.code = code;
    this.path = path;
  }
}

type EventHandler = (event: HostEvent) => void;

const pending = new Map<number, { resolve: (data: any) => void; reject: (error: HostError) => void }>();
const handlers = new Set<EventHandler>();
let nextRequestId = 1;
let listening = false;

export function hasHost(): boolean {
  return Boolean(window.chrome?.webview);
}

export function initHost(): void {
  if (listening)
    return;
  const webview = window.chrome?.webview;
  if (!webview)
    return;
  listening = true;
  webview.addEventListener('message', (event) => {
    const message = event.data as HostResponse | HostEvent | null;
    if (!message || typeof message !== 'object')
      return;
    if ((message as HostResponse).type === 'response') {
      const response = message as HostResponse;
      const waiting = pending.get(response.reqId);
      if (!waiting)
        return;
      pending.delete(response.reqId);
      if (response.ok) {
        waiting.resolve(response.data);
      } else {
        waiting.reject(new HostError(response.error || '操作失败。', response.code || 'unknown', response.path));
      }
      return;
    }
    for (const handler of handlers)
      handler(message as HostEvent);
  });
}

export function onHostEvent(handler: EventHandler): () => void {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

export function postHost(type: string, payload: Record<string, unknown> = {}): void {
  window.chrome?.webview?.postMessage({ type, ...payload });
}

export function callHost<T = unknown>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
  const webview = window.chrome?.webview;
  if (!webview)
    return Promise.reject(new HostError('当前页面不在 ShiroView 宿主中运行。', 'no_host'));
  return new Promise<T>((resolve, reject) => {
    const reqId = nextRequestId++;
    pending.set(reqId, { resolve, reject });
    webview.postMessage({ type, ...payload, reqId });
  });
}
