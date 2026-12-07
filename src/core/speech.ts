import { Pet, SCALE } from './pet';
import { bus } from './bus';
import { settings } from './settings';
import { clamp, inTimeRange } from './util';
import { Rect } from './native';

export interface SpeechButton { label: string; value: string }
export interface SpeechInput {
  text: string;
  /** low: dropped if over budget | normal: waits for budget | urgent: bypasses budget */
  priority?: 'low' | 'normal' | 'urgent';
  source?: string;
  ttl?: number;               // ms to stay after typing finishes
  wake?: boolean;             // show the pet first if he is hidden
  anim?: string;              // clip to play when the bubble appears
  buttons?: SpeechButton[];
  onChoice?: (value: string) => void;
  maxWaitMs?: number;         // how long a queued item may wait
}
interface Queued extends SpeechInput { queuedAt: number }

/**
 * Every word the pet says goes through here, so he can never get chatty by accident.
 * Settings (editable from the dashboard):
 *   speech.maxPerHour (4)  speech.minGapMin (10)  speech.quietFrom ("23:00")  speech.quietTo ("07:00")  speech.dnd (false)
 */
export class SpeechQueue {
  private queue: Queued[] = [];
  private history: number[] = [];
  private suspended = new Set<string>();
  private cur: null | { item: Queued; typed: number; shown: number; idle: number; ttl: number; closing: boolean; w: number; h: number; box: Rect } = null;
  private nextOkAt = 0;
  private flushIn = 0;
  private wrap = document.createElement('div');
  private bubble = document.createElement('div');
  private typedEl = document.createElement('span');
  private restEl = document.createElement('span');
  private btnRow = document.createElement('div');

  constructor(stage: HTMLElement, private pet: Pet) {
    this.wrap.className = 'bubble-wrap';
    this.bubble.className = 'bubble';
    this.restEl.className = 'rest';
    this.btnRow.className = 'btns';
    this.bubble.append(this.typedEl, this.restEl, this.btnRow);
    this.wrap.append(this.bubble);
    stage.append(this.wrap);
    this.bubble.addEventListener('click', () => { if (!this.cur?.item.buttons?.length) this.close(); });
  }

  /** Returns true if accepted (shown now or queued). */
  say(input: SpeechInput): boolean {
    const item: Queued = { priority: 'normal', ...input, queuedAt: Date.now() };
    if (item.priority !== 'urgent') {
      if (settings.get('speech.dnd', false) || !this.pet.visible) return false;
      if (item.priority === 'low' && !this.budgetOk()) { bus.emit('speech:dropped', item); return false; }
    }
    if (this.queue.some((q) => q.text === item.text) || this.cur?.item.text === item.text) return false;
    this.queue.push(item);
    this.flush();
    return true;
  }
  /** Let other code (e.g. a fullscreen detector) mute the pet: setSuspended('fullscreen', true). */
  setSuspended(key: string, on: boolean) { on ? this.suspended.add(key) : this.suspended.delete(key); }

  private budgetOk(): boolean {
    const now = Date.now();
    this.history = this.history.filter((t) => now - t < 3_600_000);
    if (this.history.length >= settings.get('speech.maxPerHour', 4)) return false;
    const gap = settings.get('speech.minGapMin', 10) * 60_000;
    if (this.history.length && now - this.history[this.history.length - 1] < gap) return false;
    if (inTimeRange(settings.get('speech.quietFrom', '23:00'), settings.get('speech.quietTo', '07:00'))) return false;
    return true;
  }

  private flush() {
    if (this.cur || this.suspended.size || performance.now() < this.nextOkAt) return;
    const now = Date.now();
    if (!this.pet.visible) this.queue = this.queue.filter((q) => q.priority === 'urgent');
    this.queue = this.queue.filter((q) => q.priority === 'urgent' || now - q.queuedAt < (q.maxWaitMs ?? 20 * 60_000));
    let pick = this.queue.findIndex((q) => q.priority === 'urgent');
    if (pick < 0) {
      if (!this.queue.length || !this.budgetOk()) return;
      pick = 0;
    }
    const item = this.queue[pick];
    if (!this.pet.visible) { if (item.wake) void this.pet.summon(); return; }
    if (['despawn', 'held', 'fall'].includes(this.pet.stateName)) return;
    this.queue.splice(pick, 1);
    this.show(item);
  }

  private show(item: Queued) {
    this.typedEl.textContent = '';
    this.restEl.textContent = item.text;
    this.btnRow.replaceChildren();
    for (const b of item.buttons ?? []) {
      const el = document.createElement('button');
      el.textContent = b.label;
      el.addEventListener('click', (e) => { e.stopPropagation(); item.onChoice?.(b.value); this.close(); });
      this.btnRow.append(el);
    }
    this.wrap.style.display = 'block';
    this.bubble.className = 'bubble';
    const w = this.bubble.offsetWidth, h = this.bubble.offsetHeight;
    void this.bubble.offsetWidth;
    this.bubble.className = 'bubble in';
    const ttl = item.ttl ?? (item.buttons?.length ? 30_000 : Math.max(3500, item.text.length * 80));
    this.cur = { item, typed: 0, shown: 0, idle: 0, ttl, closing: false, w, h, box: { x: 0, y: 0, w, h } };
    this.history.push(Date.now());
    this.pet.wake();
    if (item.anim) this.pet.play(item.anim, { force: true });
    bus.emit('speech:shown', { text: item.text, source: item.source });
  }

  private close() {
    const c = this.cur;
    if (!c || c.closing) return;
    c.closing = true;
    this.pet.talking = false;
    this.bubble.className = 'bubble out';
    window.setTimeout(() => {
      this.wrap.style.display = 'none';
      this.cur = null;
      this.nextOkAt = performance.now() + 700;
      bus.emit('speech:closed');
    }, 170);
  }

  update(dt: number) {
    this.flushIn -= dt;
    if (this.flushIn <= 0) { this.flushIn = 1; this.flush(); }
    const c = this.cur;
    if (!c) { return; }
    if (!this.pet.visible) { this.close(); return; }

    if (!c.closing) {
      const total = c.item.text.length;
      const before = Math.floor(c.typed);
      c.typed = Math.min(total, c.typed + dt * 34);
      const n = Math.floor(c.typed);
      if (n !== before) {
        this.typedEl.textContent = c.item.text.slice(0, n);
        this.restEl.textContent = c.item.text.slice(n);
      }
      this.pet.talking = n < total;
      if (n >= total) { c.idle += dt * 1000; if (c.idle > c.ttl) this.close(); }
    }

    const p = this.pet;
    const left = clamp(p.x - c.w / 2, 14, window.innerWidth - c.w - 14);
    const top = Math.max(14, p.y + p.offY - 24 * SCALE - c.h - 22);
    this.wrap.style.transform = `translate3d(${Math.round(left)}px,${Math.round(top)}px,0)`;
    this.bubble.style.setProperty('--tx', `${clamp(Math.round((p.x - left - 4) / 4) * 4, 12, c.w - 28)}px`);
    c.box = { x: left - 6, y: top - 6, w: c.w + 12, h: c.h + 28 };
  }

  rect(): Rect | null { return this.cur && !this.cur.closing ? this.cur.box : null; }
}
