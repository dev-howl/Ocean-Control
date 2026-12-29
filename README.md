# Ocean Control

**Your AI projects. One mission control.**

A local-first dashboard for people building with Claude Code, Codex and multiple AI agents. Stop searching through dozens of conversations. See your projects, related agent activity, blockers, decisions, tasks and evidence in a single workspace.

![Ocean Control project overview](docs/media/overview.png)

> Desktop source preview (v0.9.1; updated dashboard core). The screenshots contain entirely fictional project data. Native agent records are read-only; the demo never connects to your agents.

## What you can do

- **One project, multiple AI providers.** Group related Codex and Claude conversations by exact project folder or shared Git worktree identity, not by guessing from the title.
- **Live project overview.** See the latest available activity, work in progress, decisions and approved work; filter by project or provider.
- **Mission Desk.** Review new main conversations, blocked tasks and decisions before linking them.
- **System Health.** Flag unavailable connections and stale activity. A silent agent is unconfirmed, not automatically assumed to be stuck or finished.
- **Project workspace.** Track owner-created tasks, objectives, files, evidence, Git status and project notes in one place.
- **30-second refresh.** Automatic local updates, with the last successful check shown if a source becomes unavailable.
- **Your preferred look.** Three dark themes, three light themes, English and Turkish.

## Preview

[Watch the 20-second English preview](docs/media/Ocean-Control-Preview-EN.mp4)

![Project details](docs/media/project.png)

## Native desktop preview (v0.9)

Ocean Control opens in its own application window, not a browser tab. It uses the same local-only dashboard and native project records as the web UI.

- Standalone Mac and Windows application with the Node.js runtime bundled.
- Native tray/menu bar, close-to-tray, explicit Quit.
- Desktop notifications for new reported blockers, unconfirmed updates and decisions. No repetitive alerts for unchanged states; lock-screen text contains counts only.
- Start at login is optional, disabled by default (packaged Mac/Windows).
- Existing local dashboard is reused when running on its normal port; otherwise the application starts its own local monitor. It does not stop a monitor owned by another process.
- Renderer sandbox, context isolation, no Node integration or arbitrary navigation, and requests restricted to the local dashboard.

**Windows device validation and Intel Mac hardware validation are pending.** Apple Silicon native app and universal app demo smoke tests passed. The Windows ZIPs are unsigned preview builds; the Mac app is ad-hoc signed, not notarized. Do not ignore platform security warnings.

For the desktop developer workflow and package layout, see [Desktop setup](docs/desktop-setup.md).

## Downloads (v0.9.1 preview)

- **macOS (Apple Silicon + Intel):** [Universal DMG](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/Ocean-Control-Desktop-0.9.1-macOS-Universal.dmg)
- **Windows:** [x64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/Ocean-Control-Desktop-0.9.1-Windows-x64.zip) · [ARM64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/Ocean-Control-Desktop-0.9.1-Windows-arm64.zip)
- [SHA-256 checksums](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/SHA256SUMS.txt)

These are preview builds: the macOS app is ad-hoc signed and not notarized, Windows packages are unsigned, and Windows device validation is pending. Do not bypass platform security warnings.

## Quick start

Requirements: Node.js **22.13 or newer** (Node 24 LTS recommended), and Git if you want Git status inspection. No separate npm dependency installation is required.

1. Clone or download this repository, then open a terminal in its root folder.
2. Run:

   ```bash
   npm run demo
   ```

3. Open **http://127.0.0.1:17868/?demo=1** if your browser does not open automatically. The fictional demo cannot read your native provider records or save changes.
4. To use the actual local dashboard, stop the demo with Ctrl+C and run:

   ```bash
   npm start
   ```

5. Open **http://127.0.0.1:17866/**. Keep the terminal running. Use Mission Desk to admit new projects and link conversations to an existing project.

Windows: double-click `Launch Ocean Control.cmd`. macOS: double-click `Launch Ocean Control.command` if you have Node installed. Linux: run `sh launch.sh`. See [Windows setup](docs/windows-setup.md).

## How it works

The Node server binds to loopback and reads supported local Codex / Claude metadata. A project registry and a normalized source format combine records under a stable project identity. The browser only requests local dashboard data. Git inspection is scoped and read-only; native provider chats are never edited or executed.

| Layer | Responsibility |
| --- | --- |
| Local connectors | Read supported Codex and Claude metadata, normalize status and timestamps |
| Project identity | Match canonical workspaces and Git common directories; ask about ambiguous matches |
| Mission Desk | Review links and user decisions |
| Local ledger | Store your own project objectives, tasks, approvals and notes |
| Dashboard | Present the information clearly with 30-second refresh |

For full setup, configuration, privacy boundaries and adapter extensibility, read [Architecture and usage](docs/architecture-and-usage.md).

## Privacy and limitations

- No cloud account, backend subscription, provider API keys, analytics or remote tracking required.
- Local program data remains on your computer. Raw chat bodies, private credentials and unrelated folders are excluded from dashboard records.
- Claude integration uses supported local metadata; it is not continuous API telemetry. Codex activity older than five minutes is labelled unconfirmed.
- Native task completion does not mean you approved the work. Approval is a separate owner action.
- This is not a remote execution or spending dashboard. It does not launch agents, edit native conversations, or invent activity or token usage.
- Keep the dashboard bound to localhost. Do not expose it directly on your LAN or the public Internet.

## Platform support

The source is designed for macOS, Windows and Linux. It uses platform-native paths and read-only SQLite access; a cross-platform CI workflow is included. macOS Apple Silicon portable execution was tested. Actual Windows and Linux device validation, Intel Mac hardware testing and public macOS notarization are still pending. The v0.9.1 desktop packages are preview builds and must be validated on the target operating system before a production release.

## Developer tests

```bash
npm test
```

The tests use isolated synthetic provider records, file paths and API data. No provider API calls are required.

## Roadmap

- Validate native Windows and Intel Mac packages and publish signed releases.
- Improve supported local provider schemas and connector diagnostics.
- Expand evidence review, project timelines and optional provider API adapters.

Built by **Howl Dev**.
