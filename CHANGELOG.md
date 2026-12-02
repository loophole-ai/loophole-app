# Changelog

All notable changes to the Loophole CLI and desktop app.

Format: a `## v<version>` section per release; release notes are generated from
the section matching the version being published, so add one when cutting a release.

Only Loophole releases are listed here, newest first. Entries imported from upstream OpenCode are kept in
`CHANGELOG-opencode-upstream.md`.

## v1.2.5 — 2026-12-02

### Highlights

- **GitHub rate-limit fix**: `loophole-cli changelog` no longer hits GitHub rate limits.

### CLI

#### Bug fixes

- Fixed GitHub rate limiting for the `changelog` command.

## v1.2.4 — 2026-12-02

### Highlights

- **MIT license and README on npm**: The npm packages now include the MIT license and the README, so the package page on npmjs.com shows both and lists the right license.
- **Working `/changelog`**: `/changelog` shows the notes of your version from its GitHub release. Use `/changelog latest` or `/changelog 1.2.3` for another version; offline, it falls back to a short message.
- **New `changelog` command**: Run `loophole-cli changelog [version]` to read release notes in the terminal. Add `--latest` for the newest release or `--json` for scripts.
- **Upgrade shows what's new**: After `loophole-cli upgrade` finishes, the highlights of the new version are printed. If the notes cannot be loaded, the upgrade still succeeds.
- **Startup banner once per version**: The "installed" banner now appears once per version instead of on every launch, and never in local or dev builds.

### CLI

#### Improvements

- Release builds now embed the highlights from this file, so the notes are also available offline.
- Install messages and the temporary install folder say Loophole instead of OpenCode.

#### Bug fixes

- Docs and help text now use the installed commands `loophole-cli` and `lhc`.
- `CHANGELOG.md` now lists only Loophole releases. Upstream OpenCode entries moved to `CHANGELOG-opencode-upstream.md`.

## v1.2.3 — 2026-11-29

### Highlights

- **Loophole branding**: Remaining user-facing `OpenCode` text now says `Loophole`, including the updater messages. The upgrade retry hint now says `loophole-cli upgrade`.
- **Upstream sync**: Synced with the latest upstream OpenCode `dev`, with newer core session, permission, model, and TUI work plus many fixes.
- **ACP fixes**: Fixed a batch of Agent Client Protocol (ACP) issues.

### CLI

#### Bug fixes

- Fixed a batch of Agent Client Protocol (ACP) issues.

## v1.1.9 — 2026-11-18

### Highlights

- **`loophole-cli commit`**: Write a conventional-commit message for the staged diff with the server model and commit with one command. Pass `--message` to skip model generation, `--dry-run` to preview, `--yes` to skip confirmation, `--model provider/model` to pick the model.
- **`loophole-cli doctor`**: Check Loophole and its environment in one pass — runtime, git, global paths, database, config, and server reachability. Machine-readable with `--json`.
- **`loophole-cli export-zip <session>`**: Export a session as a `.zip` containing `transcript.md`, `session.json` and diagnostics — share it, attach it to an issue, or back it up.
- **`loophole-cli import-sessions <source...>`**: Import session exports in bulk from files, directories, or URLs.

### CLI

#### Improvements

- Screen TUI: new `/todo` command shows the newest todo list written by the model (restored when resuming a session).
- Screen TUI: new `/handoff [agent]` command forks the current session and switches to another agent, preserving the standing goal.
- Screen TUI: new `/plan-review` command treats your next message as a plan to critique instead of implementing it.
- Screen TUI: new `/goal <text>` command attaches a standing objective to every message until cleared with `/goal clear`.

### Core

#### Bug fixes

- Session exports with a UTF-8 or UTF-16 byte-order mark (common on Windows) now import correctly.

## v1.1.6

### Fixed

- `loophole-cli upgrade` no longer fails with **Timed out** on slow connections: package installs now get 20 minutes instead of 5, which matters because a platform package is ~250 MB.
- `loophole-cli upgrade` no longer passes `--allow-scripts` to npm, which is not a valid npm flag.

### Changed

- Release notes are generated from `CHANGELOG.md`, so every release page lists what changed.

## v1.1.5

### Added

- Custom OpenAI-compatible providers: connect an endpoint with its base URL and model id.
- Model list in the editor and desktop app now shows every model from every connected provider, with per-model switches.
- Autocomplete settings: enable, choose the model, and store the Inception key.
- Voice input over WebSocket, with live transcript into the composer.
- Slash commands and skills from the CLI, available from the composer.
- Permission cards: allow once, allow always, or deny before a tool runs.

### Changed

- Only two modes, **Plan** and **Build**, matching the CLI's own agents.
- Token and context counts come from the CLI session, so they start at zero and grow with real usage.
- Provider, model, and integration reads retry while the CLI finishes starting instead of failing with 503.
- The editor reuses the existing session database, so updating never appears to wipe sessions or statistics.

### Fixed

- The CLI refused to start in the editor: the launch password was never passed to it.
- The editor resolved its own `loophole` shim instead of the CLI and reported "exited code 0".
- `PATCH /api/config` was sent fields the CLI rejects, causing a 400 validation error.
- Readiness timeout raised for slow cold starts with a large model catalog.

## v1.1.4

### Added

- Bundled CLI inside the desktop app.
- Inception-only fill-in-the-middle autocomplete (Mercury Edit 2).

### Fixed

- License text and npm metadata now describe the Loophole license.
