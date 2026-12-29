# Ocean Control Desktop — v0.9.1 preview

The desktop shell uses Electron 45.8.2 and the existing Ocean Control local dashboard. The shipped desktop bundles include the verified official Node.js v24.24.0 runtime for the corresponding architecture. Users do not need a browser, separate Node installation or administrator privileges.

## End-user packages

- [macOS Universal DMG](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/Ocean-Control-Desktop-0.9.1-macOS-Universal.dmg): drag **Ocean Control Desktop.app** to Applications. This preview is ad-hoc signed and not Apple-notarized. Apple Silicon tested; Intel hardware testing pending.
- [Windows x64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/Ocean-Control-Desktop-0.9.1-Windows-x64.zip) or [ARM64 ZIP](https://github.com/dev-howl/Ocean-Control/releases/download/v0.9.1/Ocean-Control-Desktop-0.9.1-Windows-arm64.zip): extract the entire folder, then double-click **Ocean Control Desktop.exe**. Use **Open Demo.cmd** to load only fictional data. Windows device testing is pending. Do not bypass security warnings.

The desktop UI opens in its own window. Closing the window keeps the application running in the tray by default. Choose **Quit Ocean Control** in the native menu to exit. You can turn on notifications or startup at login from the same menu. Both are off by default. Native notification availability depends on OS authorization and support. A notification never asserts silent agents are doing work or have crashed.

## Developer setup

Install a current Node 24 LTS, clone/extract this source, then:

```bash
npm ci
npm test
npm run test:desktop
```

Set `OCEAN_DESKTOP_NODE` to an absolute path to the native Node executable and run `npm run desktop:demo` for the desktop sample-only mode. Run `npm run desktop` for live local monitoring. Normal source/browser launchers remain available.

For an isolated desktop integration test:
```bash
OCEAN_DESKTOP_NODE="$(command -v node)" npm run desktop:demo -- --self-test
```

On Windows PowerShell:
```powershell
$env:OCEAN_DESKTOP_NODE = (Get-Command node).Source
npm run desktop:demo -- --self-test
```

An optional `OCEAN_DESKTOP_TEST_OUT` path records the smoke-test JSON and a screenshot of fictional data. The test never scans native provider data. The GitHub Actions workflow runs synthetic backend and desktop integration tests on Windows and macOS. Target hardware and public code-signing validation are separate from CI.

## Packaging

The packaging script uses the official Electron packager. Provide verified native Node.js binaries and license files under a runtime-cache folder containing `darwin-arm64/`, `darwin-x64/`, `win-x64/`, and `win-arm64/` with the correct `node` or `node.exe` and `Node-LICENSE.txt`. Verify official Node archive SHA-256 checksums before extraction. `darwin-universal` combines both Mac runtime binaries with `lipo` and requires macOS. Example:

```bash
node desktop/package-desktop.mjs darwin-universal /path/to/runtime-cache /path/to/output
```

Supported target selectors: `darwin-arm64`, `darwin-x64`, `darwin-universal`, `win32-x64`, `win32-arm64`. macOS output is ad-hoc signed for local preview use; public Mac binaries require Developer ID signing/notarization. Windows packages include an `Open Demo.cmd` launcher and remain unsigned previews until production signing and device testing.

Local state remains outside the application. No private configuration, credentials or provider session data belongs in release archives.
