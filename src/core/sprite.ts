/**
 * Procedural pixel-art penguin.
 * The sprite is drawn on a tiny 48x48 canvas from a few parameters (the Pose), then the browser scales it
 * up with nearest-neighbour filtering. Because it is generated, every pose blends smoothly (squash, lean,
 * wing raise) while still looking like crisp 8-bit art. To use hand-drawn frames instead, replace
 * drawPenguin() with a spritesheet blit; nothing else in the app needs to change.
 */
export const LW = 48;
export const LH = 48;
export const GROUND = 43; // pixel row where the feet touch the floor

export type EyeKind = 'open' | 'blink' | 'happy' | 'dizzy' | 'sleep' | 'wide';
export type Glyph = 'z' | 'heart' | 'star' | 'bang' | 'q';

export interface Fx {
  glyph: Glyph; x: number; y: number; vx: number; vy: number; age: number; life: number;
  orbit?: { r: number; speed: number; phase: number; cy: number };
}

export interface Pose {
  squash: number;    // 1 = normal, <1 squashed, >1 stretched
  lean: number;      // horizontal shift of the head relative to the feet (pixels)
  walk: number;      // walk phase in radians
  walking: boolean;
  eyes: EyeKind;
  lookX: number; lookY: number; // -1..1
  wingL: number; wingR: number; // 0 = hanging, 1 = raised
  beak: number;      // 0 closed, 1 open
  hang: number;      // 0..1 how much the body is lifted off its feet (when held)
  dangle: number;    // feet swing in pixels
  fx: Fx[];
}

const C = {
  outline: '#14172b', body: '#2f3d63', bodyHi: '#4a5f96', bodyLo: '#222c4a',
  belly: '#f6f3e8', bellyLo: '#cfd6e6',
  beak: '#ffb21f', beakLo: '#e07a10',
  cheek: '#f0708c', scarf: '#e5383b', scarfLo: '#a81f2a', eyeW: '#ffffff', pupil: '#14172b',
};

const GLYPHS: Record<Glyph, { rows: string[]; color: string }> = {
  z: { color: '#dff3ff', rows: ['xxxxx', '...x.', '..x..', '.x...', 'xxxxx'] },
  heart: { color: '#ff4d6d', rows: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'] },
  star: { color: '#ffd23f', rows: ['..x..', '.xxx.', 'xxxxx', '.xxx.', '..x..'] },
  bang: { color: '#ffd23f', rows: ['.x.', '.x.', '.x.', '.x.', '...', '.x.'] },
  q: { color: '#ffd23f', rows: ['.xxx.', 'x...x', '....x', '...x.', '..x..', '.....', '..x..'] },
};

function glyph(ctx: CanvasRenderingContext2D, g: Glyph, x: number, y: number) {
  const { rows, color } = GLYPHS[g];
  ctx.fillStyle = C.outline;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'x') ctx.fillRect(Math.round(x) + i - 1, Math.round(y) + j, 3, 1), ctx.fillRect(Math.round(x) + i, Math.round(y) + j - 1, 1, 3); }));
  ctx.fillStyle = color;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'x') ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); }));
}

export function drawPenguin(ctx: CanvasRenderingContext2D, p: Pose): void {
  ctx.clearRect(0, 0, LW, LH);
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const cx = 24;
  const hang = Math.round(3 * p.hang);
  const bob = p.walking ? Math.round(Math.abs(Math.sin(p.walk)) * 1.2) : 0;
  const bodyBottom = GROUND - 2 - hang - bob;
  const ry = 11 * p.squash;
  const rx = 8.5 / Math.sqrt(p.squash);
  const cy = bodyBottom - ry + 0.5;
  const sh = (y: number) => p.lean * Math.pow(Math.max(0, Math.min(1, (bodyBottom + 0.5 - y) / (2 * ry))), 1.5);

  const ell = (ecx: number, ecy: number, erx: number, ery: number, c: string) => {
    for (let y = Math.floor(ecy - ery); y <= Math.ceil(ecy + ery); y++) {
      const dy = (y + 0.5 - ecy) / ery;
      if (dy < -1 || dy > 1) continue;
      const half = erx * Math.sqrt(1 - dy * dy);
      const c0 = ecx + sh(y);
      const x0 = Math.round(c0 - half), x1 = Math.round(c0 + half);
      if (x1 > x0) R(x0, y, x1 - x0, 1, c);
    }
  };

  // ---- feet ----
  const sw = Math.sin(p.walk);
  const foot = (side: -1 | 1, lift: number, dx: number) => {
    const fx = cx + side * 5 - 3 + dx;
    const fy = GROUND - 2 - Math.round(lift * 2);
    R(fx - 1, fy - 1, 8, 4, C.outline);
    R(fx, fy, 6, 2, C.beak);
    R(fx, fy + 1, 6, 1, C.beakLo);
  };
  const stepL = p.walking ? Math.max(0, sw) : 0;
  const stepR = p.walking ? Math.max(0, -sw) : 0;
  const walkDx = p.walking ? Math.round(Math.cos(p.walk) * 1.5) : 0;
  const dang = Math.round(p.dangle);
  foot(-1, stepL, walkDx + dang);
  foot(1, stepR, -walkDx + dang);

  // ---- body ----
  ell(cx, cy, rx + 1, ry + 1, C.outline);
  ell(cx, cy, rx, ry, C.bodyLo);
  ell(cx - 0.6, cy - 0.3, rx - 1.4, ry - 0.9, C.body);
  ell(cx - 3, cy - ry * 0.55, 1.6, 2.6, C.bodyHi);

  // ---- belly ----
  const by = cy + ry * 0.32, bry = ry * 0.66, brx = rx * 0.66;
  ell(cx, by, brx, bry, C.bellyLo);
  ell(cx - 0.7, by - 0.2, brx - 1.2, bry - 0.8, C.belly);

  // ---- scarf ----
  const sy = Math.round(cy - ry * 0.18);
  for (let i = 0; i < 3; i++) {
    const y = sy + i;
    const dy = (y + 0.5 - cy) / ry;
    const half = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
    const c0 = cx + sh(y);
    const x0 = Math.round(c0 - half) - 1, x1 = Math.round(c0 + half) + 1;
    R(x0, y, x1 - x0, 1, i === 2 ? C.scarfLo : C.scarf);
  }
  const sway = Math.round(p.lean * 0.3 + (p.walking ? sw * 1 : 0));
  const tx = Math.round(cx + sh(sy) + rx * 0.5) + sway;
  R(tx - 1, sy + 3, 5, 5, C.outline);
  R(tx, sy + 3, 3, 4, C.scarf);
  R(tx, sy + 6, 3, 1, C.scarfLo);

  // ---- wings ----
  const wing = (side: -1 | 1, w: number) => {
    w = Math.max(0, Math.min(1, w));
    const sy2 = cy - ry * 0.35;
    const sx = cx + side * (rx - 0.5) + sh(sy2);
    const tipX = sx + side * (1.5 + 6 * w), tipY = sy2 + 7 - 10 * w;
    const n = 10;
    for (const pass of [0, 1]) {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = Math.round(sx + (tipX - sx) * t) - 1;
        const y = Math.round(sy2 + (tipY - sy2) * t);
        if (pass === 0) R(x - 1, y - 1, 4, 4, C.outline); else R(x, y, 2, 2, C.body);
      }
    }
  };
  wing(-1, p.wingL);
  wing(1, p.wingR);

  // ---- face ----
  const ey = Math.round(cy - ry * 0.62);
  const hx = (y: number) => Math.round(sh(y));
  const eye = (side: -1 | 1) => {
    const ex = cx + side * 4 + hx(ey);
    switch (p.eyes) {
      case 'open':
      case 'wide': {
        R(ex - 1, ey - 2, 3, 4, C.eyeW);
        if (p.eyes === 'wide') R(ex, ey - 1, 1, 2, C.pupil);
        else {
          const ox = p.lookX > 0.3 ? 1 : 0;
          const oy = p.lookY > 0.3 ? 2 : p.lookY < -0.3 ? 0 : 1;
          R(ex - 1 + ox, ey - 2 + oy, 2, 2, C.pupil);
        }
        break;
      }
      case 'blink':
      case 'sleep': R(ex - 1, ey, 3, 1, C.eyeW); break;
      case 'happy': R(ex, ey - 1, 1, 1, C.eyeW); R(ex - 1, ey, 1, 1, C.eyeW); R(ex + 1, ey, 1, 1, C.eyeW); break;
      case 'dizzy':
        R(ex - 1, ey - 1, 1, 1, C.eyeW); R(ex + 1, ey - 1, 1, 1, C.eyeW); R(ex, ey, 1, 1, C.eyeW);
        R(ex - 1, ey + 1, 1, 1, C.eyeW); R(ex + 1, ey + 1, 1, 1, C.eyeW);
        break;
    }
    R(cx + side * 7 + hx(ey + 3) - 1, ey + 3, 2, 1, C.cheek);
  };
  eye(-1); eye(1);

  const by0 = ey + 2;
  const bx = cx - 2 + hx(by0);
  R(bx, by0, 4, 1, C.beak);
  if (p.beak > 0.5) { R(bx + 1, by0 + 1, 2, 1, C.outline); R(bx + 1, by0 + 2, 2, 1, C.beakLo); }
  else R(bx + 1, by0 + 1, 2, 1, C.beakLo);

  // ---- effects (hearts, Zzz, stars...) ----
  for (const f of p.fx) glyph(ctx, f.glyph, f.x, f.y);
}

/** Soft blocky shadow; `air` (0..1) shrinks and fades it while the pet is off the ground. */
export function drawShadow(ctx: CanvasRenderingContext2D, air: number): void {
  ctx.clearRect(0, 0, 24, 6);
  const half = 10 - air * 5;
  ctx.fillStyle = `rgba(10,12,30,${(0.34 - air * 0.2).toFixed(2)})`;
  const f = [0.55, 0.9, 1, 0.9, 0.55];
  f.forEach((k, i) => {
    const w = Math.round(half * k);
    ctx.fillRect(12 - w, i, w * 2, 1);
  });
}
