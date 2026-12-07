const KEY = 'pet.settings.v1';
const SCHEMA_KEY = 'pet.schemas.v1';
type Fn = (v: unknown) => void;

/**
 * Key/value settings persisted in localStorage. The dashboard window (same origin) edits the
 * same store; the `storage` event keeps both windows in sync.
 * To move to SQLite/JSON-on-disk later, only this file changes.
 */
export class Settings {
  private data: Record<string, unknown> = {};
  private subs = new Map<string, Set<Fn>>();

  constructor() {
    this.load();
    window.addEventListener('storage', (e) => {
      if (e.key !== KEY) return;
      const old = this.data;
      this.load();
      for (const k of new Set([...Object.keys(old), ...Object.keys(this.data)])) {
        if (JSON.stringify(old[k]) !== JSON.stringify(this.data[k])) this.notify(k);
      }
    });
  }
  private load() {
    try { this.data = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { this.data = {}; }
  }
  get<T>(key: string, fallback: T): T {
    const v = this.data[key];
    return (v === undefined ? fallback : v) as T;
  }
  set(key: string, value: unknown) {
    this.data[key] = value;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full or blocked */ }
    this.notify(key);
  }
  onChange(key: string, fn: Fn): () => void {
    if (!this.subs.has(key)) this.subs.set(key, new Set());
    this.subs.get(key)!.add(fn);
    return () => this.subs.get(key)?.delete(fn);
  }
  private notify(key: string) { this.subs.get(key)?.forEach((fn) => fn(this.data[key])); }

  /** Plugins publish their settings schema so the dashboard can render forms automatically. */
  publishSchemas(schemas: unknown) {
    try { localStorage.setItem(SCHEMA_KEY, JSON.stringify(schemas)); } catch { /* ignore */ }
  }
}
export const settings = new Settings();
