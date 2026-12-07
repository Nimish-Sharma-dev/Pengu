# Contributing

Thanks for considering contributing to Desktop Penguin.

The project is an interactive desktop companion. Contributions should
preserve its central principle: the pet should feel present and
responsive without interfering with the user's work.

## Before you start

1.  Read [README.md](README.md) for the current feature overview.
2.  Read [PROJECT.md](PROJECT.md) for the product goals, boundaries, and
    future direction.
3.  Check existing issues and pull requests before starting substantial
    work.
4.  For large changes, open an issue or discussion first so the approach
    can be agreed on before implementation.

## Areas where contributions are useful

-   Windows overlay behavior, click-through handling, and taskbar
    compatibility.
-   Global shortcut reliability and conflict reporting.
-   Dragging, momentum, collision, and animation behavior.
-   Display scaling and speech-bubble placement.
-   CPU and memory efficiency while idle.
-   Accessibility and configurable behavior.
-   Plugin loading, lifecycle management, settings, and event-bus
    documentation.
-   Reminder reliability and message scheduling.
-   Replacing procedural placeholder art with consistent sprite assets.
-   Automated tests, reproducible bug reports, and documentation.

## Development principles

-   **Do not interrupt the user:** avoid stealing focus or blocking
    normal application input.
-   **Keep idle work cheap:** animations and background tasks should not
    create unnecessary CPU usage.
-   **Make behavior predictable:** timing, message limits, and quiet
    hours should be respected.
-   **Keep plugins isolated:** validate plugin inputs and avoid allowing
    one plugin failure to destabilise the pet.
-   **Prefer explicit settings:** user-controllable behavior should have
    documented defaults.
-   **Preserve visual consistency:** new animation frames should match
    the existing pixel-art scale and style.

## Making a contribution

1.  Fork the repository.
2.  Create a focused branch, for example `fix/windows-click-through` or
    `feat/pomodoro-plugin`.
3.  Make the smallest coherent change that solves the problem.
4.  Add or update tests where practical.
5.  Run the relevant checks and manually test Windows-specific behavior
    when possible.
6.  Update documentation and [CHANGES.md](CHANGES.md) if the change
    affects users or contributors.
7.  Open a pull request with a clear explanation.

## Pull request checklist

-   [ ] The change has a clear purpose and scope.
-   [ ] Existing behavior is preserved unless the change intentionally
    modifies it.
-   [ ] Tests or manual verification steps are included.
-   [ ] Windows-specific behavior has been tested, or the PR clearly
    states that it has not.
-   [ ] Documentation is updated where necessary.
-   [ ] No secrets, API keys, personal data, or machine-specific files
    are included.
-   [ ] New dependencies are justified and documented.
-   [ ] The change does not silently introduce network activity or
    user-facing notifications.

## Bug reports

Include as much of the following as possible:

-   Operating system and version.
-   Display resolution and scaling percentage.
-   Whether the system uses one or multiple monitors.
-   Steps to reproduce the issue.
-   Expected result and actual result.
-   Logs or terminal output.
-   Screenshot or screen recording, if it helps demonstrate the issue.

For overlay bugs, specify whether the issue concerns click-through, hit
detection, dragging, taskbar positioning, or screen-edge clipping.

## Plugin contributions

Plugin proposals should document:

-   Plugin name and purpose.
-   Events the plugin listens to and emits.
-   Settings it requires, including defaults.
-   Whether it uses the internet or accesses local data.
-   Any notifications or speech bubbles it can produce.
-   Failure behavior and how the plugin can be disabled.

Plugins should respect quiet hours and Do Not Disturb unless there is a
documented, user-approved reason to bypass them. The built-in reminder
and greeting behavior is a special case in the current design.

## Artwork contributions

-   Keep sprite dimensions and pixel density consistent.
-   Provide animation frames in a clearly ordered format.
-   Include a preview or sprite sheet.
-   State the intended animation timing and looping behavior.
-   Ensure contributed assets are original or appropriately licensed.

## Code of conduct

Be respectful, constructive, and welcoming. Critique code and ideas
rather than people. Harassment, discrimination, and abusive behavior are
not acceptable.

## License and contribution terms

A repository license and explicit contribution terms should be added
before the project accepts public contributions for redistribution.
Until then, contributors should not assume that the code or submitted
work can be reused under open-source terms.
