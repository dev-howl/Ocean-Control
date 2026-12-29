# Windows setup

## Preview download

Download the [Windows x64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.8.0/Ocean-Control-0.8-Windows-x64.zip) or [Windows ARM64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.8.0/Ocean-Control-0.8-Windows-arm64.zip) from the official release. Extract the entire ZIP to a regular folder, then double-click `Start Ocean Control.cmd`; use `Try Demo.cmd` to open fictional data. The packages include Node.js. These are unsigned preview builds and have not yet been validated on Windows devices; do not ignore Windows security warnings.

## First run

1. Install Node.js 22.13 or newer from [nodejs.org](https://nodejs.org/en/download). Node must be on PATH.
2. Optionally install [Git for Windows](https://git-scm.com/download/win) for Git status inspection.
3. Extract the source archive or clone the repository into a regular folder.
4. Double-click `Launch Ocean Control Demo.cmd` for the fictional demo, or `Launch Ocean Control.cmd` to open the real local dashboard.
5. The real dashboard uses http://127.0.0.1:17866/; demo-only uses http://127.0.0.1:17868/?demo=1.
6. Keep the console window open to continue local monitoring. Ctrl+C stops it.

The source launcher below still requires Node.js 22.13 or newer.

## Local data discovery

Codex defaults to your user profile's `.codex` directory and supports `CODEX_HOME`. Claude Code defaults to `.claude/projects` and supports `CLAUDE_CONFIG_DIR`. Compatible Claude Desktop installations may expose session metadata under `%APPDATA%/Claude/claude-code-sessions` or `%LOCALAPPDATA%/Claude/claude-code-sessions`.

When necessary, create a private `local-config.json` in the installation directory. For example:

```json
{
  "projectRoots": ["D:/Projects/MyGame"],
  "codexHome": "C:/Users/Example/.codex",
  "claudeHome": "C:/Users/Example/.claude"
}
```

Only add specific local project directories. Network shares, system locations and private directories are not supported. Never publish your local configuration, ledger or native session data. For WSL-hosted agents, run the dashboard in the same WSL environment; it does not automatically access remote or WSL file systems from Windows.

## Troubleshooting

Run `npm test` to test the isolated fixtures. If you report an issue, include the app version, Node version, OS, expected result and a screenshot with all personal information removed. Do not share credentials or chat transcripts.

Read [Architecture and usage](architecture-and-usage.md) for additional information.
