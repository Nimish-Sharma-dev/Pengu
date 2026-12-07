# Contributor Setup

How to get Pengo running on your machine and send your first change. The project is built for **Windows 11**.

Please read the [Code of Conduct](CODE_OF_CONDUCT.md) before you start.

## 1. Prerequisites

| Tool | Why | Check |
|---|---|---|
| Node.js (LTS) | Frontend tooling | `node -v` |
| Rust (via [rustup.rs](https://rustup.rs)) | Tauri backend | `rustc -V` |
| Microsoft C++ Build Tools ("Desktop development with C++") | Compiles Rust on Windows | installed through the Visual Studio installer |
| WebView2 | Renders the app | Already included in Windows 11 |
| Git | Version control | `git --version` |

## 2. Get the code

```bash
git clone <your-fork-url>
cd desktop-pet
npm install
```

## 3. Run it

**Full app (needs Rust):**

```bash
npm run tauri dev
```

The first build takes a few minutes while Rust compiles. In dev mode the penguin drops in automatically. After that, use **Ctrl+Alt+P** to show or hide him, or use the tray icon.

**Browser preview (no Rust needed):**

```bash
npm run dev
```

Then open <http://localhost:1420>. This is the fastest way to work on animations, the speech bubble, and plugins. Hotkey, click-through, and native features do not run here, but Ctrl+Alt+P still toggles the pet.

You can poke at him from the browser console:

```js
__pet.pet.play('dance')       // play an animation
__pet.speech.say({ text: 'Hi!', priority: 'urgent' })
__pet.pet.go('sleep')         // switch state
```

## 4. Project map

```
src/
  main.ts            wires everything together
  core/              the engine (change with care)
    pet.ts           position, springs, input, rendering
    sprite.ts        the pixel-art penguin
    states.ts        idle, walk, sleep, held, fall, petted, despawn, clip
    clips.ts         short animations (hop, wave, stretch, dance...)
    brain.ts         picks autonomous behaviors
    behaviors.ts     the default personality
    speech.ts        speech queue, budget, bubble UI
    plugin.ts        plugin API
    native.ts        the only file that calls Rust
  plugins/           features live here
src-tauri/src/lib.rs hotkey, tray, click-through, cursor stream, http_get
```

## 5. Where to make common changes

| I want to... | Go to |
|---|---|
| Add a feature (reminders, feeds, messages) | A new folder in `src/plugins/` |
| Add or tweak an animation | `src/core/clips.ts` |
| Change how often he walks or fidgets | `src/core/behaviors.ts` |
| Change how he looks | `src/core/sprite.ts` |
| Change speech limits or the bubble style | `src/core/speech.ts`, `src/style.css` |
| Add something only Rust can do | `src-tauri/src/lib.rs`, then call it with `ctx.invoke(...)` |

### Adding a plugin

Create `src/plugins/<name>/index.ts`. It loads automatically and no other file needs editing.

```ts
import { definePlugin } from '../../core/plugin';

export default definePlugin({
  id: 'hello',
  name: 'Hello',
  settings: [{ key: 'text', label: 'Message', type: 'text', default: 'Hello!' }],
  setup(ctx) {
    ctx.every(60 * 60_000, () => ctx.say({ text: ctx.settings.get('text'), priority: 'low' }));
  },
});
```

Keep plugins self-contained. If a plugin needs a change to `core/`, say so in your pull request.

## 6. Before you open a pull request

```bash
npm run build
```

This type-checks the TypeScript and builds the frontend. If you touched Rust, also run:

```bash
cd src-tauri
cargo check
```

Then run the app and try your change by hand. Tests for animations and behavior are mostly visual for now, so describe what you checked.

## 7. Sending your change

1. Fork the repository and create a branch: `git checkout -b feat/short-description`
2. Keep each pull request focused on one change.
3. Use clear commit messages, for example `Add stretch animation` or `Fix bubble clipping at screen edge`.
4. In the pull request, explain what changed and why. For visual changes, add a screenshot or short GIF.
5. Be ready for review feedback. It is about the code, not about you.

## 8. Style notes

- TypeScript with `strict` on. Avoid `any` unless it is truly needed.
- Keep pixel art crisp: draw in whole art pixels and let the browser scale it up. No blur or smoothing on the sprite.
- Move things with springs or easing instead of snapping, so motion stays smooth.
- The pet should stay quiet. All speech must go through the speech queue and respect its budget. Do not write directly to the bubble.
- Do not log or store the contents of what the user types or has on screen. Counting activity is fine, recording it is not.

## 9. Troubleshooting

| Problem | Try |
|---|---|
| `Could not register Ctrl+Alt+P` in the terminal | Another app already uses that hotkey. Close it or change the shortcut in `src-tauri/src/lib.rs`. |
| Port 1420 is already in use | Stop the other process, since Tauri expects that exact port. |
| Rust build fails on Windows | Make sure the C++ Build Tools are installed, then restart your terminal. |
| Penguin appears but clicks pass through him | Check that the hit rectangles are updating (`syncHitRects` in `main.ts`) and that the app is not running as a different user from your desktop. |
| Pixels look blurry | Check your Windows scaling. 100%, 125%, 150%, and 200% should be crisp. Other values may not be. |
| Changes in `src-tauri` do not show up | Restart `npm run tauri dev`, since Rust changes need a rebuild. |

## 10. Questions

Open an issue with the **question** label, or ask in the pull request. If you are unsure whether an idea fits, open an issue first and describe it. That saves everyone time.

Thanks for helping the penguin grow!
