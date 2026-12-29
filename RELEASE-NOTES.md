# Ocean Control v0.8.0 — Source preview

## Highlights

- Unified project monitoring for Claude Code and Codex
- Exact workspace/Git identity matching, with explicit admission for unmatched roots
- Mission Desk, System Health, owner task tracking, local evidence and project notes
- 30-second refresh and honest stale/unavailable status
- Six themes, English and Turkish
- Sample-only demo and isolated cross-platform test fixtures

## Installation

Download the source or clone the repository. Install Node.js 22.13+ (Node 24 LTS recommended). Run `npm run demo` to explore fictional data, or `npm start` for local project tracking.

## Validation

- Local fixture and API tests passed on macOS Apple Silicon.
- macOS portable app tested from a mounted DMG on Apple Silicon.
- Windows x64/ARM64 archives were packaged and checked; real Windows device validation is pending.
- Linux and Intel Mac hardware validation remain pending.
- The macOS installer is ad-hoc signed; public distribution requires Developer ID signing and notarization.

No native installers are part of the public source preview. Data shown in the demo and media is fictional. This release intentionally does not launch provider agents or measure token usage.
