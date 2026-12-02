# Architecture

Afront is three programs that ship together as one app.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Afront browser (our Chromium fork, C++)                              │
│  • branding, defaults, vertical tabs, side panel wiring              │
│  • bundles the Afront UI extension and the chrome.afront API         │
│  • starts, watches and restarts afrontd                              │
│                                                                      │
│  ┌──────────────────────────────────────────────┐                    │
│  │ Afront UI (built-in extension, TypeScript)   │                    │
│  │  side panel · new tab · tasks · settings     │                    │
│  │  quick-ask · overlays · approval prompts     │                    │
│  │  browser bridge: tabs, CDP via debugger API  │                    │
│  └──────────────┬───────────────────────────────┘                    │
└─────────────────┼────────────────────────────────────────────────────┘
                  │ authenticated local connection (HTTP + WebSocket)
┌─────────────────▼────────────────────────────────────────────────────┐
│ afrontd: the agent service (Node.js, TypeScript)                     │
│  agent loop · model providers · tools · approvals · memory · routines│
│  vault engine · MCP client · CLI/MCP server · encrypted storage      │
└──────────┬──────────────────────────────────────────┬────────────────┘
           │ HTTPS, directly to the provider the user chose
           ▼                                          ▼
   Model providers (Anthropic, OpenAI,        Local models
   Google, OpenRouter, …)                     (Ollama, LM Studio)
```

## Why this split

- **Most of the work stays in TypeScript.** The UI and the agent service can be built and tested against an ordinary Chromium or Chrome, with no browser build at all. See [development.md](development.md). The fork only adds what an extension can't do.
- **The browser fork stays thin.** We have to re-apply our changes to every new Chromium release, every four weeks plus security fixes. Every line in the fork costs us forever, so it carries only branding, bundling, the private API and the few UI changes that need C++.
- **The agent outlives a tab.** Tasks, routines and the CLI keep running whether or not a browser window is open. The service is a separate process that the browser supervises.

## Components

### 1. Afront browser (`chromium/`)

A pinned upstream Chromium plus our patches and new files. It changes:

- **Branding:** name, icons, bundle IDs, about page and first-run.
- **Defaults:** privacy-respecting settings, no Google sign-in prompts, and our search-engine choices.
- **The built-in UI extension:** it loads as a component extension, so it's always present and can't be removed.
- **`chrome.afront.*`:** a private extension API that only the Afront UI extension can call. It provides:
  - service handshake and supervision status
  - browser settings the extension API doesn't expose
  - window and side panel control
  - keyboard shortcut management
  - default-browser state
- **Service supervision:** start `afrontd` with the browser, restart it if it crashes, and stop it on quit (unless routines are running).
- **Agent-tab behaviour:** background agent tabs render and lay out as if they were visible.
- **UI changes:** vertical tabs and an agent-tab group, where Chromium's own UI needs changing.

Details are in [chromium-fork.md](chromium-fork.md).

### 2. Afront UI (`packages/ui`, `packages/extension`)

A Manifest V3 extension written in React and TypeScript. It has two roles.

**Screens:**
- side panel chat
- new tab (search and ask)
- tasks list and task view
- settings
- quick-ask popup
- select-and-ask and capture overlays
- approval prompts

**Browser bridge:** this gives the agent hands. It attaches to agent tabs with the `chrome.debugger` API (Chrome DevTools Protocol) and relays commands from `afrontd` over the local connection. It also handles:
- tab groups
- downloads
- notifications
- autofill hand-off

Using `chrome.debugger` through the extension means we never open a remote-debugging port. Any program on the computer could connect to such a port and take over the browser.

### 3. afrontd (`packages/agent`)

The agent service: Node.js and TypeScript, shipped as a single executable inside the app.

- **Agent loop:** plan, then call tools, observe and repeat, with streaming output, cancellation, step limits, and context compaction for long tasks.
- **Browser tools:**
  - navigate, read a page as an accessibility snapshot with element references, click, type, select and scroll
  - wait for, extract and screenshot page content
  - tabs, downloads and file upload
  - all of these go through the UI extension's bridge
- **Other tools:**
  - web search and fetch
  - memory search and write
  - ask the user
  - request approval
  - MCP tools
  - sub-agents (deep research)
- **Approval gate:** see [security.md](security.md). Tool calls classified as sensitive are blocked in code until the user approves them. This doesn't depend on the model following instructions.
- **Model layer:** one interface over many providers. Supports streaming, tool calls, images and reasoning levels.
- **Memory:** markdown notes the user can read and edit, a local search index, and a background job that consolidates notes.
- **Routines:** a scheduler for recurring tasks. Approvals in unattended runs follow the user's rules; by default they are denied and reported in the inbox.
- **Vault engine (M4):** encrypted storage, unlocking, and autofill matching. Autofill gives the agent a "fill this field" capability without revealing the secret.
- **Interfaces:**
  - a typed local API for the UI (HTTP + WebSocket events)
  - the `afront` CLI
  - an MCP server that other AI tools can use

## Local API and authentication

- `afrontd` listens only on loopback (`127.0.0.1`), on a port chosen at start-up.
- At start-up the browser and `afrontd` exchange a one-time secret through the launch channel, not through any file another program could read. The UI extension gets a session token through `chrome.afront`.
- Every request carries that token. Requests from any other origin are refused, and CORS is restricted to the extension's origin.
- The CLI authenticates with a per-user token stored in the OS keychain.

## Data on disk

Everything lives in one per-user folder: `~/Library/Application Support/Afront` on macOS, `%LOCALAPPDATA%\Afront` on Windows, `~/.local/share/afront` on Linux.

| Data | Storage | Protection |
|---|---|---|
| Settings and task index | SQLite | Encrypted fields where sensitive |
| Transcripts | SQLite + files | Encrypted |
| Memory notes | Markdown files | Encrypted at rest; shown decrypted in the app |
| API keys, OAuth tokens | OS keychain | OS keychain |
| Vault | Encrypted database | Vault key, unlocked by the user |
| Browser profile | Chromium profile | Chromium's own protections |

A data key, generated on first run, encrypts the stored data. The OS keychain protects that key, and on hardware that supports it, so does the Secure Enclave or TPM.

## Technology choices

| Area | Choice | Licence | Why |
|---|---|---|---|
| Browser | Chromium (pinned Stable) | BSD-3 | The standard engine; best compatibility |
| Optional privacy patches | ungoogled-chromium (subset) | BSD-3 | Well-maintained patches that remove Google services |
| Service runtime | Node.js LTS, single executable | MIT | One language across service, UI and CLI |
| HTTP server | Hono | MIT | Small and fast; HTTP and WebSocket |
| API contracts | tRPC + zod | MIT | Typed end to end between UI and service |
| Model providers | pi-ai behind our own interface | MIT | Many providers, tool calls and streaming already solved; swappable |
| CDP client | Our own thin client over the extension bridge, with Playwright-style helpers | — | No open debugging port |
| UI | React, Vite, Tailwind | MIT | Widely known; fast builds |
| Storage | SQLite (`node:sqlite` or better-sqlite3) | MIT / public domain | Single file, reliable |
| Keychain | `@napi-rs/keyring` | MIT | Cross-platform OS keychain access |
| Local search | sqlite-vec + a small embedding model | MIT/Apache-2.0 | Runs on the device |
| MCP | `@modelcontextprotocol/sdk` | MIT | Official SDK |
| macOS updates | Sparkle 2 | MIT | Standard for Mac apps outside the App Store |
| Windows updates | Decided in M5 (Omaha or WinSparkle) | Apache-2.0 / MIT | See [chromium-fork.md](chromium-fork.md#7-updates) |

## Repository layout (planned)

```
chromium/            Chromium version pin, patches, new source files, branding, build scripts
packages/agent/      afrontd: the agent service
packages/extension/  MV3 shell: background bridge, manifest, chrome.afront typings
packages/ui/         React screens (side panel, new tab, tasks, settings, overlays)
packages/shared/     API contracts and shared types
packages/vault/      Password manager engine and autofill (M4)
apps/cli/            afront CLI and MCP server (M4)
docs/                Product, architecture, build and security docs
```
