import { Pet, PetState } from './pet';
import { bus } from './bus';
import { clamp, rand } from './util';

const G = 2200; // gravity, px/s^2

const idle: PetState = {
  name: 'idle',
  update(p, dt) {
    p.s.squash.target = 1 + Math.sin(p.time * 2.1) * 0.03; // breathing
    p.followCursor();
    p.checkSupport();
    p.mood.boredom = Math.min(1, p.mood.boredom + dt * 0.003);
  },
};

const walk: PetState = {
  name: 'walk',
  enter(p, a) {
    p.mem.to = a.to as number;
    p.facing = a.to > p.x ? 1 : -1;
  },
  update(p, dt) {
    const dir = p.mem.to > p.x ? 1 : -1;
    p.x += dir * 46 * dt;
    p.walking = true;
    p.walkPhase += dt * 9;
    p.s.lean.target = Math.sin(p.walkPhase) * 1.4; // waddle
    p.checkSupport();
    if ((dir > 0 && p.x >= p.mem.to) || (dir < 0 && p.x <= p.mem.to)) { p.home.x = p.x; p.go('idle'); }
  },
};

const sleep: PetState = {
  name: 'sleep',
  enter(p) { p.eyesForce = 'sleep'; p.mem.for = rand(25, 60); p.mem.z = 0; p.s.lean.target = -1.2; },
  update(p, dt) {
    p.eyesForce = 'sleep';
    p.s.squash.target = 0.88 + Math.sin(p.time * 1.2) * 0.03;
    p.checkSupport();
    p.mem.z += dt;
    if (p.mem.z > 1.4) { p.mem.z = 0; p.spawnFx('z', { x: 31, y: 15, vx: 3, vy: -4, life: 2.4 }); }
    if (p.stateTime > p.mem.for) p.go('clip', { name: 'yawn' });
  },
};

const petted: PetState = {
  name: 'petted',
  enter(p) {
    p.mem.h = 0;
    p.mood.affection = Math.min(1, p.mood.affection + 0.03);
    bus.emit('pet:petted', { affection: p.mood.affection });
  },
  update(p, dt) {
    p.eyesForce = 'happy';
    p.s.squash.target = 0.94;
    p.s.lean.target = Math.sin(p.time * 3);
    p.s.wingL.target = 0.25 + Math.sin(p.time * 8) * 0.15;
    p.s.wingR.target = 0.25 + Math.sin(p.time * 8 + 1) * 0.15;
    p.mem.h += dt;
    if (p.mem.h > 0.8) { p.mem.h = 0; p.spawnFx('heart', { x: 24 + rand(-6, 6), y: 13, vy: -8, life: 1.4 }); }
  },
};

const held: PetState = {
  name: 'held',
  enter(p, a) {
    p.grab = { dx: a.dx, dy: a.dy };
    p.vx = 0; p.vy = 0;
    p.canvas.classList.add('held');
    bus.emit('pet:picked');
  },
  update(p, dt) {
    const k = 1 - Math.exp(-dt * 28);
    const tx = clamp(p.pointer.x + p.grab.dx, 30, p.world.width - 30);
    const ty = clamp(p.pointer.y + p.grab.dy, 100, p.world.height);
    const nx = p.x + (tx - p.x) * k, ny = p.y + (ty - p.y) * k;
    const idt = Math.max(dt, 1e-3);
    p.vx += ((nx - p.x) / idt - p.vx) * 0.25;
    p.vy += ((ny - p.y) / idt - p.vy) * 0.25;
    p.x = nx; p.y = ny;

    p.s.hang.target = 1;
    p.s.squash.target = 1.06;
    p.s.lean.target = clamp(p.vx * 0.004, -3, 3);
    p.s.dangle.target = clamp(-p.vx * 0.012, -4, 4);
    const w = 0.45 + clamp(Math.abs(p.vx) / 1400, 0, 0.5);
    p.s.wingL.target = w; p.s.wingR.target = w;
    p.eyesForce = p.shaken ? 'dizzy' : 'wide';
    if (p.shaken && Math.random() < dt * 4) p.spawnFx('star', { x: 24 + rand(-8, 8), y: 10, vy: -6, life: 0.8 });
  },
  exit(p) { p.canvas.classList.remove('held'); },
};

const fall: PetState = {
  name: 'fall',
  enter(p, a) {
    p.vx = a?.vx ?? 0; p.vy = a?.vy ?? 0;
    p.mem.after = a?.after; p.mem.bounces = 0;
  },
  update(p, dt) {
    p.eyesForce = p.vy > 200 ? 'wide' : null;
    p.s.wingL.target = 0.9; p.s.wingR.target = 0.9;
    p.s.squash.target = p.vy > 0 ? 1.1 : 0.96;
    p.s.lean.target = clamp(p.vx * 0.004, -2.5, 2.5);

    const prevY = p.y;
    p.vy += G * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 30) { p.x = 30; p.vx = Math.abs(p.vx) * 0.4; }
    if (p.x > p.world.width - 30) { p.x = p.world.width - 30; p.vx = -Math.abs(p.vx) * 0.4; }

    const sf = p.world.surfaceAt(p.x, prevY);
    if (p.vy >= 0 && p.y >= sf.y) {
      p.y = sf.y;
      const impact = p.vy;
      p.s.squash.x = 0.72; p.s.squash.v = 0;
      bus.emit('pet:landed', { impact });
      if (impact > 380 && p.mem.bounces < 2) {
        p.vy = -impact * 0.32; p.vx *= 0.6; p.mem.bounces++;
      } else {
        p.vx = 0; p.vy = 0;
        p.home.x = p.x;
        const after = p.mem.after as string | undefined;
        if (after && p.clips.has(after)) p.go('clip', { name: after }); else p.go('idle');
      }
    }
  },
};

const despawn: PetState = {
  name: 'despawn',
  enter(p) { p.mem.phase = 0; p.mem.t = 0; bus.emit('pet:dismiss'); },
  update(p, dt) {
    const m = p.mem; m.t += dt;
    if (m.phase === 0) {
      p.eyesForce = 'happy';
      p.s.wingR.target = Math.sin(m.t * 16) > 0 ? 1 : 0.55;
      if (m.t > 0.9) { m.phase = 1; m.t = 0; }
    } else if (m.phase === 1) {
      p.eyesForce = 'wide';
      p.s.squash.target = 0.62;
      if (m.t > 0.22) { m.phase = 2; p.vy = -1500; }
    } else {
      p.eyesForce = 'wide';
      p.s.squash.target = 1.25; p.s.wingL.target = 1; p.s.wingR.target = 1;
      p.y += p.vy * dt;
      if (p.y < -320) p.finishDismiss();
    }
  },
};

const clip: PetState = {
  name: 'clip',
  enter(p, a) {
    const def = p.clips.get(a.name);
    if (!def) { p.go('idle'); return; }
    p.mem.def = def; p.mem.t = 0;
    def.start?.(p);
  },
  update(p, dt) {
    const m = p.mem, def = m.def;
    m.t += dt;
    def.update?.(p, Math.min(1, m.t / def.duration), dt);
    p.checkSupport();
    if (m.t >= def.duration) { def.end?.(p); p.offY = 0; p.go('idle'); }
  },
};

export function registerBuiltinStates(pet: Pet) {
  [idle, walk, sleep, petted, held, fall, despawn, clip].forEach((s) => pet.registerState(s));
}
