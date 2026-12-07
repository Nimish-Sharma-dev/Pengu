import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface Rect { x: number; y: number; w: number; h: number }

/**
 * The ONLY file that talks to Rust. In a plain browser (npm run dev) every call
 * degrades gracefully so you can iterate on animations without compiling Rust.
 */
export const native = {
  setHitRects: (rects: Rect[]) => (isTauri ? invoke('set_hit_rects', { rects }) : Promise.resolve()),
  setCapture: (on: boolean) => (isTauri ? invoke('set_capture', { on }) : Promise.resolve()),
  showOverlay: () => (isTauri ? invoke('show_overlay') : Promise.resolve()),
  hideOverlay: () => (isTauri ? invoke('hide_overlay') : Promise.resolve()),

  /** Call any Rust command you add later (file access, window list, clipboard...). */
  invoke: <T,>(cmd: string, args?: Record<string, unknown>): Promise<T> => invoke<T>(cmd, args),

  /** Fetch a URL through Rust (no CORS limits). Use this for scraping / APIs / LLM calls. */
  httpGet: (url: string): Promise<string> =>
    isTauri ? invoke<string>('http_get', { url }) : fetch(url).then((r) => r.text()),

  on: <T,>(event: string, fn: (payload: T) => void) => {
    if (isTauri) void listen<T>(event, (e) => fn(e.payload));
  },
};
