import { Pet } from './pet';
import { rand } from './util';
import { bus } from './bus';

export interface Behavior {
  id: string;
  /** relative chance of being picked */
  weight: number | ((p: Pet) => number);
  cooldownMs?: number;
  when?: (p: Pet, brain: Brain) => boolean;
  run: (p: Pet) => void;
}

/**
 * Decides what the pet does on his own. Only acts while idle, and only after a random quiet period,
 * so he feels alive but never busy. Plugins add behaviors with ctx.registerBehavior().
 */
export class Brain {
  behaviors: Behavior[] = [];
  idleFor = 0;
  /** seconds since the user last touched or was spoken to by the pet */
  sinceInteraction = 0;
  private threshold = rand(12, 30);
  private roll = 0;
  private wasIdle = false;
  private last = new Map<string, number>();

  constructor(private pet: Pet) {
    const reset = () => { this.sinceInteraction = 0; };
    ['pet:poke', 'pet:picked', 'pet:petted', 'pet:summon', 'speech:shown'].forEach((e) => bus.on(e, reset));
  }

  register(b: Behavior) { this.unregister(b.id); this.behaviors.push(b); }
  unregister(id: string) { this.behaviors = this.behaviors.filter((b) => b.id !== id); }
  trigger(id: string) { this.behaviors.find((b) => b.id === id)?.run(this.pet); }

  update(dt: number) {
    const p = this.pet;
    if (p.visible) this.sinceInteraction += dt;
    // slow mood drift: lower energy at night
    const h = new Date().getHours();
    const energyTarget = h >= 23 || h < 7 ? 0.25 : 0.85;
    p.mood.energy += (energyTarget - p.mood.energy) * Math.min(1, dt * 0.01);

    if (!p.visible || p.stateName !== 'idle') {
      if (this.wasIdle) { this.wasIdle = false; this.idleFor = 0; this.threshold = rand(12, 30); }
      return;
    }
    this.wasIdle = true;
    this.idleFor += dt;
    if (this.idleFor < this.threshold) return;
    this.roll -= dt;
    if (this.roll > 0) return;
    this.roll = 2;
    if (Math.random() > 0.4) return;

    const now = Date.now();
    const eligible = this.behaviors.filter(
      (b) => now - (this.last.get(b.id) ?? 0) >= (b.cooldownMs ?? 0) && (b.when?.(p, this) ?? true),
    );
    const weights = eligible.map((b) => (typeof b.weight === 'function' ? b.weight(p) : b.weight));
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return;
    let r = Math.random() * total;
    for (let i = 0; i < eligible.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        this.last.set(eligible[i].id, now);
        eligible[i].run(p);
        break;
      }
    }
    this.idleFor = 0; this.threshold = rand(12, 30);
  }
}
