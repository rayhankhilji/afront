# Roadmap

Each milestone ends with something people can try. The agent service and UI (TypeScript) and the browser fork (C++) move in parallel. The TypeScript side never waits for a browser build; see [development.md](development.md).

## M0: Foundations

- **TypeScript:**
  - Monorepo skeleton: `packages/agent`, `packages/extension`, `packages/ui`, `packages/shared`.
  - CI for typecheck, lint, test and build.
  - `afrontd` starts and does the authenticated handshake with the extension.
  - Settings screen for model providers: add a key, test the connection.
- **Browser fork:**
  - `chromium/` pinned to current Stable.
  - `fetch` / `apply` / `build` scripts.
  - A branded build (name, icons) that launches on macOS.
  - The build steps in [chromium-fork.md](chromium-fork.md) checked against reality, with real build times recorded.
- **Done when:** a branded Afront.app launches; in dev Chromium, the side panel opens and can chat with a model you configured.

## M1: The agent can use a page

- **TypeScript:**
  - Agent loop with streaming, stop and step limits.
  - Browser tools through the extension bridge: snapshot, click, type, navigate, scroll, extract, screenshot.
  - Basic approvals for sensitive actions, enforced in code.
  - Side panel chat with tool-step display.
  - Scripted-model end-to-end tests on local fixture sites.
- **Browser fork:**
  - The UI extension built in as a component extension.
  - The first `chrome.afront` methods.
  - `afrontd` bundled and supervised.
- **Done when:** in the branded build, "find the cheapest item on this page and add it to the cart" works on a fixture shop, and it stops to ask before checkout.

## M2: Tasks in the background

- **TypeScript:**
  - Tasks: background agent tabs in their own group.
  - Tasks list and task view with transcripts.
  - Inbox notifications.
  - Per-site approval rules.
  - New tab page with search and ask.
  - Built-in ad and tracker blocking.
- **Browser fork:**
  - Agent tabs work while hidden.
  - Vertical tabs.
  - Signed and notarised macOS build.
  - Sparkle updates.
- **Done when:** the first public preview of a signed macOS download that updates itself.

## M3: Memory, routines, tools

- **TypeScript:**
  - Memory: notes, search, consolidation, a review screen.
  - History search as context.
  - Routines.
  - Projects.
  - MCP servers and skills.
  - Quick-ask popup.
  - Select-and-ask, capture and translate.
  - Tidy tabs.
  - Deep research mode.
- **Browser fork:** global shortcut for quick-ask; split view.
- **Done when:** a daily routine runs unattended, remembers preferences, and reports back in the inbox.

## M4: Passwords, CLI, Windows

- **TypeScript:**
  - Password vault: encrypted storage, autofill, import, agent sign-in without seeing secrets, and a lock that revokes agent access.
  - `afront` CLI and MCP server.
- **Browser fork:** Windows build, signing and updates.
- **Done when:** a Windows preview is out; the agent signs in to a fixture site from the vault.

## M5: 1.0

- Linux packages.
- Security review of approvals, the bridge, storage and the vault.
- Performance pass.
- Accessibility pass.
- Documentation for everyone, not just developers.
- Windows updater decision implemented.

## Later

- Payments with spending limits.
- Messaging channels: Telegram, Slack, Discord.
- Computer use for desktop apps.
- Context awareness.
- End-to-end encrypted, self-hostable sync.
