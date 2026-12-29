# Ocean Control Desktop v0.9.1 — preview

- Native, independent desktop window on macOS and Windows.
- Fixed live Codex activity for all approved, explicitly linked and automatically matched sources. Fresh recorded tool events now maintain the actual working state even when a turn began more than five minutes ago. Terminal events win; stale tasks remain unconfirmed, never assumed working.
- Tray/menu-bar controls, keep-running option, opt-in notifications and login startup.
- Same local project grouping, 30-second refresh, themes and language options from 0.8.
- Bundled native Node runtime and no separate Node/npm installation for packaged users.
- Existing trusted local service reused when available; the shell only stops its own child.
- Secure renderer sandbox, isolated context, no Node integration, localhost-only networking.
- Verified Apple Silicon app and universal Mac smoke tests; Windows x64/ARM64 packages built and architecture-checked.
- Windows device validation, Intel hardware validation, public Mac notarization and production Windows code signing remain pending.

## Downloads

- `Ocean-Control-Desktop-0.9.1-macOS-Universal.dmg` — Apple Silicon and Intel
- `Ocean-Control-Desktop-0.9.1-Windows-x64.zip`
- `Ocean-Control-Desktop-0.9.1-Windows-arm64.zip`
- `SHA256SUMS.txt`

Preview packages should not be represented as production-signed releases.
