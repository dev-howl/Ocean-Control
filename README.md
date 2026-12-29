# Ocean Control

**Your AI projects. One mission control.**

A local-first dashboard for people building with Claude Code, Codex and multiple AI agents. Stop searching through dozens of conversations. See your projects, related agent activity, blockers, decisions, tasks and evidence in a single workspace.

![Ocean Control project overview](docs/media/overview.png)

> Early source preview (v0.8.0). The screenshots contain entirely fictional project data. Native agent records are read-only; the demo never connects to your agents.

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

## Downloads (preview)

- **macOS:** [Universal DMG for Apple Silicon and Intel](https://github.com/dev-howl/Ocean-Control/releases/download/v0.8.0/Ocean-Control-0.8-macOS-Universal.dmg)
- **Windows:** [x64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.8.0/Ocean-Control-0.8-Windows-x64.zip) · [ARM64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.8.0/Ocean-Control-0.8-Windows-arm64.zip)

These preview packages include Node.js and do not need a separate Node/npm installation. Windows packages are not yet validated on Windows devices. The macOS app is ad-hoc signed, not notarized by Apple; platform security warnings should not be ignored.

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

The source is designed for macOS, Windows and Linux. It uses platform-native paths and read-only SQLite access; a cross-platform CI workflow is included. macOS Apple Silicon portable execution was tested. Actual Windows and Linux device validation, Intel Mac hardware testing and public macOS notarization are still pending. The preview downloads above are not production-signed installers.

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
