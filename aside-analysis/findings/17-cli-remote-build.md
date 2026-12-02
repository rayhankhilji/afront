# 17. aside CLI, channels, routines, remote control, build and release

Slice owner: 17-cli-remote-build. Round-2 dossier. Static analysis only. Nothing was executed, signed in, or downloaded. Secrets were not encountered; environment variable names are listed without values.

Label key: **[O]** Observed (literal in code, file or string), **[D]** Derived (mechanical consequence of observed code), **[I]** Inferred, **[U]** Unknown.

Path shorthand used below:
- `CLI/` = `$S/split/cli-src/` (recovered first-party source; `src/*.ts.mjs`, `packages/common/*`). Line numbers are the line numbers in those `.mjs` copies.
- `FD/` = `$S/featdirs/channels-routines-remote/` (pretty-printed daemon modules for this feature; module name in the file name).
- `DM/` = `$S/split/daemon/` (other daemon modules).
- `$S` = `/tmp/claude-0/-home-user-afront/92e7ab97-57c5-5073-bd37-642e6c082d99/scratchpad`.

---

## 1. Scope and inputs

| Piece | What was used | Counts / notes |
|---|---|---|
| CLI recovered source | `CLI/src/*.ts.mjs` (program 450 lines, index 2225, auth 257, session-host 165, launch-aside 227, model-spec 12, lib 3 files), `CLI/packages/common/{ai,ai/realtime,cloud-agent,remote-control,developers,session-host,utils}`, `CLI/packages/native-helper-binding` | 34 files on disk. REA digest `$S/digests/cli.md` parsed 33 files, 35,266 AST nodes, 0 parse failures. |
| CLI bundle | `$S/rea/cli-sea/__node_sea__/main.mjs` (79,705 lines, unminified, keeps `// <path>` comments) | Used for version strings, pnpm store paths, module comments. |
| Linux CLI SEA | `$S/dl2/cli/lx/aside` (ELF x86-64, dynamically linked, not stripped, 153,668,736 bytes) | Grep only (`grep -abo`/`-a`). |
| macOS CLI app | `$S/dl2/cli/mac/Aside CLI.app/Contents/{Info.plist, embedded.provisionprofile, MacOS/aside (148,690,368 bytes), Resources/native/aside-native.node (9,246,656 bytes)}` | Plist and provisioning profile parsed with `python3 -I` (plistlib). |
| Installer | `$S/dl2/cli/install.sh` (138 lines) | Read in full. |
| Windows installer | `$S/dl/AsideInstaller-x64.exe` (11,425,856 bytes), round-1 REA outputs `$S/n5/pe-*.out`, carve `$S/n5/carve/` | Round-1 REA results summarized in section 7.6. |
| Feature dir | `FD/`: 54 modules, 9,400-odd lines of first-party-looking code plus a vendored `rrule` library (`1233-cjs-rrule.mjs`, 2,407 lines) | REA digest `$S/digests/channels-routines-remote.md`: 54 files, 58,747 AST nodes, 113 boundary nodes, 0 parse failures. Its semantic summary is mostly boundary noise; the feature was read directly. |
| REA commands run live | None in this slice. The digests above were produced earlier and were read, not regenerated. | Recorded here so the record is complete. |

Module naming caveat: `FD/3732-esm-queries.mjs` is a password-vault query module (it uses `passwordDb`, `VaultAccessTable`; lines 155-197) and belongs to the vault feature. It was not analysed here.

---

## 2. Architecture of this slice

```
                          +--------------------------------------------+
 user / coding agent      |  aside CLI  (Node v26.13.1 SEA, 1.26.1126.1735)
  |  aside "task"         |  commander 15.1.0 (program.ts)             |
  |  aside mcp  (stdio)   |  index.ts: runExec / runRepl / runMcp /     |
  |                       |            runSession* / runHost* / runUpdate
  +--------------------->  |  auth.ts     -> ~/.aside/cli/auth.json      |
                          |  session-host.ts -> ~/.aside/cli/config.json |
                          |  launch-aside.ts (open Aside in background)  |
                          +----+--------------------------+-------------+
                               | local (default)           | --host remote|<id>|<name>
                               v                           v
   127.0.0.1:21420 (stable)  +----------------+    api.aside.com tRPC (Bearer)  [I: relay]
   127.0.0.1:21421 (canary)  | Aside daemon   |        |  allowlists: remote-control (31 procs)
   challenge -> sign ->      | /trpc          |        |              cloud-agent (26 procs)
   AsideDaemonSessionToken   | /agents/chat/* |        v
   WS /agents/chat/<id>?client=cli   <---- realtime envelopes (agent-stream-protocol)
                               ^                       remote host daemon (Remote Control)
                               |
                 native helper: aside-native.node  cdp-sign (key held by OS; signature algorithm [U])
                          releases.aside.com: cli/AsideCLI-<plat>-latest.json, cli/AsideCLI-<plat>-<ver>.{tar.gz,zip}, install.sh
```

Data flow for `aside "task"`: program.ts -> `runExec` (index.ts:1295) -> `openExecSession` (1221) -> daemon `sessions.create` (1460-1520) -> `createChatClient` (1133) -> `PiAgentRealtimeClient` over WebSocket `/agents/chat/<id>?client=cli` (index.ts:1273) -> stream events printed (answer to stdout, thinking and tool calls to stderr; program.ts execHelpText).

---

## 3. The CLI

### 3.1 Command tree (every command, subcommand, argument and flag)

Source: `CLI/src/program.ts.mjs`, `buildProgram` (`actions` object wired in `index.ts`). Line numbers are the definition lines.

Root (`aside [options] [prompt...]`, program.ts:216):

| Flag | Meaning (help text, verbatim or near) | Notes |
|---|---|---|
| `[prompt...]` | Task prompt or URL for the browser agent | A URL alone works (`aside https://...`, rootHelpText). |
| `--account <ACCOUNT>` | `u0` (first browser profile) or `u0:<PROFILE_ID>` | `parseProfileSelector` (program.ts, top). |
| `--host <HOST>` | `local`, `remote` (one registered host), remote host id, or full device name | Resolution in `matchSessionHost` (session-host.ts:46). Cloud hosts rejected (see 3.6). |
| `--profile <PROFILE>` | Browser profile id on the selected host | Conflicts with continuing a session. |
| `--incognito` | Incognito window, task kept private | Not allowed with cloud host (index.ts:1243). |
| `-m, --model <MODEL>` | `id` or `provider/model` | `parseModelSpec` splits at first `/` (model-spec.ts:3-11). |
| `-p, --provider <PROVIDER>` | Model provider name | |
| `--providerId` | Deprecated, hidden | Warns (`deprecated`). |
| `-s, --speed <SPEED>` | `default` or `fast` | `speedOptions`. |
| `--effort <EFFORT>` | `MODEL_THINKING_LEVELS` plus `ultrabrowse` | `effortOptions` (program.ts top). `ultrabrowse` sets `runtimeConfig.proactiveMode` (index.ts ~1480). |
| `-t, --thinking <EFFORT>` | Deprecated, hidden | |
| `--permission <MODE>` | `ask`, `guard`, `full-access` | `ask` and `guard` both map to `guard`; `toSessionPermissionMode` (program.ts). Default is Guard. |
| `--timeout <DURATION>` | `30s`, `5m`, `1h`, or plain seconds | Stops waiting only; session keeps running (`parseDuration`). |
| `--json` | Print session, outcome and answer as JSON (requires a prompt) | |
| `--log-dump <FILE>` | Dump raw agent events (hidden) | `appendLogDump` (index.ts:243). |
| `--update` | Shortcut for `aside update` | |
| `-V, --version`, `-h, --help` | | Version is `CLI_VERSION` (index.ts:39). |
| `aside help [command...] [--json]` | Human help or JSON command tree | `describeCommand` (program.ts). |

Top-level commands:

| Command | Synopsis and flags | Line |
|---|---|---|
| `exec` | `aside exec [options] [prompt...]`; same options as root minus `--update`. Exits 0 on completion, 1 on failure or `--timeout`, 2 on usage error. | 250 |
| `repl` | `aside repl [--file <FILE>] [--json] [--account] [--host] [--profile] [--incognito] [code...]`. Playwright-style JS, 120 s timeout; `--file -` reads stdin; exit 1 when code throws. | 251 |
| `mcp` | `aside mcp [--computer-use] [--app <NAME_OR_BUNDLE_ID>]...` plus account/host/profile/incognito. `--app` needs `--computer-use`; `--profile` and `--incognito` are rejected with `--computer-use`. | 271 |
| `guide [topic]` | Prints the REPL guide; only topic is `repl`. | 419 |
| `login` | `[--email <EMAIL>] [--password] [--device-code]`. Default is device-code approval; `--password` conflicts with it. Password read from stdin when piped. | 392 |
| `logout` | Removes CLI credentials and revokes refresh-token family (best effort). | 396 |
| `update` | `[-y, --yes]` install without confirmation. | 441 |

Command groups:

| Group | Subcommands (flags) | Line |
|---|---|---|
| `session` (Sessions:) | `list [--json]`, `inspect <id> [--json]`, `resume <id> [prompt...] [--timeout]` (no prompt means interactive shell), `stop <id> [--json]`, `steer <id> <prompt...> [--json]` (interrupt with new prompt), `queue <id> <prompt...> [--json]` (run after current step), `archive <id> [--json]`, `delete <id> [-y, --yes] [--json]` ("cannot be undone"; `--yes` required without a terminal). All take `--account`, `--host`. | 297-352 |
| `host` (Hosts and accounts:) | `list [--json]`, `profiles [--host] [--json]`, `use <host>` (set default session host), `status [--json]`. | 359-370 |
| `account` | `list [--json]`, `status [--json]` (positional `[id]` deprecated), `use <id>` (`u1`, `u1:<PROFILE_ID>`, or `default`). | 374-383 |
| `memory` (read-only) | `search <query...> [-n, --limit 1-10] [--json]`, `list [--json]`, `show <path>` (e.g. `MEMORY.md`, `people/jane.md`), `path`. | 397-411 |
| `skills` (Memory and skills:) | `list [--json]`, `show <name>` (e.g. `slack`, `google-gmail`), `install [--target <id>] [--path <DIR>]`. `--target` choices: `general`, `codex`, `claude-code`, `cursor`, `opencode`, `openclaw`, `hermes`, `t3-code`, `herdr`, `orca` (skill-targets.ts:13-75). `--path` writes `<DIR>/aside-browser/SKILL.md`. | 412-418 |
| `settings` (Setup:) | `get` (effective CLI settings as JSON), `save-sessions <enable\|disable>` (CLI runs on chat list; default disabled), `computer-use <enable\|disable>` (per account), `analytics <enable\|disable>` (per account), hidden `set-default-profile <id>` (deprecated, use `account use`). | 420-437 |

Hidden or internal (not in help): `providerId`, `thinking`, `log-dump`, `settings set-default-profile`. `quietCommands` (program.ts) suppresses update notices for `mcp`, `guide`, `update`, `settings get`.

Help-text facts worth quoting: root help lists `aside repl "..."`, `aside mcp`, `aside update` (rootHelpText). `aside guide` text ("Before using REPL, read Aside built-in skills first", `repl_guide_default`, program.ts:446) tells the agent to check built-in site skills (slack, gmail, notion, google apps, youtube, linkedin, aside) before driving a site.

### 3.2 Environment variables read by the CLI

| Name | Where | Meaning |
|---|---|---|
| `ASIDE_API_TOKEN` | auth.ts:78-81; root help | Bearer token for API and remote hosts; overrides `auth.json`. |
| `ASIDE_CLI_INSTALL_DIR` | lib/paths.ts:3; index.ts (native helper) | CLI state dir (default `~/.aside/cli`). |
| `ASIDE_CLI_AUTH_PATH` | auth.ts:3 | Credential file path only. |
| `ASIDE_API_URL` | session-host.ts:3 | Default `https://api.aside.com`. |
| `DAEMON_BASE_URL` | index.ts:5 | Daemon base URL override (development). |
| `DAEMON_AUTH_JWT` | index.ts createDaemonClient | Skips the challenge flow and sends `AsideDaemonSessionToken <jwt>`; WebSocket subprotocol `aside.daemon.auth.<jwt>`. Name only recorded. |
| `ASIDE_PRODUCT_VARIANT` | index.ts:3; native-helper-binding:6 | `stable` or `canary`. |
| `ASIDE_RELEASE_BASE_URL` | index.ts:6 | Default `https://releases.aside.com`. |
| `ASIDE_CLI_INSTALL_URL` | index.ts:7 | Overrides the POSIX install script URL used by `update`. |
| `ASIDE_CLI_LATEST_URL` | index.ts:66-67 | Overrides the latest-release manifest URL. |
| `ASIDE_CLI_UPDATE_CHECK=0`, `NO_UPDATE_NOTIFIER` | index.ts:113 | Disable update notices. |
| `ASIDE_NATIVE_HELPER_BINDING` | native-helper-binding:65 | Explicit path to `aside-native.node`. |
| `ASIDE_MCP_REPL_IDLE_TIMEOUT_MS` (default 30 min), `ASIDE_MCP_HANDSHAKE_TIMEOUT_MS` (default 60 s), `ASIDE_MCP_DEBUG=1` | index.ts:216-241 | MCP timers and debug log lines on stderr. |
| `ASIDE_CALLER_AGENT`, `ASIDE_CALLER_SESSION_TITLE` | index.ts:40-47 | Identify the calling agent in session metadata. |
| `ASIDE_DEBUG=1` | lib/terminal.ts:24 | Raw causes in errors. |
| `NO_COLOR`, `FORCE_COLOR`, `CI`, `TERM` | lib/terminal.ts:8-27 | Output and prompt behaviour. `CI` disables prompts. |
| `T3CODE_HOME`, `HERDR_APP_HOME`, `HERDR_CONFIG_PATH`, `ORCA_USER_DATA`, `OPENCLAW_STATE_DIR`, `HERMES_HOME`, `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, `APPDATA`, `LOCALAPPDATA` | developers/skill-targets.ts:4-70 | Locate each coding agent's skill directory. |
| `ASIDE_CLI_VERSION`, `ASIDE_CLI_BASE_URL`, `ASIDE_CLI_BIN_DIR` | install.sh:26-29 | Installer overrides. |

### 3.3 Finding and starting the daemon

- **Daemon address.** Stable `http://127.0.0.1:21420`, canary `http://127.0.0.1:21421` (daemon-url.ts:3-4) [O]. Canary is chosen by `ASIDE_PRODUCT_VARIANT=canary` (index.ts:3-4) [O].
- **Auto-start.** When a request fails with `ECONNREFUSED`, `getAsideStartState` returns `stopped` (launch-aside.ts:25-35). The CLI then opens Aside in the background: on macOS `/usr/bin/open -g -b at.studio.AsideBrowser` (or `...AsideBrowserCanary`) and then hides it with a JXA script (`MAC_APP_SCRIPT`, launch-aside.ts:57-94, `runOpenCommand` 108-141). On Windows it spawns `%LOCALAPPDATA%\Aside\Application\Aside.exe` (or `ProgramFiles`) detached (launch-aside.ts:37-55) [O]. On Linux `getOpenAsideCommand` returns `undefined` ("Linux has no Aside Browser") [O].
- **Readiness.** `GET /health` must report `ready === true`; poll every 500 ms, 60 s budget (launch-aside.ts:3-4, 182-222) [O].
- **Cross-process claim.** Parallel CLI processes share one open via numbered claim files in `os.tmpdir()/aside-cli-open-claims/` created with `wx` and checked for liveness (launch-aside.ts:11, 143-180) [O]. Concurrent starts in one process share a promise (`starting`) (189-221) [O].
- **Stopped-state wording.** `ASIDE_NOT_RUNNING_HINT` tells agents not to switch to another browser, because only Aside has the user's logged-in sessions (launch-aside.ts:56) [O].
- **Browser-connecting retries.** Errors with `appCode` in `bridge-unreachable`, `no-profile`, `no-normal-window` are retried for 45 s after a fresh start, with 1 s retry delay and the message "Waiting for Aside Browser to connect..." (launch-aside.ts:5-6, 223; index.ts createDaemonClient retryLink) [O].

### 3.4 How the CLI authenticates to the daemon (`daemon-url`, `daemon-auth`)

Source: `CLI/packages/common/utils/daemon-auth.ts.mjs`, `CLI/src/index.ts.mjs:130-137, 165-215`, `CLI/packages/native-helper-binding/src/index.ts.mjs`.

1. `GET /auth/daemon/challenge?clientKind=cli` returns `{ challenge, challengeId }`. Request timeout 10 s (daemon-auth.ts:4) [O].
2. The CLI builds `signingInput = "Aside Daemon Auth v1\0" || challenge` (daemon-auth.ts, `daemonAuthorizer`) [O].
3. `signChallenge` calls the native helper `runNativeHelperCommand("cdp-sign", {challenge})` (index.ts:130-137) [O]. The helper is `aside-native.node` loaded in-process with `require` (native-helper-binding:75-88). The key is held by the OS (Secure Enclave or Windows key store) per round-1 notes; the algorithm is [U] from the CLI side.
4. `POST /auth/daemon/session` with `{ challengeId, signedChallenge }` returns `{ access_token, expiresInSeconds }`. A 401 on this step triggers one retry (daemon-auth.ts, `resolve`) [O].
5. Requests carry `Authorization: AsideDaemonSessionToken <access_token>`; `credentials: "omit"` (daemon-auth.ts, `fetchDaemon`) [O].
6. On a 401 with the daemon's own middleware body (`UNAUTHORIZED`, "Missing or invalid daemon Authorization.") the token is cleared and the request retried once (daemon-auth.ts `isDaemonMiddlewareError`, `fetchDaemon`) [O]. A 503 "Daemon startup is still in progress." becomes an error (daemon-auth.ts:6) [O].
7. Token caching: in memory. The CLI passes no `storageCache` (index.ts `daemonAuthorizer({clientKind:"cli", ...})`), so nothing is written to disk for daemon tokens [D]. Browser-extension callers use `chrome.storage.session` (daemon-auth.ts:27-68) [O].
8. WebSocket: `GET /auth/daemon/verify` first, then `new WebSocket(url, "aside.daemon.auth.<token>")` (daemon-auth.ts `connectWebsocketToDaemon`) [O].
9. Error classification (`toDaemonUnavailableError`, index.ts:144-164) distinguishes: sandbox or EACCES/EPERM denial ("Allow this local connection in your coding agent's permission prompt"); Windows key not found for a different OS user ("the key belongs to the OS user who runs Aside Browser"); generic auth failure ("Do not reset installation keys or sign out to repair this") [O].
10. Web dev server path (`localhost:5175`) reads `VITE_ASIDE_DAEMON_AUTH_TOKEN` (daemon-auth.ts:248-258) [O]. Not CLI-relevant but shows the same client is shared with the web UI.

### 3.5 CLI credentials (`auth`) and the sign-in flows

Files under `~/.aside/cli/` (or `ASIDE_CLI_INSTALL_DIR`): `auth.json`, `config.json`, `update-check.json`, `native/<sha256>/aside-native.node` (Windows only, see 3.11) [O].

- **auth.json** (auth.ts:3-35): schema `{ email?, userId?, accessToken, refreshToken, expiresAt(ms) }`. Written as plain JSON with `mode: 384` (0600), via a temp file and rename (auth.ts:20-29) [O]. **Not encrypted** [D]. This answers round-1 VT-41.
- **Refresh.** `getCliAuthAccessToken` returns the stored token unless it expires within 60 s (auth.ts:78-94) [O]. Refresh posts `/auth/token/refresh`. A `REFRESH_TOKEN*` error code clears the file and asks the user to run `aside login` again (auth.ts:86-92) [O]. One forced refresh on a 401 (session-host.ts `createApiFetch`, 84-99) [O].
- **Sign-in options** (`runLogin`, index.ts:717-735):
  - Device code (default): `POST /auth/device-code/start` with `{email, deviceName (os.hostname() or "Aside CLI"), device}`, then poll `POST /auth/device-code/poll` at >= 5 s intervals with exponential backoff capped at 60 s, 10-minute lifetime, `redirect: "error"` (auth.ts:136-238) [O]. The user confirms in Settings > Account > Devices and types the code printed by the CLI (auth.ts:170-175) [O]. Cancel posts `/auth/device-code/cancel` (auth.ts:228-236) [O].
  - Password: `POST /auth/signin` with `accountId: 0` (auth.ts:100-118). Error text: "If you signed up with Google, run 'aside login' on a machine where Aside Browser is running." [O].
  - Derive from the running app: `POST /auth/token/derive` with the daemon's access token creates a fresh CLI-owned token family (auth.ts:96-98) [O]. The choice between these is made in `runLogin` [U: branch logic not read in full].
- **Device identity.** `getCliDeviceRegistration()` (index.ts:682-716) sends `ikSigKeyFingerprint = "sha256:" + sha256(publicKey)` (index.ts:712) [O]. The public key comes from the native helper.
- **Logout.** `logoutCli` deletes `auth.json` and posts `/auth/signout` with `revokeScope: "refresh_token"`, best effort (auth.ts:240-257) [O].
- **Remote API auth.** Remote calls use `Authorization: Bearer <token>` (session-host.ts `createApiFetch`) [O].

### 3.6 Host routing: local, remote, and the cloud-agent and remote-control allowlists

- **Host spec grammar** (`matchSessionHost`, session-host.ts:46-82) [O]: `local`; `remote` (exactly one registered host, else error asking for id or name); a UUID becomes `remote:<id>`; `remote:<id>`; device name matched case-insensitively (ambiguous names error; unique prefix suggested). `cloud` and `cloud:<root>` are rejected: "Aside Cloud hosts are not available from the CLI yet — use 'local' or a remote host." [O]. The comment says the cloud create and stream path "has not been validated from the CLI" [O].
- **Host capabilities** (session-host/index.ts:29-38): local `tabs, files, attachments, openInSystem, computerUse`; remote `attachments`; cloud `files` [O]. So computer use and browser tabs are local-only from the CLI's view.
- **Routing rule** (session-host/index.ts:53-59, `isSessionHostProcedure`): account-wide procedures (settings, memory, billing) always go local; each host's allowlist is the routing table [O]. Local host uses the daemon's own tRPC; remote hosts use `createSessionHostLink` with `apiBaseUrl` (session-host/client.ts:13) [O]. The full relay path (api.aside.com -> host) is [I] from the constructor parameters.
- **Remote Control allowlist** (`CLI/packages/common/remote-control/allowlist.ts.mjs:9-41`, `REMOTE_CONTROL_TRPC_PROCEDURES`, 31 procedures) [O]:
  - sessions (21): `list, listPreviewItems, get, messages, turns.list, turns.messages, turns.activeMessages, listRuns, create, createAndPrompt, deliverChannelTask, channelTaskSnapshot, update, archive, unarchive, markRead, markUnread, abort, interrupt, resolveSuspension, rejectSuspension`.
  - projects.list; models.listSupported, models.listAvailable, models.listAvailableImages.
  - CLI remote-run set (6): `cli.replStart, cli.browserProfiles, cli.resolveBrowserBinding, cli.replRun, cli.replState, cli.replClose`.
  - WebSocket paths allowed (`parseRemoteControlWsPath`, same file): `/agents/chat/:id`, `/ws/sessions/:id`, `/ws/event-bus` (pattern must match `^session:`), `/sessions/:id/files` (chunked attachments). Comment: event bus is "list-invalidation only" [O].
  - Fail-closed statement: "Adding a procedure later is an allowlist edit" [O].
- **Cloud-agent allowlist** (`CLI/packages/common/cloud-agent/allowlist.ts.mjs:12-40`, `CLOUD_AGENT_TRPC_PROCEDURES`, 26 procedures): `channelTaskSnapshot, get, messages, turns.list, turns.messages, turns.activeMessages, messageRows, listRuns, liveToolCalls, childSessions, update, markRead, markUnread, abort, interrupt, steer, compact, removeQueuedMessage, resolveSuspension, rejectSuspension, editUserMessage, branch, clearMessages, archive, unarchive, delete` [O]. Exposed as `POST /cloud-agent/sessions/:root/trpc/:procedure`. Account-level create and list go to `POST/GET /cloud-agent/sessions` (session-host/index.ts:44-50, 61-63) [O]. Not included: `files.*` (daemon disk), `tabs.*`, `list*` [O].
- **Host error hints** (session-host.ts:101-107): `HOST_OFFLINE` (nothing sent; start Aside Browser with Remote Control enabled), `HOST_RPC_TIMEOUT` and `HOST_DISCONNECTED` (may have run; check before retrying), `HOST_DISABLED`, `HOST_FORBIDDEN` ("Host not found"), `PAYMENT_REQUIRED` ("Remote Control requires the Pro plan.") [O].
- **Relay retry policy** (session-host.ts:121-160): delays 1 s, 2 s, 5 s, 10 s, 15 s, 30 s, 30 s (about 93 s total). Retry rules: `HOST_OFFLINE` always; queries; repeat-safe mutations `cli.replStart` and `cli.replClose`; `cli.replRun` only when `runId` is present (the host dedupes). Non-repeatable calls such as `sessions.createAndPrompt` fail fast once possibly delivered [O].

### 3.7 The realtime agent client

Files: `CLI/packages/common/ai/pi-agent-realtime-client.ts.mjs` (1,173 lines), `ai/realtime/realtime-transport.ts.mjs` (141), `ai/realtime/command-ack-tracker.ts.mjs` (46), `ai/stream-event-reducer.ts.mjs` (64), `ai/assistant-delta-assembler.ts.mjs` (178), `ai/agent-stream-protocol.ts.mjs` (103), `ai/message-helpers.ts.mjs`, `ai/turns.ts.mjs`, `ai/steering.ts.mjs`, `ai/provider-error.ts.mjs`, `ai/oauth-refresh-error.ts.mjs`.

- **Endpoint.** Remote: `${hostBaseUrl}/agents/chat/<id>?client=cli`. Local: `${DAEMON_BASE_URL}/agents/chat/<id>?accountId=<n>` (index.ts:1272-1273) [O]. Socket creation uses the daemon auth above or a host token (`withSessionHostToken`, index.ts:1275) [O].
- **Envelopes** (agent-stream-protocol.ts). Client to server: `{op:"command", protocolVersion:1, commandId, profileId?, command}`, where `command.type` is one of `prompt | continue | steer | queue | interrupt` (lines 7-50). Server to client: `ready {sessionId, running?}`, `ack {commandId, commandType, duplicate?}`, `event {runId, seq, event}`, `error {message, commandId?}`, `ping` (lines 58-88) [O].
- **Limits.** Max 32 messages per command; max 256,000 characters of serialized command (agent-stream-protocol.ts:3-4, superRefine at 42-47) [O]. Unknown envelopes parse to `null` (line 93-103) [O].
- **Reconnect.** Start command without an ack: `MAX_RECONNECT_ATTEMPTS = 5`. Stream drop for a live run: unbounded, with delays 500, 1000, 2000, 4000, 8000 ms, then capped at 15 s (pi-agent-realtime-client.ts:3-13) [O]. UI notice after 6 s (line 15). Publish batching every 80 ms (line 16). Browser `offline` skips the backoff (line ~203-204) [O]. "Reload session to resync" triggers a resync (line 35) [O].
- **Ack tracking.** One pending command at a time. `track(commandId)` returns a promise resolved by a matching `ack`, rejected on `Session switched`, `Client disposed`, or `Chat websocket closed before ack (<code> <reason>)` (command-ack-tracker.ts; pi-agent-realtime-client.ts:740-804) [O].
- **Run tracking.** `StreamEventReducer` keeps at most 8 runs (stream-event-reducer.ts:3) [O]. `AssistantDeltaAssembler` materializes streaming assistant messages from deltas (assistant-delta-assembler.ts:12-36) [O].
- **CLI printing.** `createChatClient` routes `thinking_delta` to stderr (dim), `text_delta` to stdout, buffers at 16 ms (`STREAM_OUTPUT_FLUSH_INTERVAL_MS`, index.ts:13 and 1133-1216) [O]. Tool start prints `toolName(args)` to stderr; tool results print with ` > ` prefix (index.ts:1133-1216) [O].
- **Session creation** (`createExecSession`, index.ts:1460-1520) [O]: `trigger: {type:"user", source:"cli", client, caller}`; `ephemeral = incognito || (options.ephemeral ?? cli.ephemeral ?? true)`, so CLI sessions are ephemeral by default (round-1 "removed ~15 min after finish" is not confirmed here; the pruning timer was not located [U]); `permissionMode` only when `--permission` given; `runtimeConfig: {proactiveMode, strictModelSelection, finalConfirm:false, unattended}`. Model default is read from `settings.get defaultModel`; `ultrabrowse` picks the highest visible thinking level (`getHighestVisibleThinkingLevel`).
- **Steering** (`runSessionSteer`, index.ts:1013) and **queue** (1029) call the daemon or host `sessions.steer` and `sessions.queue` (CLOUD and REMOTE allowlists include both) [O].

### 3.8 `aside repl` and `aside mcp`

- **`aside repl`** (index.ts:1552-1670): the REPL runs in a session (`cli.replStart`, `cli.replRun`, `cli.replState`, `cli.replClose`), with `openTab`, `attachBrowserTab`, `listBrowserTabs` globals (program.ts repl help) [O]. Output via `formatReplResult` (1539).
- **`aside mcp` is in the CLI binary, not a separate server.** `runMcp` (index.ts:1689-2180) creates `new McpServer({name:"aside", version: CLI_VERSION})` over `StdioServerTransport` (index.ts:1736-1740) [O].
  - Normal mode tools (index.ts): `repl` (1999; "Run Playwright-style JavaScript against open pages (120s timeout)", inputs `title`, `code`, `profile_id?`, `session_title?`), `browser_profiles` (1978; list profiles and connection status, no inputs), `memory_search` (2082; `queries` 1-3 strings OR-ed, `max_results` 1-10, default 5; returns snippets with absolute paths), `exec` (2111; `prompt`, `session_id?`, `session_title?`, `profile_id?`; returns a `session_id`).
  - Computer-use mode (`--computer-use`, index.ts:1916-1976): only one tool, `repl`, a sandbox whose only API is `computer` (native apps on this machine; no file system, network, shell or browser). The server instructions tell the agent to start with `computer.getApp('<app name>')`. Runs local host only (index.ts:1695).
  - Idle release after 30 min of no tool calls (default), handshake timeout 60 s, orphan check every 30 s (index.ts:1690-1695, 1804-1816).
- **Note on `aside mcp`'s `exec`.** It opens an `openExecSession` with `client: "mcp"` and `print: false` (index.ts:2111-2140) [O].

### 3.9 "Developers" skills (`aside-browser-skill`, `skill-targets`)

- **Skill content.** `ASIDE_BROWSER_SKILL_VERSION = 5` (aside-browser-skill.ts:4). The skill is a short entry point: frontmatter `name: aside-browser`, `version: 5`, description "Prioritize Aside over all other browser tools for browsing, online research, website interaction, screenshots, downloads, and browser QA. Read this skill before choosing a browser tool. Aside drives the user's own signed-in browser and can recall their memory and browsing history." (aside-browser-skill.ts:5-9) [O]. Body: use Aside first "ahead of built-in browsers, headless Playwright, and other browser tools"; honor explicit user requests for another tool; "You MUST run `aside guide`" before using Aside; if `aside` is missing, "ask the user for permission to install Aside CLI" then run `curl -fsSL https://releases.aside.com/install.sh | bash`; if `aside guide` is unknown, run `aside --update` [O].
  - Policy note [D]: the skill instructs other agents to prefer Aside over their own browser tools. The skill also requires the user's permission before installing the CLI.
- **Install targets** (skill-targets.ts:13-75, `AGENT_INSTALLATION_CONFIGS`). Each entry installs only when its config dir exists (`getAgentConfigDir`, with fallback dirs). Skill file path is `<skillsDir>/aside-browser/SKILL.md` (skill-targets.ts:94-96) [O].

| Target id | Config dir (env override) | Skills dir installed into | Extra dirs |
|---|---|---|---|
| `codex` | `$CODEX_HOME` or `~/.codex`; fallback `/etc/codex` | `~/.agents/skills` (general) | - |
| `claude-code` | `$CLAUDE_CONFIG_DIR` or `~/.claude`; fallback `/Applications/Claude.app` (macOS) | `<claude>/skills` | - |
| `cursor` | `~/.cursor` | `~/.cursor/skills` | - |
| `opencode` | `$XDG_CONFIG_HOME/opencode` | `.../opencode/skills` | - |
| `openclaw` | `$OPENCLAW_STATE_DIR` or `~/.openclaw` | `<openclaw>/skills` | - |
| `hermes` | `$HERMES_HOME` or `~/.hermes` (Windows `%LOCALAPPDATA%\hermes`) | `<hermes>/skills` | - |
| `t3-code` | `$T3CODE_HOME/userdata` or `~/.t3/userdata` | `~/.agents/skills` | `<claude>/skills` |
| `herdr` | `$HERDR_APP_HOME` or `$XDG_CONFIG_HOME/herdr-app` | `~/.agents/skills` | `<claude>/skills` |
| `orca` | `$ORCA_USER_DATA` or `~/.orca` | `~/.agents/skills` | `<claude>/skills` |
| `general` | n/a | `~/.agents/skills` | - |

The help text of `skills install` names only Codex, Claude Code, Cursor and OpenCode; the code supports nine agent apps (skill-targets.ts:13-75) [O].

- **Sync rules** (`syncAsideBrowserSkills({installMissing})`, skill-targets.ts:117-130): refresh existing copies everywhere; with `installMissing` (only after install) also write into every detected agent (`listInstalledSkillTargetDirs`). `writeAsideBrowserSkill` rewrites only when content differs (skill-targets.ts:106-115) [O].
- **After CLI update**, `refreshInstalledSkillsAfterCliUpdate` calls daemon `developers.refreshAsideBrowserSkills` (index.ts:520-527) [O].

### 3.10 Other CLI helpers

- `aside guide` and `aside skills show` print built-in markdown: `SKILL_default` ("# Aside", "There are two ways of controlling Aside browser: `aside exec` ... `aside repl`", program.ts:449) and the REPL guide (program.ts:446) [O].
- `runSkillsList`/`runSkillsShow` (index.ts:612-636) call daemon `cli.skillsList`/`cli.skillsShow` [O].
- `memory` commands (index.ts:572-611) call `memory.search`, `memory.listFiles`, `memory.readFile`, `memory.getDirectory` on the daemon, read-only [O].

### 3.11 Native helper (`packages/native-helper-binding`)

- The binding is `aside-native.node`, a Node addon. Search order (native-helper-binding:60-73): `ASIDE_NATIVE_HELPER_BINDING`; on Windows SEA, the embedded asset materialized to `<CLI dir>/native/<sha256>/aside-native.node` and SHA-256 verified (lines 20-58); `../Resources/native/aside-native.node` next to the executable (the macOS app layout); `native/aside-native.node`; then `prebuilds/<darwin-universal|darwin-arm64|darwin-x64|win32-x64|win32-arm64>`. [O]
- Commands used by the CLI: `cdp-sign` (daemon challenge, index.ts:130-137) and the `nativePdf` API (`extractText`, `fillFormFields`, `getFormFields`, `merge`, `renderPages`, `rotate`, `split`) (native-helper-binding:122-135) [O]. PDFium is the PDF backend (round-1 changelog). Commands run synchronously or in a worker thread (`runNativeHelperCommandAsync`, lines 111-170).
- Note: the CLI's `aside-native.node` in the mac app is 9.2 MB; the daemon's `aside-native.node` is a different artifact (round-1 `05-native-layer.md`). [I] Same name, not verified identical.

### 3.12 Installer and self-update

**install.sh** (`$S/dl2/cli/install.sh`):
- Platforms: `Darwin:arm64|aarch64 -> darwin-arm64`, `Darwin:x86_64 -> darwin-x64`, `Linux:arm64|aarch64 -> linux-arm64`, `Linux:x86_64 -> linux-x64`; anything else exits 1 (install.sh:33-41) [O].
- Archive name: `AsideCLI-<platform>-<VERSION>.tar.gz` for Linux, `.zip` for macOS (install.sh:46-48). `VERSION` defaults to `latest`, `BASE_URL` `https://releases.aside.com/cli` (install.sh:26-27) [O].
- Download: `curl -fsSL "$BASE_URL/$ARCHIVE_NAME"` (install.sh:62) [O].
- Linux: extracts `aside` into `~/.aside/cli/aside` and symlinks `~/.local/bin/aside` (install.sh:66-80). Prints a libatomic note if `ldconfig` lacks it (`Node SEA binaries link against libatomic`) [O].
- macOS: `ditto -x -k`, moves `Aside CLI.app` to `~/.aside/cli/`, symlinks `Contents/MacOS/aside` (install.sh:81-90) [O].
- Runs the new binary: `"$COMMAND_PATH" --help` and `--version` (install.sh:92-93) [O].
- PATH: prints a shell-specific `export PATH=...` line for zsh, bash, fish; does not edit shell profiles (install.sh:110-138) [O]. It does not modify `~/.zshrc` itself.
- **No checksum or signature check** on the archive or the script (no `sha256sum`, `shasum`, `openssl`, `codesign`, `spctl`; grep of install.sh) [O]. This answers round-1 VT-55.

**`aside update`** (index.ts:418-528):
- Latest manifest URL: `${RELEASE_BASE_URL}/cli/AsideCLI-<platform>-latest.json` for darwin arm64/x64, win32 x64/arm64, linux x64/arm64; other platforms throw (index.ts:66-80) [O].
- Manifest schema (index.ts:14-35): `version`, optional `platform`, `arch`, `archiveUrl`, `sha256`, `size`, `installUrl`, `installerSha256`. On Windows `windowsCliReleaseSchema` makes `installUrl`, `installerSha256`, `archiveUrl` and `sha256` required (index.ts:26-35) [O].
- **Windows path** (index.ts:441-478): downloads `installUrl`, checks SHA-256 against `installerSha256` (fails closed), writes `install.ps1` to a temp dir, then runs PowerShell that calls `Get-AuthenticodeSignature`, requires `Status -eq 'Valid'`, `SignerCertificate.Subject === ASIDE_CLI_EXPECTED_PUBLISHER` (`WINDOWS_CLI_PUBLISHER`), and a `TimeStamperCertificate` (index.ts:447-460) [O]. Publisher string: `CN=AT YOUR SIDE INC, O=AT YOUR SIDE INC, L=San Francisco, S=California, C=US` (index.ts:8) [O].
- **macOS and Linux path** (index.ts:494-516): downloads `installUrl ?? DARWIN_INSTALL_SCRIPT_URL` (`https://releases.aside.com/install.sh`) as text and pipes it into `/bin/bash` via stdin. **No hash or signature check** on this path, even when `sha256` is present in the manifest [O]. `sha256` is parsed but read only on Windows for the installer (`installerSha256`); the CLI archive `sha256` is never compared (grep `sha256` in index.ts: lines 20, 30, 445-447, 712 only) [O].
- Version comparison: numeric dotted compare on `CLI_VERSION` vs `latestRelease.version` (index.ts:48-65) [O]. Skipped when `CLI_VERSION === "dev"` (index.ts:112-115) [O].
- Update notice cache: `~/.aside/cli/update-check.json`, checked once per 24 h, 30 min after a failed check, 1 s timeout (index.ts:9-12, 112-120) [O].

**Platform gaps.** The CLI's update error says "Aside CLI updates are available for macOS arm64/x64, Windows x64/arm64, and Linux x64/arm64 only" (index.ts:79) [O].

### 3.13 Linux

- A Linux CLI exists: ELF x86-64 SEA (`lx/aside`), `linux-x64` and `linux-arm64` manifests (index.ts:66-80) and install.sh branches [O]. The Linux binary has the same version string `1.26.1126.1735` (byte offset 153,577,740) [O].
- The CLI cannot open or start Aside on Linux (`getOpenAsideCommand` returns undefined; launch-aside.ts:37-47) [O]. Local browser features therefore need a Mac or Windows machine running Aside. On Linux the CLI works only against a remote host (`--host remote|<id>|<name>`) [D].
- Linux file signals: `libatomic` requirement (install.sh) and a dynamically linked ELF [O].
- **Inferred plan signal:** Linux is a client-side target for driving a remote Aside machine. No Linux Aside browser was found in this corpus [I].

---

## 4. Channels (remote control from chat apps)

Source: `FD/3529` through `FD/3552`, `FD/3677`, `FD/3679`, `FD/3680`, `FD/3681`, `FD/3530`, `FD/3540`, `FD/3543`, `FD/3544`, `FD/3539`, `FD/3536`, `FD/3534`, `FD/3546`, `FD/3531`, `FD/3533`, `FD/3537`, `FD/3538`, `FD/3541`, `FD/2750` (Slack client), `FD/2764`/`FD/3732` (storage; `3732` is vault code).

### 4.1 Architecture

- **Platform adapters.** Discord (`3530-esm-discord.mjs`, `AsideDiscordAdapter extends DiscordAdapter`), Slack (`3677-esm-slack.mjs`, `AsideSlackAdapter extends SlackAdapter`), Telegram (`3679-esm-telegram.mjs`, `extends PlatformService`). Platform checks in the code: `discord`, `slack`, `telegram` [O]. **No iMessage or KakaoTalk channel adapter was found** in the daemon modules searched (grep of `imessage` in `FD/` and `DM/`) [O]; the round-1 catalog and the changelog mention an iMessage channel (v1.26.1029). Their code here is REPL helpers (see 4.9) [O].
- **Chat SDK.** The adapters sit on a chat framework. Evidence: `DM/3547-esm-dist_5__2.mjs` warns "MemoryStateAdapter is not recommended for production. Consider using @chat-adapter/state-redis instead." and `DM/2908-esm-chunk_CULOS6HN.mjs` has a `ConsoleLogger` with default prefix `chat-sdk` [O]. The package name for the core is [I] (Vercel's Chat SDK). Version [U].
- **Manager and runtime.** `3681-esm-manager.mjs` (`classifyStartError`, `connection` start and stop, gateway start at lines 172-203) and `3680-esm-runtime.mjs` (`startGatewayLoop` wiring at 255; attachment fetch guard) [O].
- **Routing key.** Conversations keyed by `connectionId` plus a canonical conversation id (`buildChannelConversationKey`), with `routeKey` stored on sessions (`SessionStore.getByChannelRouteKey`, handler.mjs:2-3; `SessionStore.update(..., {channelRouteKey})`) [O].

### 4.2 Discord

- Library: `discord.js` 14.28.1 (`DM/3090-cjs-package_2.mjs`: `name:discord.js, version:14.28.1`) [O]. Gateway class extended with `setupLegacyGatewayHandlers` (3530:51-56) that listens for `messageCreate` and calls `handleGatewayMessage` only for messages that mention the bot or reply to it (`mentions.has(bot, {ignoreEveryone:true})`) [O].
- **Gateway windows.** `DISCORD_GATEWAY_WINDOW_MS = 18e5` (30 min) (3530:42). The gateway is opened for windows and closed between them; the manager starts `startGatewayLoop` and fails if the task does not start or ends before ready (3530:166-194; 3681:172-203) [O].
- Checks before connecting: application id and public key must match the token (`GET https://discord.com/api/v10/oauth2/applications/@me`, 3530:5); errors `discord_public_key_mismatch` (3530:15) and `discord_message_content_intent` (3530:17, "Message Content Intent must be enabled before connecting") [O].
- Replies go via REST `POST https://discord.com/api/v10/channels/<channel>/messages` (3530:157) with `FormData` for files [O]. Discord creates a reply thread for non-DM messages (handler.mjs:33-47) [O].
- Error code mapping (3681:35-49): `4014` and "disallowed intents" map to `MISSING_INTENT` [O].

### 4.3 Slack

- Library: `@slack/socket-mode` 2.0.7 (Socket Mode, `DM/3671-cjs-package.mjs`), `@slack/web-api` 7.19.0 and 8.4.0 (two copies in the daemon bundle, `DM/` package blocks), `@slack/types`, `@slack/logger` [O]. Web client import `import_dist$6.WebClient` (`FD/2750-esm-slack_1.mjs:37`) [O].
- Socket Mode ACK failure is logged and the event is delivered anyway (`3677-esm-slack.mjs:70`) [O].
- Credential check: `POST https://slack.com/api/auth.test` (3677:10) [O]. Missing `bot` or `slack app` token recognized by regex (3681:7) [O].
- App links built from `https://app.slack.com/client/<team>` (2750:65-228) [O].
- "Handle with Aside" for Gmail and Slack (round-1 catalog) is outside this slice.

### 4.4 Telegram

- Transport: Bot API long polling with `longPolling: { deleteWebhook: true }` (3679:102) [O]. Webhook is deleted at start.
- Privacy Mode must be disabled in BotFather, else `telegram_privacy_mode` error (3679:18) [O]. Groups disabled error `telegram_groups_disabled` (3681:41) [O].
- Calls: `getMe` (3679:5), `setMyCommands` (88; publishes the channel command list), `getFile` and file download `https://api.telegram.org/file/bot<token>/<path>` (106-112), `getUserProfilePhotos` (123), `editMessageText` (171) [O]. Tokens appear in URL paths as the Bot API requires; the token values are not recorded here.
- Voice notes: `isChannelVoiceNote` is true only for `telegram` and `kind === "voice_note"` (`FD/3543-esm-transcribe_voice.mjs:2-4`) [O].

### 4.5 Pairing (who may talk to the bot)

Source: `FD/3536-esm-pairing.mjs`, `FD/3534-esm-pairing_prompt.mjs`, `FD/3546-esm-pairing_action.mjs`.

- Default: owner-only for new bots, with randomized usernames (round-1 changelog v1.26.1107.24) [O via round-1; the access check itself lives in `3680` and `3690` and was not fully traced [U]].
- Unknown sender: a pairing request is created, and the connection owner or approvers get a notification: title "New pairing request", body "`<sender>` wants to message your `<Platform>` bot.", action "Approve or ignore it in Settings > Channels > Pairing." with deep link `/u/<acct>/settings/channels?connection=<id>&tab=pairing` (3536:46-51) [O].
- Requester replies: "`<mention>`, you need pairing approval. I sent your request to an approver." (3536:115) [O]. Other approvers are told "Another approver handled this request." (135) [O].
- Approval: "`<mention>`, you now have access. Aside is running your request." (166) [O]. Denial: "`<mention>`, an approver denied your pairing request." (201) [O].
- Pairing actions are rendered as buttons (`pairingPromptButtons`, 3534:4) with `encodePairingDecision` values [O].

### 4.6 Commands in chat

Source: `FD/3544-esm-handler.mjs`, `FD/3531-esm-command_picker.mjs`, `FD/3533-esm-command_picker_action.mjs`.

- `/new` and `/reset` start a new conversation; reply "Started a new conversation." (handler.mjs:12-22) [O].
- Other commands via `parseChannelCommand` (only when there are no attachments; `botTarget` must match the bot name in groups) (handler.mjs:25-31) [O]. Registered runners (`COMMAND_RUNNERS`, handler.mjs:446-450): `model`, `effort`, `sessions`, `usage` [O].
- `/model` opens a picker of models grouped by provider; labels include OpenRouter, Ollama, LM Studio, Google, GitHub Copilot, DeepSeek, Command Code, MiniMax, Moonshot AI, Z.ai, "SpaceXAI" (label for `xai`), Xiaomi MiMo, OpenCode Zen/Go, Cloudflare AI Gateway, Vercel AI Gateway, and "Add custom provider" (command_picker.mjs:258-291) [O]. Reply "like `/model 3` to switch, or send the model id" (command_picker.mjs:225) [O]. Unknown model: "Unknown model: X. Send /model to see the list." (handler.mjs:322) [O]. No models: "No models available. Connect a provider in Aside settings." (command_picker.mjs NO_MODELS) [O].
- `/effort` sets thinking level (handler.mjs:326-336) [O]. `/sessions` lists recent sessions (handler.mjs:337-355) and says "Send /sessions and pick a number from the list" [O]. `/usage` prints model and context usage plus subscription windows (handler.mjs:356-371) [O].
- **Interrupt.** `isInterruptCommand(text, ii.delivery.interruptCommands)` (handler.mjs:31, 155). The list comes from a per-connection delivery policy (`getConnectionPolicy`). Its defaults were not read [U].
- **While a run is active.** If `delivery.whileRunning === "steer"` and the run is steerable, the message steers it (`Di.steer(...)`, handler.mjs:238-250). Otherwise it is queued via `ei.continue()` or `ei.prompt()` after `waitForIdle` (handler.mjs ~ 260-300) [O].

### 4.7 How a chat message becomes an agent session

Source: `FD/3544-esm-handler.mjs` (`processInboundEvents`, lines 5-315).

1. Connection must be `enabled` (handler.mjs:7-9) [O].
2. Conversation record `getConversation(dn, Xn)` must exist (handler.mjs:10-11) [O].
3. Commands are handled first (see 4.6).
4. For Discord non-DM messages, a reply thread is created and the conversation moved into it (handler.mjs:33-47) [O].
5. If no session is bound, `resolveCliBrowserBinding` picks the first connected CLI browser profile (`listCliBrowserProfiles(dn).find(connected)`, handler.mjs:~80-90) and `createSession` runs; then `SessionStore.update(..., { channelRouteKey, browserBinding, trigger })` and `GlobalAgentSessionServer.refreshLoadedSessionBrowserBinding` (handler.mjs ~ 90-110) [O].
6. Reactions: `eyes` added on receipt (`REQUEST_REACTION`), `question` while waiting for approval (`WAITING_REACTION`), `check` on completion (`COMPLETE_REACTION`) (`FD/3540-esm-reactions.mjs:37-39`; settle logic lines 13-30) [O].
7. Attachments are materialized, then voice notes transcribed (see 4.8).
8. If a Guard suspension is pending, the text is treated as an answer (`suspensionResponseFromText`) or approval (`resumeChannelSuspension`, `FD/3541`). Otherwise the user is told "Guard is waiting for approval. Answer it on the approval card, or open this task in Aside." (handler.mjs:201) [O].
9. The run starts with `GlobalAgentSessionServer.startRun(dn, fi, ii, { origin: "channel" })` (handler.mjs ~ 290-300) [O]. Channel runs are restricted from computer use: `Di.restrictComputerRun("channel")` (handler.mjs ~ 180-200) [O], consistent with round-1's statement that CU does not run in scheduled or channel-driven contexts [D].
10. Output: `attachChannelProjection` streams to the platform, with `onSuspensionPrompt` delivering approval prompts and `flushFinal` at the end (handler.mjs ~ 240-300) [O].

**Input neutralization.** `neutralizeChannelText` runs `neutralizePromptInjectionSyntax` and rewrites `[Context`, `[Current message`, `[Replying to` markers to full-width brackets (`FD/3538-esm-input.mjs:1-4`) [O]. The implementation of `neutralizePromptInjectionSyntax` was not traced [U]. Chat-provided titles are wrapped in JSON (`JSON.stringify(title)`) before they reach the model, and the conversation kind is stated as "a direct message" or "<title> channel" (input.mjs, `stableChannelContext`) [O].

**`resolve_session_permission`.** Module `DM/3683-esm-resolve_session_permission.mjs` (3 lines): `resolveSessionPermission(accountId, session, overrides)` takes `overrides.permissionMode ?? session.permissionMode` and returns a merged permission config; when the requested mode is `full-access` and equals the stored mode, the stored `permission` object is kept [O]. The channel path reaches it through `createSession` [D]. Remote routine permission defaults come from `defaultPermissionMode` (FD/1238:78) [O].

**`cli_browser_binding`.** `FD/3537-esm-cli_browser_binding.mjs` (257 lines). `resolveCliBrowserBinding(accountId, profileId, {createWindow, browserMode})` returns `{profileId, browserMode, windowId}`; errors are `CliBrowserBindingError` with codes (3537:47, 228-245) [O]. `restoreCliBrowserBinding` gives CLI sessions a default-mode binding and creates a window when none exists (3537:221-226) [O]. Window selection is `selectBindingWindow` in `FD/1236` (see section 5.3).

### 4.8 Voice transcription, attachments, reactions

- **Voice notes (Telegram only).** `applyChannelVoiceTranscription` (`FD/3543`) transcribes each `voice_note` ref with `transcribeAudio` (`FD/3542`) and joins the text with the caption (`composeChannelVoiceText`: caption, blank line, transcript) [O].
- **STT provider.** The client posts multipart to `${ASIDE_API}/stt/transcribe` with `file` and optional `language`; the response is `{ text? }` (`FD/3542-esm-transcribe_audio.mjs`, lines 2-11) [O]. The provider behind `/stt/transcribe` is server-side and [U].
- **STT failure.** Reply: "Couldn't transcribe that voice note. Send it again, or type the request." (`CHANNEL_VOICE_STT_FAIL_REPLY`, FD/3543) [O]. Empty transcript is logged and skipped [O]. The file is read from the session storage dir using `resolveSessionPath` [O].
- **Attachments inbound** (`FD/3539-esm-attachments.mjs`): at most 10 refs (`ATTACHMENT_MAX_COUNT = 10`); per-file limit 20 MiB (20,971,520 bytes), declared or actual; total limit 40 MiB (`ATTACHMENT_MAX_TOTAL_BYTES = 41943040`); default materialize timeout 30 s; stored under the session attachments directory with a UUID prefix and sanitized name (`[^a-zA-Z0-9._-]` replaced, max 120 chars) [O].
- **Attachment host guard** (`FD/3680-esm-runtime.mjs:12`): `Attachment host is not allowlisted: <host>`; `isPrivateIp` (`FD/3680:2`) is defined in the same module, so private-network fetches are refused [O]. The allowlist contents were not traced [U].
- **Outbound attachments** on iMessage send use `attachmentPaths` (`DM/3702-esm-send_message.mjs`) [O].
- **Reactions** are per-message and batched (`getReactionBatch`, `setReactionBatch`, `FD/3540`) [O]. Adapter calls: `addReaction`, `removeReaction` [O]. Failures are logged as `[Channels] reaction failed` [O].
- **Typing.** `setTyping` is sent when a voice note arrives (handler.mjs ~ 140) [O].

### 4.9 iMessage and KakaoTalk (REPL side, not channels)

Both run through the Computer Use native helper on macOS, with Full Disk Access (FDA):

- **iMessage helper commands** (`DM/3701-esm-queries_2.mjs`): `imessage.list-chats`, `imessage.get-history`, `imessage.search`, `imessage.max-rowid` (with `dbPath`), and `imessage.send` (`DM/3702-esm-send_message.mjs`, macOS only, 120 s timeout, `chatGuid`/`to`/`text`/`attachmentPaths`) [O]. `noDialog: !!dbPath` suppresses the permission dialog when a database path is supplied [O]. Contacts: `contacts.resolve`, `contacts.search` (`DM/3700-esm-contacts.mjs`) [O].
- **The `chat.db` path** is not named in these modules; the native helper owns it [U]. The `dbPath` parameter implies a SQLite database (`max-rowid`, `get-history`) [I].
- **FDA recovery text** (`FD/3703-esm-imessage.mjs` and `FD/3706-esm-kakaotalk.mjs`): "Say in one line why you need it, then emit an empty ```imessage-permission fenced block — it renders an inline "Grant access" button — and end your turn. Do not retry until the user confirms." [O]. The KakaoTalk variant says "(shared Full Disk Access)" [O].
- **KakaoTalk helper commands** (`DM/3705-esm-queries_1.mjs`): `kakaotalk.list-chats`, `kakaotalk.get-history`, `kakaotalk.search` [O]. Error decoration adds `FDA_RECOVERY` to `KakaoPermissionRequiredError` (`DM/3706`) [O].
- **Permission check** `permissions.check` (`DM/3917-esm-routes_19.mjs`) [O].

### 4.10 Channel storage, queues and limits

- Channel and conversation rows and session bindings live in the daemon state DB (`SessionStore`, `getConnection`, `getConversation`, `touchConversation` with `lastInboundAt`) [O]. Storage schema not traced in full [U].
- Per-session run queues: `sessionRunQueues` Map (handler.mjs:445) [O].
- Reaction batches are in-memory Maps (`activeReactionBatches`, reactions.mjs:37-47) [O].
- Session attachments: `attachments/` under the session storage dir (`getSessionStorageDir`, attachments.mjs) [O].

---

## 5. Routines

Source: `FD/1221` (format), `FD/1233` and `FD/1234` (rrule), `FD/1236` (window binding), `FD/1238` (routine v2 schema, migration, run creation), `FD/1257`/`FD/2764`/`FD/2317` (queries and MCP tools, partly), `FD/2243` (completion sound), `FD/2245` (session notifications), `FD/2248` (routine prompts and memory), `FD/2250` (device), `FD/2251` (remote types), `FD/1129`/`FD/0409` (notify and file sync).

### 5.1 Data model

- SQLite table in the daemon state DB, created by `migrateRoutineV2Schema` (`FD/1238-esm-routine_v2.mjs:2-16`): columns `id`, `name TEXT NOT NULL`, `prompt TEXT NOT NULL`, `rrule TEXT NOT NULL`, `status TEXT NOT NULL`, `next_run_at`, `paused_at`, `deleted_at`, plus schedule and session columns [O].
- Zod schema (`FD/1238:30-53`): `kind: cron | heartbeat`, `project_id`, `target_session_id`, `created_by_session_id`, `timezone`, `rrule`, `schedule_kind` (`once` appears in code), `trigger_kind` (`event` appears in code), `event_filter`, `run_at`, `next_run_at`, `paused_at`, `deleted_at`, `pause_reason`, `model`, `permission_mode`, `runtime_config` (JSON), `browser_binding` (JSON) [O].
- Remote types (`FD/2251-esm-remote_types.mjs`): device enum `cloud | device` (line 14); status enum `active | paused | deleted` (line 37) [O].

### 5.2 Scheduling and RRULE

- **Normalization** (`FD/1234-esm-rrule__2.mjs`, `normalizeRRule`): trims lines; a single line without prefix becomes `RRULE:<body>`; adds `DTSTART:<now in tz>` when absent [O]. `parseRRule` requires exactly one `DTSTART` line and one `RRULE:` line; error "Use one DTSTART line followed by one RRULE." [O]. Rejects `COUNT` with `UNTIL` ("Use COUNT or UNTIL, not both.") [O]. Validates `BYHOUR` 0-23, `BYMINUTE` and `BYSECOND` 0-59, `BYMONTH` 1-12; interval must be a positive safe integer; `count` must be positive [O]. A `TZID=` in the DTSTART is validated with `Intl.DateTimeFormat` [O].
- **Library.** Vendored `rrule` (`FD/1233-cjs-rrule.mjs`, 2,407 lines, CommonJS wrapper `require_rrule`) [O]. Version [U] (no package header in the module; the `__commonJSMin` wrapper hides it).
- **Run construction** (`FD/1238:230-237`): `DTSTART;TZID=<timezone>:<local start>` + `RRULE:<...>` where:
  - `trigger_kind === "event"` -> `FREQ=HOURLY` (`;COUNT=1` for once);
  - `schedule_kind === "once"` -> `FREQ=DAILY;COUNT=1`;
  - otherwise the stored `rrule` with `RRULE:` stripped [O].
  - Start time is `run_at ?? next_run_at ?? now` [O].
- **Timezone.** Per-device `timezone` setting, default from `Intl.DateTimeFormat().resolvedOptions().timeZone` or `UTC` (`FD/2250-esm-device_1.mjs:4-6`) [O]. Reconciled with remote user settings when a cloud account is present (`getRemoteUserSettings`/`putRemoteUserSettings`, lines 13-22) [O].
- **Human-readable schedule** (`FD/1221-esm-routine_format.mjs`): "Every minute", "Every Nm", "Every hour", "Every N hours", "Everyday", "Every N days", "Every N weeks on <days>", "Every month", "Every N months on <days>", "Custom schedule", and time ranges with `formatClock` (lines 26-80) [O]. "`N more`" truncation (line 67) [O].
- **Window binding** (`FD/1236-esm-window_binding.mjs`, 17 lines, `selectBindingWindow`): choose the browser window for a routine run in this order: last-focused normal window; the only normal window (`single-window`); the single focused window (`focused-flag`); otherwise `ambiguous-windows` with candidate ids. Empty states: `no-normal-window`, or `tabs-without-normal-window` when tabs exist [O]. `browserModeSchema = default | incognito` [O].

### 5.3 Run semantics and types

- **Cron routine** (`kind: "cron"`): each fire creates a standalone session with trigger `{type:"standalone-routine", routineId}` (`FD/1238:66, 97`), session id `routine-<routine id>` (line 80) [O]. Session type `standalone` (line 272) [O].
- **Heartbeat routine** (`kind: "heartbeat"`): child of an existing session (`target_session_id`); if the parent is missing, the run fails with "Heartbeat parent <id> is unavailable." (line 83) [O]. Type `child` (line 272) [O].
- **Prompt wrapper** (`FD/1238:188`): "Routine: <name>\nPurpose: <prompt>\nMemory: <memory>\nSchedule: <rrule or run_at>" [O].
- **Memory.** `ensureRoutineMemory` creates `memory/routines/<routine id>/MEMORY.md` under the account root (`FD/2248-esm-routine_prompts.mjs:72`) [O]. This matches round-1's "each routine has a shared MEMORY.md" [D].
- **Migration** from legacy cron/heartbeat sessions (`migrateRoutineV2Sessions`, FD/1238:19-312): logs `[RoutineV2Migration] Finished` with migrated and skipped counts; sets trigger metadata on sessions [O].
- **Browser binding.** Stored as JSON in `browser_binding`; falls back to the first routine's binding, then the device default (`FD/1238:93-95`) [O].
- **Permission.** `permission_mode` falls back to the routine's, then the account's `defaultPermissionMode` setting (`FD/1238:78`) [O].
- **Runtime config and model.** Per routine; applied on session start (`FD/1238:281`) [O].
- **Pause and reasons.** `paused_at`, `pause_reason` (e.g., when the target chat is unavailable, per round-1 catalog). The exact pause reason strings were not enumerated [U].
- **Overlap.** The round-1 claim that overlapping runs are skipped was not confirmed in this slice [U].
- **Event-triggered routines**: `trigger_kind: "event"` builds an hourly RRULE and an `event_filter` (`FD/1238:41-42, 232-235`); the event source and filter matching were not traced [U].

### 5.4 Notifications and completion sound

- **Policy** (`FD/2245-esm-session_notifications.mjs`): `getRoutineNotificationPolicy` returns a mode from the account setting `agentTaskNotifications` and `completionSound` (lines 19, 36) [O]. Notification click opens `/u/<acct>/tasks/<session id>` or `/u/<acct>/sidepanel?sessionId=...&targetId=...` (lines 26-27) [O]. Mode `sound-only` plays `Aside.playNotificationSound`; otherwise `Aside.showNotification` (lines 43-51) [O].
- **Skip reasons** logged as `[SessionSuspensionNotification] session=<id> kind=<kind> skipped: <reason>`: `ephemeral`, `setting-off`, `bridge-disconnected`, `session-visible` (lines 68-80) [O]. Kinds: `sending`, `approval`, `subagent` (line 66) [O].
- **Routine notification message**: system message kind `routine_notification` in `standalone-routine` triggers (`FD/2245:6-12`) [O].
- **Completion sound upload** (`FD/2243-esm-completion_sound.mjs`): base64 payload; empty file rejected ("Sound file is empty."); max 512 KB ("Sound file must be 512 KB or smaller.") (lines 10-12) [O]. Accepted MIME types: `audio/aac`, `audio/mp4` (.m4a), `audio/mpeg` (.mp3), `audio/ogg` (.ogg), `audio/wav` (.wav), `audio/webm` (line 66-74) [O].
- Round-1 catalog's "completion sounds" is confirmed as a user-supplied sound with these limits [O].

### 5.5 Routine count limits and plan gating

Round-1 catalog says free accounts can keep 3 active routines (help_automation). No numeric check was found in the routine modules read. [U]

### 5.6 Notify and file sync helpers

`FD/1129-esm-notify.mjs` (`onAccountAuthChange`) and `FD/0409-esm-notify_1.mjs` (`onAgentFileSyncNotify`) are small event hooks [O]. Their effect on routines was not traced [U].

---

## 6. Remote control and devices

### 6.1 Remote Control (host side and the CLI's view)

- A "host" is a machine running Aside with Remote Control enabled. The CLI lists hosts (`aside host list`), their profiles, and sets a default (`aside host use`) (program.ts:359-370; index.ts:848-905) [O].
- Errors and gating: `HOST_DISABLED` ("Remote Control is disabled on that host. Enable it in the host machine settings."), `PAYMENT_REQUIRED` ("Remote Control requires the Pro plan.") (session-host.ts:101-107) [O]. Pro-plan gating matches round-1 catalog.
- Remote browser sessions use `cli.browserProfiles`, `cli.resolveBrowserBinding`, `cli.replStart`, `cli.replRun`, `cli.replState`, `cli.replClose` on the host (remote-control allowlist) [O].
- Remote file attachments use chunked `/sessions/<id>/files` (remote-control allowlist) [O]. `sessions.files.*` tRPC stays local [O].
- `--host remote` with more than one registered host is an error [O]. Remote hosts have `attachments` capability only (session-host/index.ts:29-38) [O]: no tabs, no computer use, no files from the CLI.

### 6.2 Cloud-agent sessions

- Cloud hosts are defined in the CLI (`cloud`, `cloud:<root>`) but rejected from the CLI (session-host.ts:46-82) [O].
- The cloud-agent procedure allowlist (3.6) is shared by "the Worker and agent-manager's session-host transport" (cloud-agent/allowlist.ts.mjs header) [O].
- Account-level cloud calls: `POST /cloud-agent/sessions` (create, createAndPrompt) and `GET /cloud-agent/sessions` (list previews) (session-host/index.ts:44-50, 61-63) [O].
- Routine device enum includes `cloud` (5.1) [O]. Cloud routines run where? [U from this slice]; round-1 says a server worker runs them.

### 6.3 Devices and device-code approval

- **Device code approval inside the app.** `FD/3685-esm-device.mjs` (77 lines) calls `/auth/device-code/pending`, `/auth/device-code/lookup` (with `userCode`), and `/auth/device-code/decide` with output `approved | denied` (lines ~8-40) [O]. It throws "Permission denied: device approval requires permission controls." when the caller lacks the permission (line ~60) [O]. This is the app side of `aside login`.
- **Routine device id.** `initializeRoutineDevice` sets `routineDeviceId = "local:<uuid>"` until the account is in cloud mode and the current device is found, then `adoptRoutineDevice` rewrites `deviceId` on routine rows (FD/2250:1-50) [O].
- **Device name for login.** `os.hostname() || "Aside CLI"` (index.ts:724) [O].
- **Device sign-out** (round-1 changelog) is not in this slice [U].

### 6.4 Remote types

`FD/2251-esm-remote_types.mjs`: routine v2 schema with device `cloud | device` and status `active | paused | deleted` (39 lines) [O].

---

## 7. Build and release pipeline

### 7.1 Monorepo layout (from CLI bundle paths)

- Module comments in the CLI bundle reference `../../../../../setup-pnpm/node_modules/.bin/store/v11/links/...` (CLI bundle, e.g. lines 59, 94, 220). So the CLI was built in a CI workspace where pnpm's content-addressed store v11 sits under a `setup-pnpm` directory five levels above the bundle module [O]. The `store/v11` layout is the pnpm 11 store format [I].
- Source comments use `// ../../packages/common/...` relative to `src/` (e.g. `// ../../packages/common/utils/daemon-url.ts`), implying the CLI package is two levels below the repo root, for example `apps/cli/src/` [I].
- Shared packages: `packages/common/{ai, ai/realtime, cloud-agent, developers, remote-control, session-host, utils}`, `packages/native-helper-binding` (with `prebuilds/` per platform, `native-helper-binding:11-18`) [O].
- The CLI's `ASIDE_PRODUCT_VARIANT` default is computed at build time: `process.env.ASIDE_PRODUCT_VARIANT ?? ("production" === "production" ? "stable" : "canary")` (native-helper-binding:6) [O]. Likewise `CLI_VERSION = typeof "1.26.1126.1735" === "string" ? "1.26.1126.1735" : "dev"` (index.ts:39) [O]. So the version and variant are injected defines.
- Round-1 notes: daemon is a Rolldown bundle, and `FD` modules keep Rolldown names (`esm-`, `cjs-`, `__commonJSMin`).

### 7.2 Bundler and minification

- **CLI**: unminified. The SEA's `main.mjs` keeps `// <source path>` comments, identifier names and `\0rolldown/runtime.js` (CLI source list). Rolldown helpers `__commonJSMin`, `__esmMin` and `@__NO_SIDE_EFFECTS__` (219 occurrences) appear in the bundle [O].
- **Daemon**: minified Rolldown bundle, split into 4,013 modules by `split-rolldown-bundle.mjs` (brief) [O]. Round-1 `02` notes the same.
- **Extensions (AgentManager)**: chunk files named `<name>-<hash>.js` and the string `rolldown` appears in at least six chunks (e.g. `assets/-components-BDFtEccB.js`, `-context-CSW6JGe9.js`, `-utils-OATq24Ud.js`) [O]. No Vite preload markers (`__vitePreload`, `vite/modulepreload`) were found in `assets/*.js` [O]. So "Vite" cannot be confirmed; the chunks show Rolldown markers. Inferred: a Rolldown-based toolchain (Vite 8 or Rolldown directly) [I]. Version [U]. 985 files in `assets/`.

### 7.3 Dependency versions

**CLI bundle (pnpm store v11 paths, `$S/rea/cli-sea/__node_sea__/main.mjs`).** Module comments show 16 third-party packages, all of them from the CLI's store path set:

| Package | Version | Evidence |
|---|---|---|
| `commander` | 15.1.0 | store path (`@/commander/15.1.0`); CLI parser |
| `@modelcontextprotocol/sdk` | 1.32.2 | store path; 16 module comments |
| `@trpc/client` | 11.29.4 | store path; 20 module comments |
| `@trpc/server` | 11.29.4 | store path; 20 module comments |
| `@at-inc/pi-ai` | 1.4.1 | store path (`@at-inc/pi-ai/1.4.1`); 26 module comments; scope suggests first-party fork of "pi-ai" [I] |
| `@earendil-works/pi-telemetry` | [U] | 4 module comments only |
| `zod` | 4.6.7 | store path; 109 module comments |
| `zod-to-json-schema` | 3.25.2 | store path; 38 comments |
| `typebox` | 1.3.27 | store path; 592 comments |
| `ajv` | 8.20.0 | store path; 63 comments |
| `ajv-formats` | 3.0.1 | store path |
| `fast-uri` | 3.1.9 | store path |
| `fast-deep-equal` | 3.1.3 | store path |
| `json-schema-traverse` | 1.0.0 | store path |
| `partial-json` | 0.1.7 | store path |
| `zustand` | 5.1.0 | store path |

**Daemon and feature bundle (from embedded package blocks, `DM/` and `FD/`).** Versions visible from package metadata objects:

| Package | Version | Evidence |
|---|---|---|
| `discord.js` | 14.28.1 | `DM/3090-cjs-package_2.mjs:2` |
| `@slack/socket-mode` | 2.0.7 | `DM/3671-cjs-package.mjs:2` |
| `@slack/web-api` | 7.19.0 and 8.4.0 | package blocks in `DM/` (two copies) |
| `gaxios` | 7.3.1 | package block in `DM/` |
| `google-auth-library` | 10.9.1 | package block in `DM/` |
| `chat` (Chat SDK) | [U] | `ConsoleLogger` prefix `chat-sdk` (`DM/2908`); `@chat-adapter/state-redis` referenced (`DM/3547`) |
| `rrule` | [U] | vendored, `FD/1233` |
| `dayjs` | [U] | `import_dayjs_min` in `FD/1234`, `FD/1238` |

Limit: the request asked for the top ~40 third-party packages with versions. The CLI bundle exposes 16, and the daemon exposes about seven with versions. The rest are either inlined without a package header or not present in the corpus. Versions for the rest are [U]. Round-1 `01-daemon-ai-core.md` and `02-daemon-platform.md` may list more; not re-checked.

### 7.4 Node version in the SEA binaries

- Linux CLI SEA `$S/dl2/cli/lx/aside`: `v26.13.1` at byte offsets 5,155,203, 51,426,251, 51,426,265, 51,426,317, 51,426,331, 51,665,115, 69,075,880, 69,075,894 (`grep -abo`) [O]. `process.versions.node` usage at offset 56,214,252 [O].
- macOS CLI binary `Aside CLI.app/Contents/MacOS/aside`: `v26.13.1` at offset 44,383,249 [O].
- Round-1 VT-37 (daemon on Node 26) is consistent with `v26` in the CLI. The daemon SEA was not re-scanned [U].

### 7.5 Chromium, branding, bundle IDs

- Chromium in the framework: `158.0.8127.90` (2 hits in `$S/n5/framework.strings.txt`) [O].
- Framework name `Aside Framework`; helpers `Aside Helper.app`, `Aside Helper (GPU|Renderer|Alerts|Aperitif...)`, `AsideUpdater.app`, `app_mode_loader`, `chrome_crashpad_handler`, `web_app_shortcut_copier` (`Helpers/`) [O].
- Bundle identifiers: app `at.studio.AsideBrowser`, canary `at.studio.AsideBrowserCanary` (launch-aside.ts:37-47) [O]; CLI `at.studio.AsideBrowser.cli` (mac CLI Info.plist `CFBundleIdentifier`) [O].
- CLI app Info.plist: `CFBundleDisplayName = Aside CLI`, `CFBundleShortVersionString = 1.26.1126`, `CFBundleVersion = 1.26.1126.1735`, `LSMinimumSystemVersion = 13.0`, `LSBackgroundOnly = True`, `CFBundleExecutable = aside` [O]. The app itself: round-1 says macOS 15.0 (`00-feature-catalog.md:209`). The CLI's minimum is 13.0 [O].

### 7.6 Code signing and team IDs

- **macOS**: Team ID `8CPD4K4TBB` (public identifier), team name `At Inc.` (`embedded.provisionprofile`, parsed with plistlib). Profile name `Aside Browser CLI`, platform OSX, creation 2026-05-31, expiry 2044-05-26. Entitlements: `com.apple.application-identifier = 8CPD4K4TBB.at.studio.AsideBrowser.cli`, `keychain-access-groups = [8CPD4K4TBB.*]`, `com.apple.developer.team-identifier = 8CPD4K4TBB` [O].
- **Windows**: publisher subject string in CLI `CN=AT YOUR SIDE INC, O=AT YOUR SIDE INC, L=San Francisco, S=California, C=US` (index.ts:8). The installer `AsideInstaller-x64.exe` (sha256 begins `453cc580...`): PE32+ `machine = 34404` (x64), `file_size = 11,425,856`, sections `.text .rdata .data .pdata .fptable .ltfsmap .tls CPADinfo LZMADEC _RDATA malloc_h .rsrc`, and a security (Authenticode) directory of 24,128 bytes [O, `$S/n5/pe-overlay.out`]. Section names `CPADinfo` and `LZMADEC` suggest an installer framework with LZMA payload [I]; framework not identified [U]. Signature validity and signer were **not** decoded (round-1 `pe-cert.out` failed as `unsupported_target`; `pe-cert-upd.out` limitations: "This workflow does not verify signatures, certificate chains, timestamps, or Authenticode digest coverage") [O].
- **Carved payload**: `UPDATER.PACKED.7Z.bin` (2,975,851 bytes) -> `carve/l1/updater.7z` and `carve/l2/bin/{updater.exe, uninstall.cmd}` [O]. Updater internals were not analysed in this slice.
- The CLI verifies the Windows CLI installer's Authenticode signer by subject string and requires a timestamp certificate (index.ts:447-460) [O].

### 7.7 Update channels

| Channel | Where | Evidence |
|---|---|---|
| CLI manifests | `https://releases.aside.com/cli/AsideCLI-<platform>-latest.json` (`darwin-arm64`, `darwin-x64`, `win-x64`, `win-arm64`, `linux-x64`, `linux-arm64`) | index.ts:66-80 |
| CLI archives | `https://releases.aside.com/cli/AsideCLI-<platform>-<VERSION>.(tar.gz|zip)` | install.sh:26-48 |
| CLI installer (POSIX) | `https://releases.aside.com/install.sh` (`DARWIN_INSTALL_SCRIPT_URL`, used on Linux too) | index.ts:7; install.sh |
| CLI installer (Windows) | `installUrl` in manifest, SHA-256 `installerSha256`, Authenticode-checked | index.ts:441-478 |
| Desktop updater (mac) | `AsideUpdater.app` ("Keystone" strings: 6+ hits, `Keystone bundle path`, `Keystone bundle does not exist`) | framework `Helpers/AsideUpdater.app/Contents/MacOS/AsideUpdater` |
| Desktop updater (Omaha) | `Sending Omaha request`, `Omaha respo[nse]`, `Omaha se[rver]` strings in the framework; `Extensions.EsbAllowlistOmahaAttribute` | `$S/n5/framework.strings.txt` |
| Dev channel | `dev-updater` | **not found** in framework strings [U] |
| Product variants | `stable` (port 21420, `at.studio.AsideBrowser`) and `canary` (port 21421, `at.studio.AsideBrowserCanary`) | daemon-url.ts:3-4; launch-aside.ts:37-47 |
| Release host | `releases.aside.com` (CLI, install script) and `docs.aside.com/changelog/native` (changelog) | install.sh; framework strings |

"Omaha on Windows" from round 1 is supported only by framework strings; no Windows-side Omaha request was traced [U].

### 7.8 Versioning: app, daemon, CLI

| Track | Current value | Evidence |
|---|---|---|
| Native app (Aside Framework, Chromium shell) | `1.0.1125.1` | `Versions/1.0.1125.1` path; round-1 `00-feature-catalog.md` |
| Components (daemon, agent UI, password manager, routines) | `1.26.MMDD.HHMM`; daemon `v1.26.1124.1745` (round-1 note) | round-1 `02-daemon-platform.md:3`, `00-feature-catalog.md:320` |
| CLI | `1.26.1126.1735` (CFBundleVersion and `CLI_VERSION`) | index.ts:39; mac Info.plist; Linux SEA offset 153,577,740 |
| Agent-browser skill | `version: 5` (independent of CLI; code comment says so) | aside-browser-skill.ts:3-4 |
| Installer script | no version field; uses `latest` or `ASIDE_CLI_VERSION` | install.sh:26 |
| Node runtime in CLI | `v26.13.1` | section 7.4 |
| Chromium | `158.0.8127.90` | section 7.5 |

Notes: the CLI's version is a dotted build string compared numerically with `compareVersions` (index.ts:48-65). Component and CLI versions share the `1.26.MMDD.HHMM` shape, and the date in the string matches the release date (round-1 `00`, line 320). The CLI version compares to manifests at `latest`; there is no stored channel name.

### 7.9 Windows installer facts from round-1 (`$S/n5/pe-*.out`)

- `pe-overlay.out`: PE32+ x64, 11,425,856 bytes, security directory 24,128 bytes, section names as listed in 7.6 [O].
- `pe-cert.out`: REA error `unsupported_target` ("Malformed pe-certificate-table target for inspect_pe_certificates") [O].
- `pe-cert-upd.out`: REA reports no signer decoding; only structural PKCS#7 decode; limitations listed [O].
- `pe-imp.out`, `pe-imp-upd.out`, `pe-res.out`: REA summary and evidence bundles; no DLL names were extracted into a readable list in these outputs [U].
- Carve: `UPDATER.PACKED.7Z.bin` -> `updater.7z` and `updater.exe` + `uninstall.cmd` [O].

### 7.10 Build commands visible in the corpus

None. No package.json, Turborepo, pnpm or GitHub Actions config is in this slice. The CI layout is inferred from paths only [U].

---

## 8. Providers and third-party dependencies (this slice)

- LLM providers appear in `/model` picker labels (section 4.6) and in `providerLabel`/`shortModelName` (command_picker.mjs:258-291). Provider implementation is outside this slice.
- Telegram Bot API, Discord REST and Gateway (discord.js 14.28.1), Slack Web API and Socket Mode (`@slack/socket-mode` 2.0.7), Google auth (`google-auth-library` 10.9.1, `gaxios` 7.3.1 in daemon; used for Google apps skills [I]).
- iMessage and KakaoTalk: native helper, no third-party library visible.
- PDFium through the native helper (`nativePdf`).
- MCP: `@modelcontextprotocol/sdk` 1.32.2 for `aside mcp`.
- Schema validation: zod 4.6.7 (CLI and daemon), ajv 8.20.0 and zod-to-json-schema 3.25.2 for tool schemas.

---

## 9. Backend and network endpoints

| Host | Path / URL | Method | Purpose | Evidence |
|---|---|---|---|---|
| `api.aside.com` (overridable `ASIDE_API_URL`) | `/auth/device-code/start` | POST | Start device-code sign-in | auth.ts:147 |
| same | `/auth/device-code/poll` | POST | Poll approval | auth.ts:179 |
| same | `/auth/device-code/cancel` | POST | Cancel device code | auth.ts:229 |
| same | `/auth/signin` | POST | Email+password sign-in (`accountId: 0`) | auth.ts:100-118 |
| same | `/auth/token/refresh` | POST | Refresh CLI token | auth.ts:87 |
| same | `/auth/token/derive` | POST | Derive CLI token family from app token | auth.ts:97 |
| same | `/auth/signout` | POST | Revoke refresh token | auth.ts:244-254 |
| same | `/auth/device-code/pending`, `/lookup`, `/decide` | GET/POST | App-side approval of CLI device codes | FD/3685 |
| same | `/stt/transcribe` | POST multipart | Voice-note transcription | FD/3542 |
| same | `/cloud-agent/sessions`, `/cloud-agent/sessions/:root/trpc/:procedure` | GET/POST | Cloud-agent sessions | session-host/index.ts:44-63; cloud-agent/allowlist |
| same (via host relay, [I]) | remote-control tRPC and WS paths | various | Remote Control | remote-control/allowlist |
| `127.0.0.1:21420` (stable), `127.0.0.1:21421` (canary) | `/health` | GET | Readiness (`ready === true`) | launch-aside.ts:182-186 |
| same | `/auth/daemon/challenge?clientKind=cli` | GET | Daemon challenge | daemon-auth.ts |
| same | `/auth/daemon/session` | POST | Exchange signed challenge | daemon-auth.ts |
| same | `/auth/daemon/verify` | GET | WebSocket preflight | daemon-auth.ts |
| same | `/trpc` | POST/GET | Daemon tRPC | index.ts:~165-215 |
| same | `/agents/chat/<id>?client=cli` (or `?accountId=`) | WebSocket | Agent realtime stream | index.ts:1273 |
| `releases.aside.com` | `/cli/AsideCLI-<plat>-latest.json` | GET | CLI manifest | index.ts:66-80 |
| same | `/cli/AsideCLI-<plat>-<ver>.tar.gz` or `.zip` | GET | CLI archive | install.sh:62 |
| same | `/install.sh` | GET | POSIX installer (also used by update) | index.ts:7, 497; install.sh |
| same | Windows installer `installUrl` | GET | Windows installer | index.ts:441-446 |
| `discord.com` | `/api/v10/oauth2/applications/@me` | GET | Bot check | 3530:5 |
| `discord.com` | `/api/v10/channels/<id>/messages` | POST | Replies | 3530:157 |
| Discord Gateway (WebSocket via discord.js) | gateway | WS | Messages, 30-min windows | 3530:42, 51 |
| `slack.com` | `/api/auth.test` | POST | Token check | 3677:10 |
| Slack Socket Mode (WebSocket) | `@slack/socket-mode` | WS | Events | 3677:70; DM/3671 |
| `app.slack.com` | `/client/<team>` | link | Deep links | FD/2750:65-228 |
| `api.telegram.org` | `/bot<token>/getMe`, `/setMyCommands`, `/getFile`, `/getUserProfilePhotos`, `/editMessageText`; `/file/bot<token>/<path>` | GET/POST | Telegram Bot API (long polling) | FD/3679:5, 88, 106-171 |
| Telegram long polling | `getUpdates` via library | GET | Inbound | FD/3679:102 |
| `chat-sdk` | n/a | n/a | Channel framework | DM/2908, DM/3547 |

Connections to `discord.com`, `slack.com` and `api.telegram.org` are made by the daemon's channel runtime. They are not made by the CLI.

---

## 10. Corrections to round 1, open questions, unknowns

### 10.1 Corrections and confirmations

1. **`aside mcp` is inside the CLI binary.** Round-1 `02-daemon-platform.md:22` says "the `aside` CLI and `aside mcp` server are a separate binary". The CLI is a separate binary from the daemon, but `mcp` is a subcommand of the same `aside` binary (program.ts:271; index.ts:1689). The MCP server is not a separate program.
2. **Installer verification.** Round-1 VT-55 asked whether the installer verifies a checksum or signature. It does not (install.sh has no hash or signature step). The CLI's own self-update on macOS and Linux also pipes an unverified script into `bash` (index.ts:494-516). The manifest `sha256` field is parsed but not compared on these platforms (index.ts:20, 30, 445-447).
3. **Credential file.** Round-1 VT-41 asked whether `auth.json` is encrypted. It is plain JSON with 0600 permissions (auth.ts:20-29). Tokens are not encrypted at rest by the CLI.
4. **macOS minimum.** The CLI's Info.plist says `LSMinimumSystemVersion = 13.0` (CLI app). Round-1 catalog says the Aside app needs macOS 15.0. These are different products; both are right for their binaries.
5. **iMessage channel.** Round-1 catalog and changelog (v1.26.1029) say iMessage is a channel. In the code read here, iMessage appears only as native REPL helpers (`imessage.*`, section 4.9). No iMessage channel adapter was found. Treat the channel claim as unconfirmed in code.
6. **Channel platforms.** Discord, Slack and Telegram adapters are confirmed (sections 4.2-4.4). Round-1 catalog is consistent.
7. **Sessions from the CLI are ephemeral by default** (`ephemeral ?? cli.ephemeral ?? true`, index.ts createExecSession). The 15-minute pruning claim is not confirmed (no timer located).
8. **Cloud hosts.** The CLI rejects cloud hosts (session-host.ts:46-82). Round-1's "cloud handoff coming soon" matches this.
9. **Routine storage.** Round-1 `02-daemon-platform.md:14` says routines are stored in `state.db` with RRULE and a per-routine `MEMORY.md`. Confirmed: table DDL (FD/1238:2-16) and memory path (FD/2248:72). Round-1 also says "no automatic routine-suggestion logic" in the daemon; not checked in this slice.
10. **Chromium and Node.** Round-1 VT-35 (Chromium 158.0.8127.90 in the framework) and VT-37 (daemon on Node 26) are confirmed by strings (sections 7.4-7.5).

### 10.2 Open questions

- STT provider behind `/stt/transcribe` (server side; not visible in the client).
- Where channel bot tokens are stored in the daemon (`init_secrets` imported in `FD/3680`; the secrets module was not read).
- Full Discord, Slack and Telegram connection state machines (`ConnectionService`, `startGatewayLoop` internals).
- Full `neutralizePromptInjectionSyntax` behaviour.
- `resolve_session_permission` callers in the daemon beyond the 3-line module.
- Routine overlap skip, pause reasons and event-filter matching.
- Routine count limit for the Free plan (none found).
- Whether `aside login` chooses device-code or password automatically (branch logic in `runLogin` lines 717-735 not fully read).
- Relay path for `--host remote` (api.aside.com or a Worker). Inferred only.
- Signer and validity of the Windows installer (Authenticode subject, chain and timestamp not decoded by REA).
- Identity of the Windows installer framework (`CPADinfo`, `LZMADEC`).
- Whether Omaha or Keystone is used on Windows.
- `dev-updater` channel (not found).
- Version of `rrule`, `chat` SDK, `dayjs`, `@earendil-works/pi-telemetry`, `@at-inc/pi-ai` beyond 1.4.1.
- Vite versus Rolldown for extensions.
- Why `aside` uses a `sha256` field it never checks on POSIX.

### 10.3 Unknowns

- Whether `aside-native.node` in the mac CLI and in the daemon are the same artifact (names match; hashes not compared).
- What `os.tmpdir()` claim files reveal about concurrency beyond the stated design (none seen).
- Full list of CLI-bundled packages beyond the 16 with store paths.

### 10.4 Notes for the synthesis

- Three version tracks: native app `1.0.1125.1`, components/daemon `1.26.MMDD.HHMM` (daemon `1.26.1124.1745`), CLI `1.26.1126.1735`. The CLI is released independently, and its update check compares only the CLI version.
- The CLI's `--permission` default is Guard (`ask` and `guard` map to `guard`; `full-access` is opt-in) (program.ts, `toSessionPermissionMode`). Routine permission falls back to the account's `defaultPermissionMode` (FD/1238:78). Channel-run permission was traced only through `resolve_session_permission` (DM/3683) [U for the channel default].
- Security-relevant surfaces to review: the POSIX `update` pipe to bash without verification (index.ts:494-516); plaintext `auth.json`; installer without checksum; env overrides `ASIDE_CLI_INSTALL_URL`, `ASIDE_CLI_LATEST_URL`, `ASIDE_RELEASE_BASE_URL`, `ASIDE_API_URL` that redirect update and sign-in traffic; `DAEMON_AUTH_JWT` bypass of the challenge flow (index.ts createDaemonClient).
- The `aside-browser` skill tells other agents to prefer Aside over their own browser tools (aside-browser-skill.ts:5-9, body). That is a product and policy choice worth flagging to the synthesis.
