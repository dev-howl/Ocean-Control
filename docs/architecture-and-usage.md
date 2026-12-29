# Ocean Control · v0.8

A local-first mission-control dashboard for people managing multiple AI-assisted projects. No subscription, backend account, npm install or external service is required. Built with Node.js and vanilla web technologies. It is an initial working release, not a finished production service.

## Easiest: portable downloads

Choose the architecture-specific Windows ZIP or universal macOS app package. The portable builds contain the official Node.js runtime, so no separate Node/npm installation is required. Extract and double-click the launcher; on macOS drag the app to Applications and open it. They store data outside the application in your account’s application data folder. The source starter below remains available for developers. The first public distribution still needs appropriate platform signing/notarization and real Windows validation.

## Start from source (Windows, macOS or Linux, Node.js 22.13+)

1. Unzip the starter into a normal folder. Install Node.js 22.13 or newer from https://nodejs.org if you don't already have it.
2. In Terminal, `cd` into the folder and run `node server.mjs`.
3. Open `http://127.0.0.1:17866/?demo=1` to look at the fully fictional demo. The sample data cannot be saved.
4. Open `http://127.0.0.1:17866/` for your real local dashboard. On Windows double-click `Launch Ocean Control.cmd`; on macOS double-click `Launch Ocean Control.command`; on Linux use `sh launch.sh`. See `windows-setup.md` for a Windows walkthrough. Local connectors discover supported installed Codex and Claude metadata. The server polls every 30 seconds while running. Keep the terminal process running or restart it when you need the dashboard.
5. In **Mission Desk**, review new main chats. Choose **Add as project**, **Link to project**, or **Keep out**. This only changes your local approved registry; it does not edit chats, run jobs, or start provider API calls. Children are classified under their root. Chat providers can change native metadata formats over time, so unavailable records are not treated as active.
6. In a project, set the current objective, create your own tasks, maintain project memory, and add acceptance notes or actual PNG/JPEG/WebP screenshots up to 5 MB. Owner tasks are editable. Native task statuses are read-only and provider completion is not acceptance.
7. Under **Connections & files**, click Check folders & Git for a scoped read-only audit of existing registered directories. Engine/tool indicators show detected project markers, not claimed tool usage or costs. Multi-provider rooms display a coordination caution; file-specific cross-agent conflicts are not yet tracked.

### Language and automatic refresh

Choose English or Türkçe in the top bar. The menus, task status labels, buttons, dialogs, timestamps and connection warnings are localized. Original project names, provider task titles and owner-authored records are unchanged. Fictional demo tasks, objectives, notes and evidence are fully translated in Turkish mode. The Turkish interface uses plain-language explanations for first-time users. The preference is saved locally. The dashboard automatically refreshes every 30 seconds; the visible live-sync countdown shows the next update. Editing a form postpones the UI update, while the local monitor continues checking. If the connection is unavailable, the dashboard retains its last successful results and labels them stale instead of inventing live activity.

### Visual themes

Choose the visual gallery or grouped theme selector in the top bar: Midnight, Carbon and Ember (dark), Pearl, Sand and Glacier (light). The preference is saved locally in the browser. The interface includes responsive project cards, semantic status indicators, a subtle pulse on truly working records, keyboard focus affordances and reduced-motion support. No fonts, images, or analytics are fetched externally.

### Windows demo and workspace discovery

Double-click `Launch Ocean Control Demo.cmd` for an entirely fictional dashboard on port 17868. Use `Launch Ocean Control.cmd` for real local data. Windows Claude Desktop discovery checks standard Roaming/Local Claude metadata directories if they exist; Claude Code and Codex respect `CLAUDE_CONFIG_DIR` and `CODEX_HOME`. You can override exact paths via `local-config.json` (`codexHome`, `claudeHome`, `claudeDesktopDir`). For projects on another local disk, explicitly list specific allowed folders using `projectRoots`, for example `["D:/Projects/MyGame"]`. The default restricts inspection to the current user’s non-private project folders. Do not select system folders, network shares or general storage roots. See the Windows guide.

### Demo-only run (no local provider scan)

Run `OCEAN_CONTROL_DEMO_ONLY=1 node server.mjs` and open `http://127.0.0.1:17866/?demo=1`. This disables all live endpoints and background scans. You can change the port using `OCEAN_CONTROL_PORT=17868`.

### Project-first automatic grouping

The dashboard now matches native main chat sources by hashed exact canonical workspace paths or Git common-directory identity. Approved sources with a unique strong identity match are combined on one project page; newly discovered chats that match an existing project appear automatically in that dashboard project, without creating an extra office. If two existing project identities match, the chat stays pending. Unmatched chats sharing a strong identity are presented as one discovery for confirmation. Names alone never cause a merge. Existing explicit links are retained; dashboard-only automatic matches do not silently admit an office room or launch provider work. Project names can be renamed independently of provider chat titles. Source details show the match reason.

## System Health

The watcher has a single job: poll and report source access, last-record timestamps, reported blockers and stale lifecycle evidence. A Codex working lifecycle event older than five minutes is marked Unconfirmed, not declared crashed. Claude records are native metadata rather than continuous API telemetry. The Mission Desk surfaces review requests, blockers, stale and missing sources; silent workers are not invented. The dashboard does not send push notifications or run external checks while the server is stopped. No API credentials, direct provider job execution, automatic token spend or fabricated percentage reporting.

### How it works / build your own version

- `server.mjs`: private localhost HTTP server, source normalization, project registry, connection watcher and owner ledger.
- `adapters/platform.mjs`: OS-specific metadata locations, portable path checks, read-only Node SQLite and Git discovery.
- `adapters/index_reader.mjs`: native root/child metadata ingestion and bounded lifecycle event reading; excludes guardian workers, scratch sessions and private task bodies from emitted records.
- `adapters/admission_tool.mjs`: explicit project-to-chat approval/linking. The neutral bundled seed is empty. The shared registry is `~/AgentHQ/OfficeDirectory` on each supported system; this intentionally interoperates with an installed Agent HQ. If you already have this registry, its saved decisions are respected. It only reads provider metadata and writes its own approved registry.
- `adapters/workspace_reader.mjs`: selected native project folder/Git discovery and status, bounded and read-only.
- `public/`: responsive interface, status cards, provider filtering, project roles, owner task board, evidence and memory pages.
- `demo.mjs`: entirely fictional sample project records.
- `.local-data/`: private runtime ledger and screenshot evidence (not part of the starter ZIP). `local-config.json` is an optional local-only configuration to reuse an existing compatible adapter and seed; never publish it.

You can extend the reader with an authorized provider API or a separate connection bot using the same normalized source contract: root `id`, `provider`, `title`, `updated` (epoch ms), `kind`, optional `status`, `workers[]` with `id`, `title`, `status`, `updated`, `source`, `detail`, `roleHint`. Emit `{version:1, offices:[...], codexStatus:'ok'|'unavailable'}`. Keep API polling, secrets and authentication server-side; never send raw chat transcripts or credentials into the browser. Actual API integrations require provider-specific authorization and validation; this version ships local adapters, not API integrations.

### Testing

`npm test` runs synthetic cross-platform tests including Windows drive/case/UNC path checks, native read-only SQLite access, Codex and Claude local metadata, safe Git inspection and project identity. No external API or credentials are required. The Windows/macOS/Linux CI workflow is included but has not been run on a Windows machine in this release environment.

`node identity.test.mjs` tests identity matching, ambiguity and explicit links. `node test.mjs` runs synthetic isolated API tests: merged providers, stale/blocked flags, manual task transitions, evidence upload, persistence, invalid image, cross-project and foreign-origin rejection. The demo images are marked illustrative and the public screenshot set excludes live data. The local service binds 127.0.0.1 and validates host, same-origin token and file limits. Do not expose it directly on the Internet or a LAN; a production remote service needs real user authentication and deployment security.

### Limitations / future work

Native schemas may vary by installation. Automatic task dispatch, native chat steering, provider API spend measurements, actual per-file agent edit attribution, independent chat-source linking for manual projects, release/build launching, and global notifications are future work. Owner verification is explicit rather than automatically derived from agent completion. Portable adapters use Node SQLite, platform-native local paths and Git on PATH. Windows path and metadata fixtures pass on macOS; actual Windows and Linux runtime tests remain to be run. The included CI workflow tests Windows, macOS and Linux on Node 22 and 24. Supported native metadata formats may vary across desktop versions; use the documented configuration overrides if needed.

### Building the portable download packages (developer only)

`build_portable.py` builds from the official Node.js v24.24.0 Windows x64/ARM64 ZIP and macOS x64/ARM64 tar.xz archives plus the official `SHASUMS256.txt`. It requires Python with Pillow and macOS iconutil, codesign and hdiutil. Run `python3 build_portable.py /path/to/archives /path/to/output`. The builder verifies archive SHA-256 values before extracting only the Node executable and license, builds the two Windows portable ZIPs and universal macOS DMG, and checks their integrity. The macOS package is ad-hoc signed; Apple Developer ID notarization remains required before public consumer distribution. The Windows builds are test-ready but require testing on Windows itself. The portable launcher keeps its data separate from program files and offers a local confirmed stop control.
