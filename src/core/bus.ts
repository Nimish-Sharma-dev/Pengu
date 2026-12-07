type Handler = (payload: any) => void;

/**
 * Tiny pub/sub. The core emits events (pet:summon, pet:poke, speech:shown, tick, ...)
 * and plugins react to them. Nothing in the core knows who is listening.
 */
export class EventBus {
  private map = new Map<string, Set<Handler>>();
  on(evt: string, fn: Handler): () => void {
    if (!this.map.has(evt)) this.map.set(evt, new Set());
    this.map.get(evt)!.add(fn);
    return () => this.map.get(evt)?.delete(fn);
  }
  emit(evt: string, payload?: unknown): void {
    this.map.get(evt)?.forEach((fn) => {
      try { fn(payload); } catch (e) { console.error(`[bus] handler for "${evt}" threw`, e); }
    });
  }
}
export const bus = new EventBus();
