import '@fontsource/press-start-2p';
import './style.css';
import { bus } from './core/bus';
import { settings } from './core/settings';
import { native, isTauri, Rect } from './core/native';
import { World } from './core/world';
import { Pet } from './core/pet';
import { Brain } from './core/brain';
import { SpeechQueue } from './core/speech';
import { PluginHost } from './core/plugin';
import { registerBuiltinStates } from './core/states';
import { registerBuiltinClips } from './core/clips';
import { registerBuiltinBehaviors } from './core/behaviors';
import { plugins } from './plugins';

const stage = document.getElementById('stage')!;
if (!isTauri) document.body.classList.add('dev');

const world = new World();
const pet = new Pet(stage, world);
const brain = new Brain(pet);
const speech = new SpeechQueue(stage, pet);
registerBuiltinStates(pet);
registerBuiltinClips(pet);
registerBuiltinBehaviors(brain);

const core = { pet, speech, brain, world, bus, settings };
void new PluginHost(core, plugins).start();
(window as any).__pet = core; // handy in devtools: __pet.pet.play('dance')

// ---- messages from Rust (hotkey, tray, cursor) ----
native.on('pet:summon', () => void pet.summon());
native.on('pet:dismiss', () => pet.dismiss());
native.on<[number, number]>('pet:cursor', ([x, y]) => pet.setCursor(x, y));

// ---- browser preview helpers (no Tauri) ----
if (!isTauri) {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && e.code === 'KeyP') pet.visible ? pet.dismiss() : void pet.summon();
  });
  window.addEventListener('pointermove', (e) => pet.setCursor(e.clientX, e.clientY));
  void pet.summon();
}

// ---- tell Rust which screen areas are clickable (everything else is click-through) ----
let lastRects = '[]';
const syncHitRects = () => {
  const rects = [pet.hitRect(), speech.rect()].filter((r): r is Rect => !!r);
  const json = JSON.stringify(rects);
  if (json !== lastRects) { lastRects = json; void native.setHitRects(rects); }
};

let last = performance.now();
const frame = (now: number) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  pet.update(dt);
  brain.update(dt);
  speech.update(dt);
  syncHitRects();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
setInterval(() => bus.emit('tick'), 1000);
