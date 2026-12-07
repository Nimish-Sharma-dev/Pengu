# Desktop Penguin --- Project Overview

## What exactly is this project?

Desktop Penguin is a lightweight desktop companion that lives as an
animated character on the user's screen. It is not intended to be a
conventional chat application, a full-screen assistant, or a
productivity dashboard. Its primary purpose is to add a small,
expressive presence to the desktop while offering occasional useful
interactions such as reminders.

The penguin behaves like a tiny character: it can enter and leave the
screen, idle autonomously, react to clicks and dragging, express
emotions, and communicate through compact speech bubbles. A plugin
system allows additional behaviors and utilities to be added without
building every feature into the core application.

In short: **it is an interactive desktop pet with an extensible plugin
system and lightweight utility capabilities.**

## Product concept

The experience is built around three connected parts:

1.  **The pet:** an animated desktop character with idle behavior,
    personality, and physical-feeling interactions.
2.  **The overlay and interaction layer:** a transparent window that
    keeps the character visible while allowing the user to continue
    working in other applications.
3.  **The plugin system:** optional modules that respond to pet events
    and provide utilities such as reminders or greetings.

The character should feel alive, but never become an obstacle to the
user's workflow.

## Core experience

### Presence

The user summons the penguin with `Ctrl+Alt+P`. It drops into view,
waves, and stays on the desktop. Pressing the shortcut again dismisses
it. A tray menu provides basic visibility and quit controls.

### Autonomous personality

When not being interacted with, the penguin performs small idle actions.
It breathes, blinks, follows the cursor with its eyes, occasionally
walks a short distance, looks around, stretches, yawns, hops, thinks,
waves, or naps. Its energy is lower at night.

### Physical interaction

The user can click, double-click, pet, drag, throw, and shake the
character. Each action has a distinct visual response. Dragging and
throwing are intended to make the pet feel like an object with playful
physical behavior rather than a static sticker.

### Communication

The penguin speaks through pixel-style bubbles with typewriter text and
beak movement. Ordinary messages are rate-limited to avoid constant
interruptions. Quiet hours and Do Not Disturb provide additional
control. Messages may include buttons or trigger an animation.

### Extensibility

Plugins are loaded from a folder and can be enabled or disabled while
the app is running. They can expose settings for a future dashboard,
access the internet through the Rust layer, and react to events
published by the pet. The built-in examples are a reminder plugin and a
greeter.

## Design principles

-   **Non-intrusive by default:** the overlay should not block normal
    application interaction.
-   **Expressive, not noisy:** animation and speech should create
    personality without demanding attention.
-   **Useful in small ways:** reminders and future utilities should
    complement, not replace, the user's existing tools.
-   **Extensible:** new behaviors should be possible through plugins.
-   **Efficient:** idle behavior should have a low resource footprint.
-   **User-controlled:** visibility, notifications, plugin activation,
    and quiet behavior should be controllable.

## Current scope

The current described scope includes: - Summoning and dismissing the
pet. - Tray controls. - Transparent overlay and clickable pet/bubble
regions. - Idle animation and time-of-day energy variation. - Click,
double-click, petting, dragging, throwing, and shake interactions. -
Speech bubbles and message scheduling rules. - Plugin loading and
runtime enable/disable. - Rust-backed internet access and an event
bus. - Reminder and greeting plugins.

These are the project's described capabilities, not a guarantee that
every item has been tested on every Windows machine.

## Explicitly not part of the current implementation

The following are ideas for future development, not promises about the
current release: - Active-window awareness and application-specific
costumes. - Automatic quiet behavior during calls or fullscreen use. -
Battery, CPU/RAM, and download-completion reactions. - Pomodoro, notes,
clipboard history, app launcher, countdowns, calculator, and unit
converter. - Personalized news and research feeds. - Weather and daily
fact features. - Affection progression, unlockable outfits, sound
effects, multiple skins, and multiple pets. - Hand-drawn sprite
animation, launch at login, multi-monitor roaming, and additional
movement types.

## Testing priorities

The highest-risk areas are platform integration and interaction
quality: - Global shortcut conflicts. - Transparent click-through
behavior and reliable hit testing. - Drag latency and throw physics. -
Taskbar positioning and overlay z-order. - Windows display scaling and
pixel crispness. - Speech-bubble alignment and clipping. - Idle CPU
usage and frame pacing. - Multi-monitor behavior and animation
frequency.

The current target described in the brief is Windows, with the pet
limited to the primary display.

## Project maturity and open-source readiness

The project is in an early development stage and needs real Windows
testing. Before presenting it as a mature open-source project, the
repository should also define: - Its supported Windows versions and
build instructions. - A verified setup and development workflow. -
Automated test and release procedures. - A license, such as MIT,
Apache-2.0, or another license chosen by the maintainers. - Plugin API
stability and security expectations. - Privacy and network-access
documentation.

Do not claim a specific license until the maintainers choose one and add
the corresponding license file.

## Longer-term direction

The long-term direction is a customizable desktop companion that
combines character-driven interaction with optional lightweight
utilities. The pet should remain the central experience; new features
should strengthen its presence or usefulness without turning it into an
intrusive assistant or an overloaded desktop widget.
