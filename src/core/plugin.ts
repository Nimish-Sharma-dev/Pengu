import type { Pet, PetState, Clip } from './pet';
import type { Brain, Behavior } from './brain';
import type { SpeechQueue, SpeechInput } from './speech';
import type { World } from './world';
import type { EventBus } from './bus';
import { Settings } from './settings';
import { native } from './native';

// ---- settings schema: the dashboard renders forms from this, so new plugins need zero UI code ----
export type SettingField =
  | { key: string; label: string; type: 'toggle'; default: boolean }
  | { key: string; label: string; type: 'number'; default: number; min?: number; max?: number; step?: number }
  | { key: string; label: string; type: 'text'; default: string }
  | { key: string; label: string; type: 'select'; default: string; options: string[] }
  | { key: string; label: string; type: 'list'; default: Record<string, unknown>[]; itemSchema: SettingField[] };

export interface PluginContext {
  id: string;
  pet: Pet;
  world: World;
  /** Speak through the budgeted queue. Accepts a string or a full SpeechInput. */
  say(input: string | SpeechInput, extra?: Partial<SpeechInput>): boolean;
  on(event: string, fn: (payload: any) => void): () => void;
  emit(event: string, payload?: unknown): void;
  every(ms: number, fn: () => void): () => void;
  after(ms: number, fn: () => void): () => void;
  /** Per-plugin settings. get() falls back to the default declared in the schema. */
  settings: { get<T>(key: string, fallback?: T): T; set(key: string, value: unknown): void; onChange(key: string, fn: (v: unknown) => void): () => void };
  /** Internet access through Rust (no CORS). Use for RSS, JSON APIs, scraping, LLM endpoints... */
  http: { get(url: string): Promise<string>; json<T>(url: string): Promise<T> };
  /** Call any custom Rust command. */
  invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
  registerBehavior(b: Behavior): void;
  registerState(s: PetState): void;
  registerClip(name: string, c: Clip): void;
  setSpeechSuspended(key: string, on: boolean): void;
}

export interface PetPlugin {
  id: string;
  name: string;
  description?: string;
  settings?: SettingField[];
  /** Return a cleanup function if you hold resources the context does not track. */
  setup(ctx: PluginContext): void | (() => void) | Promise<void | (() => void)>;
}
export const definePlugin = (p: PetPlugin) => p;

export interface Core { pet: Pet; speech: SpeechQueue; brain: Brain; world: World; bus: EventBus; settings: Settings }

/** Loads plugins, isolates their failures, and tears everything down when one is disabled. */
export class PluginHost {
  private active = new Map<string, Array<() => void>>();
  constructor(private core: Core, private plugins: PetPlugin[]) {}

  async start() {
    const { settings } = this.core;
    settings.publishSchemas(this.plugins.map((p) => ({ id: p.id, name: p.name, description: p.description ?? '', fields: p.settings ?? [] })));
    for (const p of this.plugins) {
      const key = `plugin.${p.id}.enabled`;
      settings.onChange(key, (v) => (v === false ? this.disable(p.id) : void this.enable(p)));
      if (settings.get(key, true)) await this.enable(p);
    }
  }

  private async enable(p: PetPlugin) {
    if (this.active.has(p.id)) return;
    const disposers: Array<() => void> = [];
    this.active.set(p.id, disposers);
    try {
      const cleanup = await p.setup(this.makeCtx(p, disposers));
      if (typeof cleanup === 'function') disposers.push(cleanup);
      console.info(`[plugin] ${p.id} enabled`);
    } catch (e) {
      console.error(`[plugin] ${p.id} failed to start`, e);
      this.disable(p.id);
    }
  }

  disable(id: string) {
    const d = this.active.get(id);
    if (!d) return;
    d.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    this.active.delete(id);
  }

  private makeCtx(p: PetPlugin, d: Array<() => void>): PluginContext {
    const { pet, speech, brain, bus, settings, world } = this.core;
    const defaults: Record<string, unknown> = Object.fromEntries((p.settings ?? []).map((f) => [f.key, f.default]));
    const k = (key: string) => `plugin.${p.id}.${key}`;
    return {
      id: p.id, pet, world,
      say: (input, extra) =>
        speech.say(typeof input === 'string' ? { text: input, source: p.id, ...extra } : { source: p.id, ...input, ...extra }),
      on: (evt, fn) => { const off = bus.on(evt, fn); d.push(off); return off; },
      emit: (evt, payload) => bus.emit(evt, payload),
      every: (ms, fn) => { const t = window.setInterval(fn, ms); const off = () => clearInterval(t); d.push(off); return off; },
      after: (ms, fn) => { const t = window.setTimeout(fn, ms); const off = () => clearTimeout(t); d.push(off); return off; },
      settings: {
        get: <T,>(key: string, fallback?: T) => settings.get<T>(k(key), (defaults[key] ?? fallback) as T),
        set: (key, v) => settings.set(k(key), v),
        onChange: (key, fn) => settings.onChange(k(key), fn),
      },
      http: {
        get: (url) => native.httpGet(url),
        json: async <T,>(url: string) => JSON.parse(await native.httpGet(url)) as T,
      },
      invoke: native.invoke,
      registerBehavior: (b) => { const id = `${p.id}.${b.id}`; brain.register({ ...b, id }); d.push(() => brain.unregister(id)); },
      registerState: (s) => { pet.registerState(s); d.push(() => pet.states.delete(s.name)); },
      registerClip: (name, c) => { pet.registerClip(name, c); d.push(() => pet.clips.delete(name)); },
      setSpeechSuspended: (key, on) => speech.setSuspended(`${p.id}:${key}`, on),
    };
  }
}
