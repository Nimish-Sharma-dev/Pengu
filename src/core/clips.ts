import { Pet } from './pet';
import { rand } from './util';

/** Built-in short animations. Add your own from a plugin with ctx.registerClip(name, {...}). */
export function registerBuiltinClips(pet: Pet) {
  const c = pet.registerClip.bind(pet);

  c('hop', {
    duration: 0.55,
    update(p, t) {
      p.offY = -Math.sin(t * Math.PI) * 38;
      p.s.squash.target = t < 0.12 ? 0.8 : t > 0.88 ? 0.82 : 1.12;
      p.s.wingL.target = p.s.wingR.target = t > 0.12 && t < 0.88 ? 0.7 : 0;
    },
  });

  c('surprise', {
    duration: 0.8,
    start(p) { p.eyesForce = 'wide'; p.spawnFx('bang', { x: 31, y: 8, vy: -3, life: 0.8 }); },
    update(p, t) {
      p.eyesForce = 'wide';
      p.offY = -Math.sin(Math.min(1, t / 0.5) * Math.PI) * 30;
      p.s.squash.target = t < 0.1 ? 0.8 : 1.1;
      p.s.wingL.target = p.s.wingR.target = t < 0.6 ? 0.9 : 0;
    },
  });

  c('wave', {
    duration: 1.6,
    update(p) {
      p.eyesForce = 'happy';
      p.s.wingR.target = Math.sin(p.time * 14) > 0 ? 1 : 0.55;
      p.s.lean.target = -0.5;
    },
  });

  c('stretch', {
    duration: 2.4,
    update(p, t) {
      p.eyesForce = 'sleep';
      if (t < 0.25) { p.s.lean.target = -2; p.s.squash.target = 0.95; }
      else if (t < 0.72) {
        p.s.lean.target = 0; p.s.squash.target = 1.12;
        p.s.wingL.target = p.s.wingR.target = 1; p.beakOpen = true;
      } else { p.beakOpen = false; p.s.squash.target = 0.97; }
    },
  });

  c('yawn', {
    duration: 1.6,
    update(p, t) {
      p.eyesForce = 'sleep';
      p.beakOpen = t > 0.15 && t < 0.75;
      p.s.squash.target = p.beakOpen ? 1.07 : 0.97;
      p.s.wingL.target = p.s.wingR.target = p.beakOpen ? 0.25 : 0;
    },
  });

  c('look-around', {
    duration: 2.8,
    update(p, t) {
      p.s.lookX.target = t < 0.3 ? -1 : t < 0.65 ? 1 : 0;
      p.s.lean.target = p.s.lookX.target * 0.8;
    },
  });

  c('think', {
    duration: 2.2,
    start(p) { p.spawnFx('q', { x: 32, y: 7, vy: -2, life: 2 }); },
    update(p) { p.s.lookX.target = 0.8; p.s.lookY.target = -1; p.s.lean.target = 0.6; },
  });

  c('happy', {
    duration: 1.8,
    start(p) { p.spawnFx('heart', { x: 24, y: 12, vy: -9, life: 1.3 }); },
    update(p, t) {
      p.eyesForce = 'happy';
      p.offY = -Math.abs(Math.sin(t * Math.PI * 3)) * 14;
      p.s.wingL.target = p.s.wingR.target = 0.5 + Math.sin(p.time * 18) * 0.3;
      if (Math.random() < 0.02) p.spawnFx('heart', { x: 24 + rand(-6, 6), y: 12, vy: -9, life: 1.2 });
    },
  });

  c('dizzy', {
    duration: 2.4,
    start(p) {
      for (let i = 0; i < 3; i++) p.spawnFx('star', { orbit: { r: 9, speed: 5, phase: (i * Math.PI * 2) / 3, cy: 9 }, life: 2.4 });
    },
    update(p) {
      p.eyesForce = 'dizzy';
      p.s.lean.target = Math.sin(p.time * 9) * 2;
      p.s.squash.target = 0.96;
    },
  });

  c('dance', {
    duration: 2.6,
    update(p, t) {
      const ph = (t * 2.6) / 0.52;
      p.eyesForce = 'happy';
      p.s.lean.target = Math.sin(ph * Math.PI) * 2.5;
      const a = Math.sin(ph * Math.PI) > 0;
      p.s.wingL.target = a ? 1 : 0.2; p.s.wingR.target = a ? 0.2 : 1;
      p.offY = -Math.abs(Math.sin(ph * Math.PI)) * 10;
    },
  });
}
