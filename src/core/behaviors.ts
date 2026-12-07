import { Brain } from './brain';
import { clamp, rand } from './util';

/** The pet's default "personality". Tweak weights/cooldowns here, or override from a plugin. */
export function registerBuiltinBehaviors(brain: Brain) {
  brain.register({
    id: 'core.walk', weight: 3, cooldownMs: 30_000,
    when: (p) => p.mood.energy > 0.25,
    run(p) {
      const sf = p.world.surfaceAt(p.x, p.y);
      const lo = Math.max(sf.x1 + 40, p.home.x - 220), hi = Math.min(sf.x2 - 40, p.home.x + 220);
      let tx = clamp(p.x + (Math.random() < 0.5 ? -1 : 1) * rand(80, 220), lo, hi);
      if (Math.abs(tx - p.x) < 40) tx = clamp(p.x + (p.x < (lo + hi) / 2 ? 90 : -90), lo, hi);
      p.go('walk', { to: tx });
    },
  });
  const clip = (id: string, name: string, weight: number, cooldownMs: number) =>
    brain.register({ id: `core.${id}`, weight, cooldownMs, run: (p) => { p.play(name); } });

  clip('look', 'look-around', 2.5, 20_000);
  clip('stretch', 'stretch', 1.2, 120_000);
  clip('yawn', 'yawn', 1, 90_000);
  clip('hop', 'hop', 0.8, 60_000);
  clip('think', 'think', 0.6, 120_000);
  clip('wave', 'wave', 0.3, 300_000);

  brain.register({
    id: 'core.sleep',
    weight: (p) => 1 + (1 - p.mood.energy) * 4,
    cooldownMs: 180_000,
    when: (_p, b) => b.sinceInteraction > 150,
    run: (p) => p.go('sleep'),
  });
}
