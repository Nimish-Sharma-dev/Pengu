export interface Platform { id: string; x1: number; x2: number; y: number }

/**
 * Where the pet can stand. By default only the bottom of the work area.
 * A "window watcher" plugin can call world.setPlatforms([...]) with window title bars
 * and the pet will stand on them and fall when they move away. No pet code changes needed.
 */
export class World {
  platforms: Platform[] = [];
  get width() { return window.innerWidth; }
  get height() { return window.innerHeight; }
  /** Bottom of the usable area (above the taskbar). */
  get floor() { return Math.min(window.innerHeight, window.screen.availHeight || window.innerHeight); }

  surfaceAt(x: number, fromY: number): Platform {
    let best: Platform = { id: 'floor', x1: 0, x2: this.width, y: this.floor };
    for (const p of this.platforms) {
      if (x >= p.x1 && x <= p.x2 && p.y >= fromY - 2 && p.y < best.y) best = p;
    }
    return best;
  }
  setPlatforms(list: Platform[]) { this.platforms = list; }
}
