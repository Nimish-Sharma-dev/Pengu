export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** "HH:MM" -> minutes since midnight */
export const parseHM = (s: string): number => {
  const [h, m] = s.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const minutesNow = (): number => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
/** True if now is inside [from, to). Handles ranges that cross midnight (23:00 -> 07:00). */
export const inTimeRange = (from: string, to: string): boolean => {
  const n = minutesNow(), f = parseHM(from), t = parseHM(to);
  if (f === t) return false;
  return f < t ? n >= f && n < t : n >= f || n < t;
};
