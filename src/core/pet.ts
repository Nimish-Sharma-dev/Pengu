import { Spring } from './spring';
import { drawPenguin, drawShadow, EyeKind, Fx, Glyph, GROUND, LH, LW } from './sprite';
import { bus } from './bus';
import { native, Rect } from './native';
import { World } from './world';
import { clamp, rand } from './util';

/** CSS pixels per art pixel. 4 is crisp at 100/125/150/200% Windows scaling. */
export const SCALE = 4;

/** A state is a long-lived mode (idle, walk, sleep, held...). Plugins can register new ones. */
export interface PetState {
  name: string;
  enter?(p: Pet, arg?: any): void;
  update(p: Pet, dt: number): void;
  exit?(p: Pet): void;
}
/** A clip is a short scripted animation (wave, stretch, hop...). Plugins can register new ones. */
export interface Clip {
  duration: number;
  start?(p: Pet): void;
  update?(p: Pet, t: number, dt: number): void; // t = 0..1
  end?(p: Pet): void;
}

export class Pet {
  // --- placement (CSS px, relative to the overlay window; y = feet) ---
  x = 0; y = 0; vx = 0; vy = 0; offY = 0;
  facing: 1 | -1 = 1;
  home = { x: 0 };
  visible = false;
  talking = false;

  // --- inner life ---
  mood = { energy: 0.8, boredom: 0, affection: 0.5 };

  // --- animated pose values ---
  s = {
    squash: new Spring(1, 1, 320, 20),
    lean: new Spring(0, 0, 200, 16),
    wingL: new Spring(0, 0, 260, 16),
    wingR: new Spring(0, 0, 260, 16),
    hang: new Spring(0, 0, 200, 18),
    dangle: new Spring(0, 0, 70, 5),
    lookX: new Spring(0, 0, 140, 18),
    lookY: new Spring(0, 0, 140, 18),
  };
  eyesForce: EyeKind | null = null;
  beakOpen = false;
  walkPhase = 0;
  walking = false;
  fx: Fx[] = [];

  // --- input / environment ---
  pointer = { x: 0, y: 0 };
  cursor: { x: number; y: number } | null = null;
  grab = { dx: 0, dy: 0 };
  shaken = false;

  // --- state machine ---
  stateName = 'none';
  stateTime = 0;
  time = 0;
  /** scratch space for the current state/clip */
  mem: Record<string, any> = {};
  states = new Map<string, PetState>();
  clips = new Map<string, Clip>();
  private state: PetState | null = null;

  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private shadowEl: HTMLCanvasElement;
  private shadowCtx: CanvasRenderingContext2D;
  private shadowKey = -1;
  private blinkIn = 2;
  private blinkT = 0;
  private summoning = false;

  constructor(stage: HTMLElement, public world: World) {
    this.shadowEl = document.createElement('canvas');
    this.shadowEl.className = 'shadow';
    this.shadowEl.width = 24; this.shadowEl.height = 6;
    this.shadowEl.style.width = `${24 * SCALE}px`; this.shadowEl.style.height = `${6 * SCALE}px`;
    this.shadowCtx = this.shadowEl.getContext('2d')!;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'pet';
    this.canvas.width = LW; this.canvas.height = LH;
    this.canvas.style.width = `${LW * SCALE}px`; this.canvas.style.height = `${LH * SCALE}px`;
    this.ctx = this.canvas.getContext('2d')!;

    stage.append(this.shadowEl, this.canvas);
    this.home.x = Math.round(world.width * 0.72);
    this.bindInput();
  }

  // ------------------------------------------------------------------ registry
  registerState(s: PetState) { this.states.set(s.name, s); }
  registerClip(name: string, c: Clip) { this.clips.set(name, c); }

  // ------------------------------------------------------------------ lifecycle
  async summon() {
    if (this.visible || this.summoning) return;
    this.summoning = true;
    await native.showOverlay();
    this.summoning = false;
    this.visible = true;
    this.canvas.style.display = 'block';
    this.shadowEl.style.display = 'block';
    this.x = clamp(this.home.x, 60, this.world.width - 60);
    this.y = -140;
    this.offY = 0;
    this.go('fall', { vx: 0, vy: 200, after: 'wave' });
    bus.emit('pet:summon');
  }
  dismiss() {
    if (!this.visible || this.stateName === 'despawn') return;
    this.go('despawn');
  }
  finishDismiss() {
    this.visible = false;
    this.canvas.style.display = 'none';
    this.shadowEl.style.display = 'none';
    this.talking = false;
    native.hideOverlay();
    bus.emit('pet:hidden');
  }

  // ------------------------------------------------------------------ state machine
  go(name: string, arg?: any) {
    const next = this.states.get(name);
    if (!next) { console.warn('[pet] unknown state', name); return; }
    const from = this.stateName;
    this.state?.exit?.(this);
    this.resetPose();
    this.state = next;
    this.stateName = name;
    this.stateTime = 0;
    this.mem = {};
    next.enter?.(this, arg);
    bus.emit('pet:state', { from, to: name });
  }
  resetPose() {
    const s = this.s;
    s.squash.target = 1; s.lean.target = 0; s.wingL.target = 0; s.wingR.target = 0;
    s.hang.target = 0; s.dangle.target = 0; s.lookX.target = 0; s.lookY.target = 0;
    this.eyesForce = null; this.beakOpen = false; this.walking = false; this.offY = 0;
  }
  /** Play a registered clip. Returns false if the pet is busy (held, falling, leaving). */
  play(name: string, opts: { force?: boolean } = {}): boolean {
    if (!this.visible || !this.clips.has(name)) return false;
    if (['held', 'fall', 'despawn'].includes(this.stateName)) return false;
    if (!opts.force && !['idle', 'walk', 'sleep'].includes(this.stateName)) return false;
    this.go('clip', { name });
    return true;
  }
  wake() { if (this.stateName === 'sleep') this.go('idle'); }

  /** Keep the pet standing on whatever surface is under him; fall if it vanished. */
  checkSupport() {
    const sf = this.world.surfaceAt(this.x, this.y);
    if (sf.y > this.y + 2) this.go('fall', { vx: 0, vy: 0 });
    else this.y += (sf.y - this.y) * 0.4;
  }
  followCursor() {
    const c = this.cursor;
    if (!c) { this.s.lookX.target = 0; this.s.lookY.target = 0; return; }
    const dx = c.x - this.x, dy = c.y - (this.y - 18 * SCALE);
    if (Math.hypot(dx, dy) > 700) { this.s.lookX.target = 0; this.s.lookY.target = 0; return; }
    this.s.lookX.target = clamp(dx / 120, -1, 1);
    this.s.lookY.target = clamp(dy / 120, -1, 1);
  }
  setCursor(x: number, y: number) { this.cursor = { x, y }; }

  spawnFx(glyph: Glyph, o: Partial<Fx> & { life: number }) {
    this.fx.push({ glyph, x: 24, y: 14, vx: 0, vy: 0, age: 0, ...o });
  }

  // ------------------------------------------------------------------ frame
  update(dt: number) {
    this.time += dt;
    if (!this.visible || !this.state) return;
    this.stateTime += dt;
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkT = 0.13; this.blinkIn = rand(2, 5.5); }
    if (this.blinkT > 0) this.blinkT -= dt;

    this.state.update(this, dt);
    for (const k of Object.keys(this.s) as (keyof typeof this.s)[]) this.s[k].update(dt);
    for (const f of this.fx) {
      f.age += dt;
      if (f.orbit) {
        const a = f.orbit.phase + f.age * f.orbit.speed;
        f.x = 24 + Math.cos(a) * f.orbit.r; f.y = f.orbit.cy + Math.sin(a) * 2;
      } else { f.x += f.vx * dt; f.y += f.vy * dt; }
    }
    this.fx = this.fx.filter((f) => f.age < f.life);
    this.render();
  }

  private render() {
    const s = this.s;
    const eyes: EyeKind = this.eyesForce ?? (this.blinkT > 0 ? 'blink' : 'open');
    drawPenguin(this.ctx, {
      squash: s.squash.x, lean: s.lean.x, walk: this.walkPhase, walking: this.walking, eyes,
      lookX: s.lookX.x, lookY: s.lookY.x, wingL: s.wingL.x, wingR: s.wingR.x,
      beak: this.talking ? (Math.sin(this.time * 20) > 0 ? 1 : 0) : this.beakOpen ? 1 : 0,
      hang: s.hang.x, dangle: s.dangle.x, fx: this.fx,
    });
    const X = Math.round(this.x - (LW / 2) * SCALE);
    const Y = Math.round(this.y + this.offY - (GROUND + 1) * SCALE);
    this.canvas.style.transform = `translate3d(${X}px,${Y}px,0) scaleX(${this.facing})`;

    const sup = this.world.surfaceAt(this.x, this.y - 4);
    const air = clamp((sup.y - (this.y + this.offY)) / 160, 0, 1);
    const key = Math.round(air * 8);
    if (key !== this.shadowKey) { this.shadowKey = key; drawShadow(this.shadowCtx, key / 8); }
    this.shadowEl.style.transform =
      `translate3d(${Math.round(this.x - 12 * SCALE)}px,${Math.round(sup.y - 3 * SCALE)}px,0)`;
  }

  hitRect(): Rect | null {
    if (!this.visible) return null;
    return { x: this.x - 11 * SCALE, y: this.y + this.offY - 24 * SCALE, w: 22 * SCALE, h: 25 * SCALE };
  }

  // ------------------------------------------------------------------ input
  private bindInput() {
    const c = this.canvas;
    type Down = { sx: number; sy: number; dragging: boolean; timer: number; samples: { x: number; y: number; t: number }[] };
    let down: Down | null = null;
    let lastDx = 0, lastSign = 0;
    let flips: number[] = [];
    let clicks: number[] = [];

    c.addEventListener('contextmenu', (e) => { e.preventDefault(); bus.emit('pet:contextmenu', { x: e.clientX, y: e.clientY }); });

    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !this.visible || this.stateName === 'despawn') return;
      c.setPointerCapture(e.pointerId);
      native.setCapture(true);
      this.wake();
      this.pointer = { x: e.clientX, y: e.clientY };
      const d: Down = { sx: e.clientX, sy: e.clientY, dragging: false, timer: 0, samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
      d.timer = window.setTimeout(() => {
        if (down === d && !d.dragging && ['idle', 'walk', 'clip'].includes(this.stateName)) this.go('petted');
      }, 450);
      down = d; flips = []; lastSign = 0; lastDx = e.clientX;
    });

    c.addEventListener('pointermove', (e) => {
      if (!down) return;
      this.pointer = { x: e.clientX, y: e.clientY };
      const now = performance.now();
      down.samples.push({ x: e.clientX, y: e.clientY, t: now });
      if (down.samples.length > 12) down.samples.shift();
      if (!down.dragging && Math.hypot(e.clientX - down.sx, e.clientY - down.sy) > 6) {
        down.dragging = true;
        clearTimeout(down.timer);
        this.shaken = false;
        this.go('held', { dx: this.x - e.clientX, dy: this.y - e.clientY });
      }
      if (down.dragging) {
        const dx = e.clientX - lastDx;
        const sign = Math.abs(dx) > 6 ? Math.sign(dx) : 0;
        if (sign !== 0) {
          if (lastSign !== 0 && sign !== lastSign) {
            flips.push(now);
            flips = flips.filter((t) => now - t < 900);
            if (flips.length >= 5 && !this.shaken) { this.shaken = true; bus.emit('pet:shaken'); }
          }
          lastSign = sign; lastDx = e.clientX;
        }
      }
    });

    const end = (e: PointerEvent) => {
      if (!down) return;
      const d = down; down = null;
      clearTimeout(d.timer);
      try { c.releasePointerCapture(e.pointerId); } catch { /* already released */ }
      native.setCapture(false);

      if (d.dragging) {
        const now = performance.now();
        const recent = d.samples.filter((s) => now - s.t < 90);
        let vx = 0, vy = 0;
        if (recent.length >= 2) {
          const a = recent[0], b = recent[recent.length - 1];
          const dt = Math.max(0.016, (b.t - a.t) / 1000);
          vx = clamp((b.x - a.x) / dt, -2400, 2400); vy = clamp((b.y - a.y) / dt, -2400, 2400);
        }
        this.home.x = this.x;
        const after = this.shaken ? 'dizzy' : undefined;
        this.shaken = false;
        this.go('fall', { vx, vy, after });
        bus.emit('pet:dropped', { x: this.x, y: this.y });
      } else if (this.stateName === 'petted') {
        this.go('idle');
      } else {
        const now = Date.now();
        clicks = clicks.filter((t) => now - t < 1200); clicks.push(now);
        bus.emit('pet:poke', { count: clicks.length });
        this.mood.boredom = 0;
        const quick = clicks.length >= 2 && now - clicks[clicks.length - 2] < 380;
        this.play(quick ? 'dance' : 'surprise', { force: true });
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  }
}
