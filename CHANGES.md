# Changes

This file records notable project changes for contributors and users.

The project is currently in early development. Entries below describe
the feature set represented by the current project brief; they are not a
claim that every feature has been independently verified on all Windows
configurations.

## Unreleased

### Added

-   Desktop summon and dismiss behavior using `Ctrl+Alt+P`.
-   System-tray actions for showing, hiding, and quitting the pet.
-   Transparent desktop overlay designed to preserve interaction with
    underlying applications.
-   Idle animation concepts including breathing, blinking,
    cursor-following eyes, walking, stretching, yawning, hopping,
    thinking, waving, and sleeping.
-   Interaction responses for clicking, double-clicking, petting,
    dragging, throwing, bouncing, and shaking.
-   Pixel-style speech bubbles with typewriter text and beak animation.
-   Message throttling with an hourly budget, spacing between ordinary
    messages, quiet hours, and Do Not Disturb.
-   Message buttons and animation support.
-   Folder-based plugin loading, plugin settings metadata, runtime
    enable/disable, Rust-backed internet access, and an event bus.
-   Built-in reminder and greeting plugins.

### Known limitations

-   Windows behavior has not yet been validated across all target
    configurations.
-   The pet currently covers only the primary display.
-   Procedural placeholder artwork may need replacement or refinement.
-   Global shortcut conflicts, click-through behavior, taskbar
    positioning, scaling, bubble clipping, idle performance, and
    animation frequency need testing.

### Planned / under consideration

-   Window-title-bar perching and edge peeking.
-   Awareness of the active application, fullscreen apps, calls,
    battery, system resource usage, and completed downloads.
-   Pomodoro timer, quick notes, drag-and-drop inbox, clipboard history,
    app launcher, countdowns, calculator, and unit converter.
-   RSS, Hacker News, Reddit, and arXiv feed browsing with Like/Dislike
    preference signals.
-   Weather and daily information features.
-   Affection progression, unlockable accessories, seasonal outfits,
    optional sound effects, typing-speed reactions, alternate skins, and
    additional pets.
-   Hand-drawn sprite frames, launch-at-login, multi-monitor roaming,
    and sit/climb/swim animations.

## Changelog conventions

-   Group entries under a release heading or `Unreleased`.
-   Use **Added**, **Changed**, **Fixed**, **Removed**, and **Known
    limitations** where relevant.
-   Describe user-visible behavior and compatibility changes.
-   Do not list a feature as released until it is implemented and
    verified.
-   Link issues or pull requests when available.
