# 16. Browser automation (Asidewright), anti-bot/CAPTCHA, connectors and the MCP client

Round 2 deep dive, slice 16. Static analysis only. Nothing was executed, loaded, signed in, or downloaded.

## 0. Conventions

- `FB/` = `$S/featdirs/browser-control/`
- `FC/` = `$S/featdirs/connectors-mcp/`
- `SD/` = `$S/split/daemon/` (the 4,013-module split of the daemon bundle, used where a module is not in a feature dir)
- `$S` = `/tmp/claude-0/-home-user-afront/92e7ab97-57c5-5073-bd37-642e6c082d99/scratchpad`
- `BS/` = the builtin skills folder, `$S/dl/app/Aside.app/Contents/Frameworks/Aside Framework.framework/Versions/1.0.1125.1/Libraries/AsideDaemon/mac-arm64/Aside Daemon.app/Contents/Resources/static/skills/builtin/`
- `AM/` = `$S/dl/app/.../Libraries/AsideAgentManager/` (component extension)
- Line numbers refer to the split module file named. Several modules are minified to one or a few physical lines, so for those I cite the function or constant name plus the file.
- Labels: **Observed** (literal in code or strings), **Derived** (mechanical consequence of observed code), **Inferred** (my interpretation), **Unknown**.
- Secrets: API keys and bearer tokens found in code are given by kind and location only, e.g. `AIzaSy…(redacted)`. No values are written here.

## 1. Scope and inputs

- Feature dirs read: `FB/` (54 modules, of which about 25 were read in substance) and `FC/` (about 60 modules). Modules outside the feature dirs read from `SD/`: `1384-esm-client_6.mjs` (CdpClient), `1358-esm-secure_storage.mjs`, `1366-esm-daemon_auth_1.mjs`, `0415`/`0416` http helpers, `1323`/`1486`/`3795`/`3805`/`3786` tool and REPL wiring, `2317-esm-manager_1.mjs` (MCP manager), `2286-esm-client_2.mjs` (MCP JSON-RPC client), `2750-esm-slack_1.mjs`, `2758-esm-extensions_cloud.mjs`, `2240`/`2261` (cookie sync), `2477` (skill cache), `4003`/`4011` (HTTP mounts), `3931-esm-routes_13.mjs` (MCP tRPC router), `1123-esm-schema_3.mjs` (settings schemas).
- Component extension read for the bridge and MCP UI: `pretty/agentmgr-background.js` (lines 7604–7794, 10844–10939) and `AM/assets/mcps-CbW5Bjxb.js`.
- Builtin skill docs read: `BS/captcha-solver/SKILL.md`, `BS/notion/SKILL.md` (headings and quick reference), `BS/slack/SKILL.md`, `BS/x-twitter/SKILL.md`.
- Round-1 files used for cross-checks: `findings/01-daemon-ai-core.md`, `02-daemon-platform.md` (§4 daemon-to-browser auth), `03-agent-extension.md` (§1.2 extension never attaches the debugger, §1.5 bridge).
- REA: **no new REA commands were run.** I used the existing digests `$S/digests/browser-control.md` and `$S/digests/connectors-mcp.md` for node counts and boundary lists, and read the modules directly because they were small enough. The digests are generic (boundary and call-site counts) and did not change any conclusion.
- Counts from the digests: browser-control parsed 54 files, 47,939 AST nodes, 0 parse failures. The connectors digest is in the same format.

## 2. Architecture of this slice

```
 Agent turn (daemon, LLM loop)
   |  one tool: `repl`  (SD/3795-esm-repl.mjs; description SD/1486-esm-prompts_2.mjs REPL_TOOL_DESCRIPTION)
   v
 REPL sandbox = QuickJS WASM (SD/3779-esm-node_engine.mjs, @jitl/quickjs-wasmfile-release-sync)
   |  host globals: page, tabs, openTab, snapshot, listBrowserTabs, attachBrowserTab,
   |                fetch (with user cookies), fs, display, aside, + connector globals
   |  connector globals are registered in SD/2758-esm-extensions_cloud.mjs and SD/3786-esm-extensions_desktop.mjs
   v
 Asidewright (FB/*: browser class 1409, page 1403, locator 1398, actions 1396, frame 1397 ...)
   |  CdpClient (SD/1384-esm-client_6.mjs)  -- Target/Page/Runtime/Input/DOM/Network CDP
   |  AsideSecureCdpAuthorizer (FB/1383)     -- /json/challenge -> signed -> /json/auth/session
   v
 Chromium fork, CDP at http://localhost:45103  (ASIDE_BROWSER_CDP_HOST)
   ^
   |  "Aside.*" commands (not CDP): ExtensionBridgeServer (FB/1379) on daemon /extension-bridge
   |  WebSocket /extension-bridge/extension, subprotocol aside.daemon.auth.<token>
 Agent Manager extension (AM/background.js, 'BG' in round 1): tabs, groups, history, notifications, MV3 chrome.* proxy

 Connectors (FC/*, registered as REPL globals): fetch with browser cookies (Gmail, Google*, LinkedIn, X, Notion, Slack,
   YouTube is cookie-free), or drive a logged-in tab (Google Docs, Sheets, Slack bootstrap), or internal JSON APIs.
 MCP client (FC/2319, 2309, 2315, 2304, 2303, 2308 + SD/2286, 2317): stdio or Streamable HTTP, OAuth 2.1 + PKCE,
   tools exposed to the agent as mcp__<server>__<tool>.
```

## 3. Asidewright: the browser automation layer

### 3.1 How the daemon reaches the browser (CDP at localhost:45103)

**Observed**
- Default CDP base: `http://${ASIDE_BROWSER_CDP_HOST}` with `ASIDE_BROWSER_CDP_HOST = "localhost:45103"` (round 1 `02-daemon-platform.md` §6; `SD/1384-esm-client_6.mjs`, CdpClient constructor, line 13 region).
- `CdpClient` constants: `DEFAULT_COMMAND_TIMEOUT_MS = 3e4` (30 s), `DEFAULT_RECONNECT_DELAYS_MS = [0,250,750,1500,3e3]` (`SD/1384`, one block).
- Reconnect loop `#x()`: tries each delay, forces credential refresh after an authorization error, aborts if the client was closed (`SD/1384`, `#x`).
- `#S()` connects a WebSocket to the `webSocketDebuggerUrl` returned by `GET /json/version`, with an `Authorization` header when credentials exist (`SD/1384`, `#S`; `new WebSocket(ti,{headers:ei})`).
- `send(method)` routes any method starting with `Aside.` to the extension bridge (`sendCommandToExtension`) and everything else to CDP (`SD/1384`, `send`). So the CDP client is also the single entry point for extension commands.
- Target discovery uses `GET /json/list` (`SD/1384`, `discoverTargets`).

**Authentication: `aside_secure_auth` (FB/1383-esm-aside_secure_auth.mjs)**
1. `initInstallation` runs first if the installation is not set up (`#a`, around line 33–40).
2. `GET /json/challenge` returns `{challengeId, challenge}`; the challenge must decode to 32 bytes (line 62, and `signInstallationChallenge` lines 1–6).
3. The challenge is signed by the native helper `signCdpChallenge` (the installation key; round 1 `02` §4). The signed value is base64.
4. `POST /json/auth/session` with `{challengeId, signedChallenge}` returns `{token_type: "AsideSessionToken", access_token, expiresInSeconds}` (lines 70–78).
5. Requests then carry `Authorization: AsideSessionToken <access_token>`. Expiry margin is `EXPIRY_MARGIN_SEC = 10` (line 17). `resolveConnectionAndEndpoint` retries once with a forced refresh when the error is an authorization error (lines ~100–120).
- Retry policy for the HTTP client: 3 attempts, linear, 2 s delay, never retry on 401/403. Known server messages are mapped: `Invalid or expired challenge.` and `Missing or invalid Authorization header.` (lines 36–44).

**Derived:** the CDP endpoint on localhost:45103 is protected by a signed-challenge session, not by a bare port. Any other local process would need the installation key (inside the native helper) to reach it. **Unknown:** whether the Chromium fork enforces the Authorization header itself or whether a proxy does. The strings `Browser rejected authentication.` and the `/json/auth/session` route exist in the client, so the server side must exist in the Chromium fork. I did not trace the fork side (round 1 `05-native-layer` may cover it).

### 3.2 Sessions, profiles and tabs

- `SessionManager` (`FB/1375-esm-session_manager.mjs`): caches `targetId -> sessionId`, deduplicates concurrent attaches (`resolvePageSession`, line 50), attaches with `Target.attachToTarget {targetId, flatten: true}` (line 64) after confirming the target is a page. Listens to `Target.detachedFromTarget` (line 17) to clear stale entries. `dispose()` detaches all sessions.
- `ensureProfileWindow` (`FB/1377-esm-profile_window.mjs`): calls `Browser.ensureChromiumProfile {chromiumProfileId, asideUserId, url?, shouldFocus?}` (line 9). On CDP error -32601 (method not found, i.e. an older Chromium) it falls back to `Browser.ensureProfile {profileIndex}` (line 19), using the account-to-profile binding.
- Background tabs for the agent are created by the extension through `Aside.createAgentTab` (`FB/1408-esm-tab_controller.mjs`, `createTab`), then moved into the "Agent Tabs" group (`Aside.ensureTabInAiTabsGroup`). Closing uses `Aside.controlTab {action:'close', targetId, url?, skipIfActive?}`. Ownership is checked with `Aside.ownsTarget` (all in `FB/1408`).
- `FB/1380-esm-extension_bridge.mjs` (`sendCommandToExtension`): for `Aside.createAgentTab` with a profile and a non-incognito mode, it first calls `ensureProfileWindow` (line ~5–10). If the extension is connected in-process it uses `globalExtensionBridge`, otherwise it POSTs to `${DAEMON_URL ?? http://HOST:PORT}/extension-bridge/command` with `Authorization: AsideDaemonSessionToken <token issued for kind 'cli'>` (lines 18–35). `DAEMON_URL` is an env-configurable value (config-source list, `FB/1380` line 13).

### 3.3 Extension bridge protocol (`extension_bridge_server`, `extension_bridge`, `protocol`)

**Observed (FB/1379-esm-extension_bridge_server.mjs, 340 lines)**
- Mount: `Xn.route('/extension-bridge', globalExtensionBridge.createRouter())` (`SD/4011-esm-src__2.mjs`, one line).
- All daemon routes, including this one, first pass `daemonAuthMiddleware()` (`SD/1366-esm-daemon_auth_1.mjs`). The public-path list there is `/`, `/health`, `/auth/daemon/challenge`, `/auth/daemon/session`, `/auth/callback/*`, `/billing/*`, `/mcp/oauth/callback`. `/extension-bridge/*` is not public. The middleware also requires a loopback connection and a loopback `Host` header.
- `GET /extension-bridge/` returns `{connected, connectionCount}` (lines ~70–90).
- `GET /extension-bridge/extension` (WebSocket upgrade, line 89–90):
  - If an Origin header is present it must start with `chrome-extension://`, otherwise close 1008 `invalid origin` (lines 96–100). A request with **no** Origin header passes this check (the test is `origin && !origin.startsWith(...)`). The caller must also be loopback (`isConnectedFromLocalhost`, `SD/0415-esm-http.mjs`). The daemon-token requirement in §3.3 still applies to the upgrade.
  - First valid `register` message `{method:'register', connectionId, route:{accountId, profileId, browserMode}}` (line 110–116). Duplicate registration is closed with 1008.
  - Keep-alive: `setInterval` sends `ping`; a missing `pong` for more than `EXTENSION_BRIDGE_STALE_TIMEOUT_MS = 15e3` closes with 1011 `heartbeat timeout` (lines 126–135).
  - `runCommand {id, method:'runCommand', command, route}` is sent to the extension. Responses are matched by `id` (`runCommandMessageResponseSchema`, lines 159–175). The timeout is `getCommandTimeoutMs` (line 2–3): 30 s by default, and for `Aside.waitForDownload` the requested timeout plus 1 s. On timeout it sends `cancelCommand {id}` (lines 231–253).
  - Connection wait: `EXTENSION_BRIDGE_CONNECT_TIMEOUT_MS = 8e3` (line 30).
- `POST /extension-bridge/command` (lines ~183–205): requires loopback. `Aside.pickDirectory` and `Aside.openProfileUrl` additionally require `isTrustedLocalUiOrigin(origin)`. That helper (`SD/0415-esm-http.mjs`) accepts the two component extension IDs and local `localhost`/`127.0.0.1` origins (public IDs, not secrets).
- Shared protocol schema (`FB/1378-esm-protocol_2.mjs`, zod): `register`, `registered`, `runCommand`, `runCommandMessageResponseSchema {id, result?, error?}`, `cancelCommand`, `ping`/`pong`.
- Extension side (`pretty/agentmgr-background.js`): `Tw = ic(new URL("/extension-bridge/extension", …))` (line 10844). The connection is opened by `connectWebsocketToDaemon`, which first calls `GET /auth/daemon/verify` and then `new WebSocket(url, "aside.daemon.auth." + accessToken)` (lines 7790–7794, 10939). The daemon reads that subprotocol in `verifyDaemonAuthHttpRequest` (`SD/1366`, prefix `aside.daemon.auth.`). So the bridge is authenticated with the daemon session token in the WebSocket subprotocol, not with a cookie.
- `FB/3865-esm-protocol.mjs` (108 lines) is the **Remote Control** envelope protocol (100 KB chunks, `REMOTE_CONTROL_ENVELOPE_MAX_BYTES = 102400`, `MAX_SEGMENTS = 512`, reassembly cap 32 MiB). It is not part of the CDP or extension path. Noted to avoid confusion.

**Observed (`Aside.*` command vocabulary).** Found in `SD/1367-esm-mv3_api.mjs`, `SD/1372`, `SD/1380` and call sites: `Aside.listTabs`, `controlTab`, `createAgentTab`, `ownsTarget`, `ensureTabInAiTabsGroup`, `clearAiTabsGroup`, `waitForDownload`, `showNotification`, `playNotificationSound`, `grantNotificationPermission`, `revokeNotificationPermission`, `searchHistory`, `openProfileUrl`, `pickDirectory`, `getProfileNames`, `resolveBindingWindow`, `get/setThirdPartyCookies`, `callExtensionMV3Api`, and a set of `PasswordManager*` commands (autofill, TOTP, generated password refs; belongs to the vault slice, not analysed here).

### 3.4 Chrome MV3 proxy (`FB/3691-esm-chrome.mjs`, `FB/1367-esm-mv3_api.mjs`)

- `chrome.<ns>.<method>` from the REPL is sent as `Aside.callExtensionMV3Api {method, args}` (`FB/3691` lines 1–10).
- Allowed methods: `EXTENSION_MV3_API_WHITELIST` (comma list at `SD/1367`; includes `chrome.bookmarks.*`, `chrome.downloads.*`, `chrome.history.*` (addUrl, deleteRange, deleteUrl, getVisits, search), `chrome.runtime.getManifest`, `chrome.tabGroups.*`). `PRIVILEGED_EXTENSION_MV3_API_METHODS` (same module) adds `chrome.tabs.*` (captureVisibleTab, create, discard, duplicate, group, insertCSS, move, reload, remove, removeCSS, sendMessage, …) and `chrome.tabGroups.move/update`.
- **Unknown:** how `isPrivilegedExtensionMv3ApiMethod` is gated at call time. The helper exists (`FB/1367` lines 1–8) but I did not find its caller.

### 3.5 Page, frame, locator and action model

**Observed (method surface).**
- `Page` (`FB/1403-esm-page.mjs`, 1,027 lines): `goto`, `reload`, `goBack`, `goForward`, `click`, `dblclick`, `hover`, `fill`, `type`, `press`, `check`/`uncheck`, `selectOption`, `setInputFiles`, `tap`, `dragAndDrop`, `focus`, `evaluate`, `evaluateInFrame`, `screenshot`, `pdf` (`Page.printToPDF`), `snapshot`, `setViewportSize`, `emulate`, `emulateMedia`, `grantNotificationPermission`, `waitForEvent`, `waitForSelector`, `waitForURL`, `waitForFunction`, `waitForTimeout`, `frames`, `mainFrame`, `frameLocator`, locator factories `locator`, `getByRole`, `getByText`, `getByLabel`, `getByPlaceholder`, `getByTestId`, and text getters (`innerText`, `innerHTML`, `textContent`, `inputValue`, `isVisible`, `isEnabled`, `isChecked`, `isHidden`, `getAttribute`, `title`, `content`).
- Events emitted or listened to: `download`, `dialog`, `crash`, `close`, `popup`, `filechooser`, `framenavigated`, `frameattached`/`framedetached`, `load`, `domcontentloaded`. CDP sources include `Page.fileChooserOpened` (`FB/1403:171`), `Browser.downloadWillBegin` (`FB/1403:209`), `Page.windowOpen` (`FB/1403:214`), `Page.frameNavigated` (`FB/1403:1007`), `Network.requestWillBeSent`/`loadingFinished`/`loadingFailed` (`FB/1403:983–992`).
- `Locator` (`FB/1398-esm-locator.mjs`, 1,113 lines): the Playwright locator API (`click`, `fill`, `pressSequentially`, `dragTo`, `waitFor`, `all`, `count`, `first`, `last`, `nth`, `filter`, `contentFrame`, `boundingBox`, `screenshot`, `setChecked`, `setInputFiles`, …). Element references are ref IDs (`eN`, frame-prefixed `fNeM`). `parseBackendNodeSelector` handles a backend-node selector form.
- `actions` (`FB/1396-esm-actions.mjs`, 1,229 lines) implement the element operations: `ensurePointerActionable` (hit-test and scroll-into-view), `clickElement` (`Input.dispatchMouseEvent` with `clickCount` and modifier masks), `fillElement`, `pressElement`, `pressSequentiallyElement`, `setInputFilesElement` (`DOM.setFileInputFiles`), `selectOptionElement`, `dragToElement`, `boundingBoxElement`, plus `isStaleObjectError` handling.
- `keyboard` (`FB/1394-esm-keyboard.mjs`) is a Playwright-style key table (key, code, keyCode, shifted variants) feeding `Input.dispatchKeyEvent`, and `Input.insertText` for text. `mouse` (`FB/1400`) feeds `Input.dispatchMouseEvent` with buttons/clickCount masks.
- `wait` (`FB/1395-esm-wait.mjs`): waits on `Page.frameNavigated`, `Target.targetDestroyed`, `Network.requestWillBeSent`, `Network.loadingFinished`, `Network.loadingFailed` (network-idle style).
- `frame` and `frame_manager` (`FB/1397`, `FB/1388`): one isolated world per frame (`Page.createIsolatedWorld`, line 308) named `__aside_utility` (`ISOLATED_WORLD_NAME`, line 14). The world bundle is installed with `Page.addScriptToEvaluateOnNewDocument {source, worldName, runImmediately: true}` (lines 68–69). `ensureInjected` checks `typeof globalThis.__aside` (line 328).
- `download` (`FB/1392-esm-download.mjs`): `Browser.setDownloadBehavior`, `Browser.downloadWillBegin`, and an `ensureAccess('download', url)` gate. `Aside.waitForDownload` is the extension-side wait.
- `file_chooser` (`FB/1399`): `Page.setInterceptFileChooserDialog` + `Page.fileChooserOpened`, then `setInputFiles` on the element. Paths are validated by the calling code (not traced further).
- `video` (`FB/1402-esm-video.mjs`): `Page.startScreencast`, `Page.screencastFrame`, `Page.screencastFrameAck`, `Page.stopScreencast`. Frames are piped to a **bare `ffmpeg` command** (`spawnCommand(['ffmpeg', '-loglevel','error','-f','image2pipe', …])`, line ~65). ffmpeg is not bundled in the observed code, so it must be on the user's PATH. Default format `webm` (`DEFAULT_VIDEO_FORMAT`, line 28), `mp4` if the path ends in `.mp4`, `-b:v 1M`. Output name `video-<timestamp>` when no path is given.

**Observed (REPL-visible API).** The REPL prompt (`SD/1486-esm-prompts_2.mjs`, REPL_TOOL_DESCRIPTION) lists: `openTab(url)`, `closeTab(tab)`, `snapshot(page, options?)` (primary read method, returns `{tree, diff}`), `page.screenshot`, `locator.screenshot`, `annotatedScreenshot(page)`, `page.setViewportSize`, `page.pdf`, `page.evaluate`, `listBrowserTabs()`, `attachBrowserTab(id)`, `attachActiveBrowserTab()`, `getTabByTargetId`, `fetch(url)` ("HTTP requests with the user's cookies"), `fs`, `path`, `Buffer`, `sleep(ms)`, `display(input)`, `console.log`, and `aside` (account, sessions, projects, routines). Limit: 120 s per call. Its "Important Rules" say to use `listBrowserTabs()` before opening a new tab when the user mentions an open page.

### 3.6 Browser tool action vocabulary (item 3 of the brief)

**Correction to the brief.** There is **no separate `browser` tool schema with an action enum** in this build. I checked:

- The agent tool list (`SD/3805-esm-toolset.mjs`, `createCoreToolset` and `createAgentToolset`) contains `repl`, `read_file`, `write_file`, `edit_file`, `terminal`, `terminal_interact`, `web_fetch`, `web_search`, `subagent`, `subagent_wait`, `message_agent`, `history_read`, `history_search`, `memory_read`, `notification`, `todos`, `ask_user_question`, `action_confirmation`, `start_coder`, `get_time`, routine tools, and the remote-task tools (`SD/3816-esm-tools_1.mjs`).
- The only tool named `browser` is an icon/label mapping in `SD/1323-esm-tool_descriptions.mjs` (`{type:'symbol', name:'browser'}`, a display icon for `web_fetch`), not a tool.
- `FB/1410-esm-browser_v3.mjs` is an import barrel (17 lines, `init_*` calls only). `FB/2012-cjs-browser__2.mjs` is the **`debug` npm package's browser entry** (`formatArgs`, `localStorage` debug flag, `supports-color`), not an Aside browser module. The Aside browser class is `FB/1409-esm-browser.mjs`.

So the browser "actions" are the REPL methods above. Full parameter table, by surface:

| REPL call | Parameters (from REPL prompt, method sources) | Underlying CDP/extension call | Source |
|---|---|---|---|
| `repl` tool | `code` (JS string, required), `title` (optional, display label) | QuickJS sandbox | `SD/3795` (`replToolParameters`) |
| `openTab(url)` | url | `Aside.createAgentTab`, `Target`, `Page.navigate` | `FB/1409:356`, `FB/1408` |
| `closeTab(tab)` | tab | `Aside.controlTab {action:'close'}` (borrowed tabs only detached) | `FB/1409`, `FB/1408` |
| `snapshot(page, opts)` | `interactive`, `maxDepth`, `maxChars`, `ref`, `selector`, `showHidden`, `capture` | `Runtime.callFunctionOn` in `__aside_utility`: `__aside.takeSnapshot(opts)` | `FB/1401:59–200`, `FB/1386` |
| `listBrowserTabs()` / `attachBrowserTab(id)` / `attachActiveBrowserTab()` / `getTabByTargetId(id)` | targetId | `Target.getTargets`, `Target.attachToTarget` | `FB/1409`, `FB/1375` |
| `page.click/dblclick/hover/tap/check/uncheck/focus` | selector or ref, options (modifiers, button, clickCount, timeout, force) | `Input.dispatchMouseEvent`, `DOM.*` | `FB/1403`, `FB/1396` |
| `page.fill / type / press / pressSequentially` | value, key, delay | `Input.insertText`, `Input.dispatchKeyEvent` | `FB/1396`, `FB/1394` |
| `page.selectOption / setInputFiles` | values or paths | `DOM.setFileInputFiles`, `Runtime.callFunctionOn` | `FB/1396` |
| `page.dragAndDrop / locator.dragTo` | source, target | `Input.dispatchMouseEvent` sequence | `FB/1403`, `FB/1398` |
| `page.goto / reload / goBack / goForward` | url, waitUntil, timeout | `Page.navigate`, `Page.reload`, `Page.navigateToHistoryEntry` | `FB/1403` |
| `page.waitForSelector / waitForURL / waitForFunction / waitForEvent / waitForTimeout` | selector, state, timeout | `Page`/`Network`/`Target` events | `FB/1403`, `FB/1395` |
| `page.screenshot(opts)` | path, fullPage, clip, type (png/jpeg/webp), quality, timeout | `Page.captureScreenshot`, `Page.getLayoutMetrics` | `FB/1403`, `FB/1409` |
| `locator.screenshot(opts)` | path, type (default webp), quality, margin (default 8) | element clip | `FB/1398` |
| `annotatedScreenshot(page)` | none, returns base64 PNG | overlay with red boxes and ref numbers (`__aside_annotations__`) | `FB/1407` |
| `page.pdf(opts)` | path, format, width, height, margin, pageRanges, preferCSSPageSize, printBackground | `Page.printToPDF` | `FB/1403` |
| `page.setViewportSize({width,height})` | width, height | `Emulation.setDeviceMetricsOverride` | `FB/1403:865–879` |
| `page.evaluate(fn, arg)` | function source, arg | `Runtime.evaluate` / `Runtime.callFunctionOn` | `FB/1403` |
| `page.emulateMedia`, `page.emulate` | media type, color scheme, device descriptor | `Emulation.setEmulatedMedia`, `setTouchEmulationEnabled` | `FB/1403` |
| `page.grantNotificationPermission()` | none | `Aside.grantNotificationPermission` + `upsertNotificationGrant` | `FB/1403:731–738`, `FB/1389` |
| `page.frames()`, `frameLocator(sel)`, `mainFrame()` | selector | `Page.getFrameTree` | `FB/1403`, `FB/1397` |
| `fetch(url, init)` | url, init (headers, method, body) | `Network.getCookies` for the URL, `Browser.getVersion` for UA | `FB/1409:591–606` |
| `captcha.click / drag / readText` | bounds, from/to, steps (default 20) | see §4 | `FB/3689` |
| `chrome.<ns>.<method>(...)` | allowlisted MV3 method and args | `Aside.callExtensionMV3Api` | `FB/3691` |
| `video` recording | path (`.webm` default, `.mp4` supported), size | `Page.startScreencast`, ffmpeg | `FB/1402` |

Notes on parameter validation: `String(...)`/`Number(...)` coercion boundaries (round-1 digest boundary list, `browser-control` boundaries, e.g. `FB/1403:30,271–323`, `FB/1398:483–497`) are the only explicit parsing in the slice. Parse failures are not modelled as typed errors in the REPL layer; most failures surface as thrown `Error` messages returned as tool output.

### 3.7 Snapshot format (aria snapshot), truncation and diff

**Observed (text format).** Generated by `generateAccessibilityTree` / `snapshotNodeToString` in the world bundle (`FB/1386-esm-aside_world_bundle.mjs`, ~lines 1160–1180). A node is rendered as:

```
- <role> "<accessible name>" [ref=eN] [level=N] [hidden] [scrollable] [checked] [disabled] [focused] [selected] [placeholder="…"] [size=N]
```

- Header lines added by the daemon (`FB/1409:541–546`): `# note: interactive (clickable / focusable) elements only.` when `interactive` is set; `# note: hidden elements are shown.` when `showHidden`; and `- title: "<title>" [url=<truncated URL>]`.
- Interactive refs: a node gets a ref when it is an iframe, canvas, scrollable, interactive (tag, `onclick`, tabindex, interactive role, contenteditable, pointer listeners), or a content role with a name (`FB/1386:1015`). `INTERACTIVE_REF_ROLES` and `CONTENT_REF_ROLES` define the sets.
- Frame prefixes: `f1`, `f2`, … for child frames, so a ref is `f2e7`. `getRefPrefix` accepts `^(f\d+)?e\d+$` (`FB/1401:56–58`).
- Duplicate refs make the snapshot fail with `Snapshot produced duplicate refs …. Take a new snapshot and retry.` (`FB/1386`, ~line 1330).
- **Size limit.** `SNAPSHOT_TEXT_MAX_BYTES = 16384` (`FB/1409:79`). `capSnapshotText` uses `truncateHead` with that byte limit (`FB/1409:6–8`), and appends `"… [snapshot truncated at 16 KiB; narrow it with { interactive: true }, selector or ref]"` (`FB/1409:80–81`). Inside the world bundle, `maxChars` produces an error string instead of a tree, with the advice to use `maxDepth` or `ref` (`FB/1386:~1335–1342`).
- **Diff.** `snapshot()` returns `{tree, refs, diff}` (`FB/1409:545–560`). `diff` is a unified diff against the previous snapshot of the same tab **only when the options key matches** (`snapshotOptionsKey` from `interactive, maxDepth, ...`); otherwise `diff` equals the full tree. The diff is computed with an O(ND) Myers-style `diffLines` (`FB/1404-esm-diff.mjs`, `SNAPSHOT_DIFF_MAX_EDITS = SNAPSHOT_TEXT_MAX_BYTES / 8 = 2048`, `FB/1409:82`). If the diff is null (too many edits) the full tree is returned. Derived: the diff is returned only if it is shorter than the tree.
- Hunk format: `@@ -a,b +c,d @@` with `-`/`+` lines (`FB/1404`, `toUnifiedDiffHunks`).
- Waits: `#M` (`FB/1409:549–`) re-snapshots when a selector is given and the DOM is still changing (`SNAPSHOT_SELECTOR_WAIT_MS = 3e3`, `SNAPSHOT_SELECTOR_CHANGE_WINDOW_MS = 1e3`, `FB/1409:72–73`).

**Observed (capture mode and redaction).** `FB/1386` lines ~560–810 hold a redaction module (`capture-redaction.ts`). The file comment says it runs separately from the interactive path "because capture output is durable". Rules:
- Field-level replacement with `[redacted:capture]` for: `input[type=password]`, `input[type=tel]`, `autocomplete` tokens (e.g. `cc-number`, `one-time-code`), and field labels matching `cvv|cvc|csc|otp|pin|passcode|password|passphrase|ssn|secret|verification code|…`.
- Value-shape rules: JWT, AWS access key (`AKIA`/`ASIA` prefix), `sk-`/`pk-`/`rk-`/`ghp_`/`github_pat_` prefixed keys, Slack `xox*` tokens, PEM private-key blocks, `labeled-secret` (`secret key=`, `token=` … of 8+ characters), OTP numeric patterns, and payment-card digit runs checked with Luhn. Each hit is recorded by rule name (`_redactions.byRule`).
- **Derived:** the redaction applies to capture output only. The interactive `snapshot()` path does not run this module. Whether the agent's normal snapshots are redacted in another place is **Unknown**.

**Observed (generic truncation, `FB/1405-esm-truncate.mjs`).** `truncateHead(text, {maxLines = 2000, maxBytes = 36864})` keeps complete lines from the head and reports `truncatedBy: 'lines' | 'bytes'`, `totalLines`, `totalBytes`, `outputLines`, `lastLinePartial`, and `firstLineExceedsLimit` (`DEFAULT_MAX_LINES`, `DEFAULT_MAX_BYTES = 36864`, line 72). `FB/0274-esm-truncate_1.mjs` is a separate string-ellipsis helper with an `omission` option.

### 3.8 Annotation, console capture, notifications, world bundle

- `annotate_screenshot` (`FB/1407`): injects `div#__aside_annotations__` with 2 px red boxes (`rgba(255,0,0,0.8)`) and number labels at the element bounding boxes, using `globalThis.__aside.deref(ref)`. Removed after capture. Skips zero-size boxes. Coordinates include page scroll.
- `console_capture` (`FB/1387-esm-console_capture.mjs`): an interceptor is injected with `Page.addScriptToEvaluateOnNewDocument` (`FB/1388:68`). It wraps `console.log/info/warn/error/debug` and records entries `{level, message, timestamp}` in a ring buffer of `MAX_BUFFER_SIZE = 1e3` (line 136). Arguments are serialized with `MAX_DEPTH = 3`, `MAX_KEYS = 20`, `MAX_LEN = 4000` (line 12). The state key comes from `getConsoleStateKey` (`FB/1385`), which stores it under the Aside home directory with a lock file, and **throws in cloud runtime** (`Cloud console capture requires a durable key provider`).
- `aside_world_bundle` (`FB/1386-esm-aside_world_bundle.mjs`, 1,676 lines): an IIFE that defines the snapshot engine and sets `globalThis.__aside = {takeSnapshot, deref, …}` (lines ~1659–1661). It runs only in the isolated world `__aside_utility`, not in the page's main world, so page scripts cannot see it (Derived from the world name and the `Runtime.callFunctionOn` target).
- `notification_grants` (`FB/1389-esm-notification_grants.mjs`): a per-account table keyed by origin (`NotificationGrantTable`) with `grantedAt`, `grantedBySessionId`, `revokedAt`. Origins are normalized with `new URL(x).origin`. `recordObservedNotificationGrant` inserts a row with `grantedBySessionId: null` when no row exists for the origin, and does nothing when the existing row is revoked. Revocation sets `revokedAt`. The page-side call is `Aside.grantNotificationPermission` (`FB/1403:731–738`). Revoke is `Aside.revokeNotificationPermission`.
- `harden_surface` (`FB/2759-esm-harden_surface.mjs`): recursively copies the REPL object, binds functions, and freezes the copy (`Object.freeze`), with a `Symbol` label for inspection. It protects the REPL API from user code mutation. It is **not** web-page hardening.
- `tab_bootstrap` (`FB/2664`): a semaphore of 2 that limits concurrent tab-backed skill bootstraps (used by the connectors, §5).
- `image_worker`, `image_resize`, `_aside_image_worker` (`FB/2311–2313`): see §4.

### 3.9 Browser-side helpers that look similar but are not what they seem

- `FB/0297-esm-bot_detection.mjs` is **not** anti-bot evasion. It is the PostHog client's bot-pageview classifier: a list of crawler user-agent substrings (`amazonbot`, `bingbot`, `googlebot`, `gptbot`, `headlesschrome`, `lightpanda`, `cypress`, `uptimerobot`, …), used by `SD/0392-esm-client_7.mjs` to tag analytics pageviews as `$bot_pageview` when `__previewCaptureBotPageviews` is set. Derived from the call site on the same module family.
- `FB/0304-esm-user_agent_utils.mjs` is an empty module (only an `init` call, line 1). There is no UA rotation or spoofing helper.
- `FB/1393-esm-types_10.mjs`: `AI_TAB_STABLE_VIEWPORT = {width:1440, height:900}`; `MIN_STABLE_AI_TAB_VIEWPORT = {width:960, height:540}` is in `FB/1409` (see §4).

## 4. Anti-bot, CAPTCHA, viewport, image handling

### 4.1 Anti-bot posture (what the daemon does and does not do)

**Observed**
- No stealth code in the daemon: grep for `navigator.webdriver`, `webdriver`, `stealth`, and `Stealth` finds only unrelated hits (`SD/1522` vendor model list). No Chromium-launch flags for detection evasion appear in the slice. The only `addScriptToEvaluateOnNewDocument` calls are the console interceptor and the `__aside_utility` world bundle (`FB/1388:68` for the world bundle; a second `addScriptToEvaluateOnNewDocument` call in the same module installs the console interceptor).
- The daemon drives the **user's real logged-in profile** (`Browser.ensureChromiumProfile`, `FB/1377`), so fingerprint and cookies are the user's own (Inferred from the architecture; round 1 `03` §1.1 and the marketing copy in `site/text/blog_ai-agent-that-doesnt-get-blocked.txt` say the same).
- Round 1 said Chromium internals were patched ("We patched Chromium's Blink …"). That is a marketing claim (round 1 `03` §1.7, citing the blog). I did not verify it in the slice. **Unknown.**
- User-agent: `page.userAgent` is opt-in. `Page.setViewportSize` (or emulation options) sets `Emulation.setUserAgentOverride` only when a `userAgent` is passed, and otherwise resets an override to `''` (`FB/1403:861, 878–879`). The browser's own UA comes from `Browser.getVersion` (`FB/1409:591`).
- REPL `fetch()` uses the browser's real UA from `Browser.getVersion`. If that call fails it falls back to a hard-coded string `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36` (`FB/1409`, constant `DEFAULT_BROWSER_FETCH_USER_AGENT`).
- Connector fetches use their own fixed UA strings: Google/Docs/Sheets/People/accounts a macOS Chrome string (`FB/2668`, `USER_AGENT$3`; `FB/2669`; `FB/2670` `USER_AGENT$1`), LinkedIn Chrome 147 (`FB/2674`, `user-agent` header). These are static. They are not rotated.
- Google Images bot challenge: `/sorry/` redirect is detected and reported to the user as "solve it in the browser, then retry" (`FB/2672`, `#t`).
- `harden_surface` and `bot_detection` are covered in §3.8 and §3.9.

### 4.2 CAPTCHA solver (`FB/3689-esm-captcha_solver.mjs`, 108 lines)

**Observed.** The class `CaptchaSolver` is exposed to the REPL as the `captcha` global (`SD/3786-esm-extensions_desktop.mjs`, `captcha: new CaptchaSolver(...)`). It has three methods:

1. `click(page, bounds)`: clicks at `x + 0.15*width`, `y + height/2`, i.e. 15 % in from the left of the widget, vertically centred (line ~15–20). Then `sleep 3000`, then a snapshot. Message: `Clicked CAPTCHA widget.`
2. `drag(page, from, to, {steps = 20})`: `mouse.move` to `from`, 200 ms pause, `mouse.down`, 200 ms pause, then `steps` linear moves, 200 ms pause, `mouse.up`, 2 s pause, snapshot.
3. `readText(page, bounds?)`:
   - Screenshot (PNG if bounds are given, JPEG otherwise).
   - If bounds are given, crop with **Photon** (`photon_rs`, `PhotonImage.new_from_byteslice`, `crop`), scaling the bounds by `window.devicePixelRatio`.
   - Resize with `resizeImage` (`FB/2313`), see §4.3.
   - Send to a **vision model chosen by category**: `models(...).resolveByCategory('visual')`. If none is configured, it throws `No visual model configured. Set one in Settings → AI Models.` (`#i`).
   - `completeSimple` with system prompt `Read the distorted/styled text in this image from left to right. Respond with ONLY the characters in order. No quotes, no explanation.`, user text `Read the text in this CAPTCHA image from left to right.`, `maxTokens: 64`, and `usageKind: 'captcha_solving'` for the ledger (round 1 `01` §3, usage kinds).
   - Logs `CAPTCHA text: "<text>"`.

**Derived.** There is **no third-party CAPTCHA service** (no 2captcha, Capsolver, anti-captcha, or vendor SDK). A grep of `SD/` for `recaptcha|hcaptcha|turnstile|2captcha|capsolver|anti-captcha` finds only a YouTube transcript helper that detects `g-recaptcha` in HTML (`SD/2752-esm-esm.mjs`). Solving is done by a general-purpose vision LLM chosen from the user's model settings (provider and key are the user's, see round 1 `01` §1), plus fixed mouse geometry.

**Observed (skill, `BS/captcha-solver/SKILL.md`).** `autoInject.keywords`: `captcha`, `recaptcha`, `turnstile`, `hcaptcha`, `i'm not a robot`, `verify you are human`, `challenge`. The skill names reCAPTCHA, Turnstile and hCaptcha, but the code has no vendor-specific logic. The agent must find the widget bounds itself through `snapshot()` or `evaluate`, then call `click`/`drag`/`readText`. Tips include `annotatedScreenshot()` and image-grid selection. So "CAPTCHA solving" for checkbox widgets is a blind click at a fixed offset plus a re-snapshot to see whether it passed.

**Types covered (by code path):** checkbox/widget click (`click`), slider/puzzle drag (`drag`), distorted text image (`readText`), and image-grid by the agent using screenshots and clicks (skill guidance only).

**Unknown:** success rates; whether any CAPTCHA type is solved end to end without the user. I did not run anything.

### 4.3 Photon and image handling (`FB/3688-esm-photon.mjs`, `FB/2311`, `FB/2312`, `FB/2313`)

- Photon is `@silvia-odwyer/photon-node` (`photon_rs_bg.wasm`, `FB/3688` lines 2–21). It is loaded from the SEA asset or the package folder. A module-level `readFileSync` shim points `__dirname` at `/` during load, then restores it.
- The image work runs in a `Worker` (`FB/2312-esm-image_worker.mjs`; pooled through `runImageWorker`) with the compiled Photon WASM passed in `workerData`. Errors fall back to original bytes with `Photon unavailable; returning original image bytes` (`FB/2312:18–19`).
- Limits (`FB/2311`, constant object `Ae`): `maxWidth: 2000`, `maxHeight: 2000`, `maxBytes: 4.5 MiB (4.5*1024*1024)`, `jpegQuality: 80`. Images under the limits are returned as-is (`wasResized: false`). Otherwise they are scaled down with a Photon resize (resampling algorithm not traced) and returned as JPEG or PNG (`image/jpeg` and `image/png` both appear in `FB/2311`).
- `formatDimensionNote` (`FB/2313`): when an image was resized, the model is told `[Image: original WxH, displayed at WxH. Multiply coordinates by X.XX to map to original image.]`. That is the only coordinate-mapping contract for the model.
- `resizeImage` is also used for MCP image results (`SD/2317`, `mcpResultToAgentContent`), so MCP image output is downscaled the same way.

### 4.4 Viewport

- `AI_TAB_STABLE_VIEWPORT = {width: 1440, height: 900}` (`SD/1393-esm-types_10.mjs`; read in `FB/1409`, `FB/1402`, `FB/1403` via import). This is the layout a tab gets when the agent has no stable viewport of its own.
- `MIN_STABLE_AI_TAB_VIEWPORT = {width: 960, height: 540}` (`FB/1409`).
- Fallback order (`FB/1409`, `#R(dn)`): if the live viewport is stable, use it; otherwise the viewport stored on the session tab record; otherwise `AI_TAB_STABLE_VIEWPORT`. `refreshViewportSize` re-reads layout. `isStableAiTabViewport` (the predicate) is in a module I did not trace. **Unknown** exact predicate.
- Video default size: `defaultVideoSize` (`FB/1402`) is imported alongside the viewport constant; its exact derivation was not traced.

## 5. Connectors (item 4 of the brief)

### 5.1 How connectors are wired

**Observed**
- Connectors are "skills" with code. Their clients are constructed in `SD/2758-esm-extensions_cloud.mjs` (`createCloudReplExtensions`, one minified line 1) and become REPL globals: `cua`, `gmail`, `googleAccounts`, `googleDocs`, `googlePeople`, `googleSheets`, `imageSearch`, `imagegen` (only if an image model is configured), `youtube`, `linkedin`, `twitter` (this is X), `notion`, `slack`, `blockToMarkdown`, `markdownToBlockSpecs`, `listBrowserTabs`, `attachBrowserTab`, `attachActiveBrowserTab`.
- `SD/3786-esm-extensions_desktop.mjs` `createDesktopReplExtensions` spreads `createCloudReplExtensions(dn)` into the desktop REPL, so the same connector set is present on desktop. Desktop adds `captcha`, `kakaotalk` (macOS, behind `experimental.kakaotalk`), `onboarding`, and computer-use `computer`.
- Builtin skill docs with the globals are in `BS/<name>/SKILL.md` (for example `BS/notion`, `BS/slack`, `BS/x-twitter`, `BS/youtube`, `BS/google-gmail`, `BS/google-docs`, `BS/google-sheets`, `BS/google-people`, `BS/google-accounts`, `BS/image-search`, `BS/imagegen`). There is no builtin skill folder for LinkedIn in this build.
- The REPL uses `getOrRefreshSkillCache` for per-account caches (§5.7).
- `tabBackedSkillBootstrapSemaphore` (`FB/2664`, size 2) limits how many tab-backed bootstraps run at once.
- `withGoogleSearchThrottle` (`FB/2671-esm-google_throttle.mjs`): Google search requests use concurrency 2 and at most 6 requests per 30 s window (lines 58–65). Image search uses it.

**Cookie access primitive.** `getCookiesForUrl(url, targetId?)` (`FB/1409:604–607`) sends `Network.getCookies {urls:[url]}` to the active or anchor tab's page session and returns `name=value; ...`. It is the only way connectors obtain credentials. Connectors never read the Chromium cookie store directly.

### 5.2 Authentication model (summary)

| Connector | Auth | Endpoint family | Exposed REPL global |
|---|---|---|---|
| Gmail (`FC/2665`) | Browser cookies of `mail.google.com` plus **captured sync request headers** (`X-Gmail-BTAI`) | `mail.google.com/sync/u/N/i/{bv,fd}` (internal sync RPC) | `gmail` |
| Google Docs (`FC/2668`, injected `FC/2667`) | Cookies for export; **DOM driver** in a logged-in Docs tab for editing | `docs.google.com/document/u/N/d/<id>/export?format=html|txt`; Docs DOM | `googleDocs` |
| Google Sheets (`FC/2670`) | Cookies; parses embedded bootstrap JSON; DOM for writes | `docs.google.com/spreadsheets/d/<id>/edit?gid=` (HTML) | `googleSheets` |
| Google People (`FC/2669`) | `SAPISID` cookie → `SAPISIDHASH` Authorization (Google's own web scheme) | `people-pa.clients6.google.com` gRPC-web style RPC `ListPeopleByKnownId` | `googlePeople` |
| Google accounts (`FC/2666`) | Cookies | `accounts.google.com/SignOutOptions?hl=en` (HTML) | `googleAccounts` |
| Image search (`FC/2672`) | Browser `fetch` with cookies and UA (through the browser) | `google.com/search?tbm=isch` HTML | `imageSearch` |
| LinkedIn (`FC/2674`) | Cookies `li_at` and `JSESSIONID` (CSRF token = JSESSIONID) | `linkedin.com/voyager/api/` REST and GraphQL | `linkedin` |
| X (`FC/2751`) | Cookies `auth_token` and `ct0` (CSRF) plus the public web bearer | `x.com/i/api/graphql/<queryId>/<op>` and `x.com/i/api/<path>` | `twitter` |
| YouTube (`FC/2753`) | **None** (no cookie strings in module) | `youtube.com/youtubei/v1/{search,player,next}` (InnerTube) | `youtube` |
| Notion (`FC/2689`, `2686` transport) | Cookie `token_v2` (from notion.so / notion.com / app.notion.com) | `app.notion.com/api/v3/<method>` (private API) | `notion` |
| Slack (`SD/2750`) | Cookie `d` (`xoxd-`) plus per-workspace token from the Slack web app's `localStorage` (`localConfig_v2`) | Slack Web API through `WebClient` | `slack` |
| imagegen (`FC/2673`) | Not a connector credential: uses the configured image model provider (Aside or BYOK) | provider API via `models.generateImages` | `imagegen` |
| Computer use (`cua`) | Not analysed here (computer-use slice) | | `cua` |

**No connector uses OAuth.** OAuth appears only for MCP (§6) and the LLM providers (round 1 `01` §1.3).

**Derived:** every logged-in connector is "riding the user's browser session". Revoking a connector means signing out of that site in the browser. The daemon has no connector-level credential store, except the Slack token and the Gmail header cache (§5.7).

### 5.3 Gmail (`FC/2665-esm-gmail.mjs`, 476 lines)

- Sign-in check URL `https://accounts.google.com/v3/signin/confirmidentifier?authuser=N` (line 212).
- Header capture (`#r` / `#i`, lines ~255–300): the connector opens a background tab on `https://mail.google.com/mail/u/N/`, waits up to **8 s** for a request whose URL contains `/sync/u/N/i/` and that has an `X-Gmail-BTAI` header (via CDP `Network.requestWillBeSent`), then reads cookies for the URL and closes the tab. The request headers plus the cookie are cached. Cache TTL is `HEADER_TTL_MS = 216e5` = 6 h (line 249). If the wait fails and the page is a Google sign-in URL, the error is `createGmailSignedOutError`.
- Read operations (RPC via `#c`, lines ~452–476): `POST https://mail.google.com/sync/u/N/i/<op>?hl=en&rt=r&pt=ji` with the captured headers and a JSON body.
  - `bv` = list/search (`search`, line 305–310; `getInbox` = `search('in:inbox', {offset})`, line 302–304). Page size `BV_RESULTS_PER_PAGE`; `nextOffset` returned.
  - `fd` = fetch thread (`getThread`, line 311–325), converted to Markdown with `htmlToMarkdown` unless `bodyFormat: 'raw'`.
- On HTTP 400, 401 or 403 the header cache and skill cache entry are cleared and the request is retried **once** (lines 462–470).
- Browser-driven operations: `openThreadDetailsPage` (line 326), `openComposer` (337), `openReplyComposer` (347). These open tabs and print DOM instructions (for example `page.locator('[data-tooltip*="Send"]').click()`, line 421). Sending is DOM-based.
- `downloadAttachment(uid, url, savePath)` (line 431–449): fetches with cookie, `Referer`, and `User-Agent` from the captured headers, writes the file under the session path (`resolvePath`).
- **Inferred:** the captured request headers may include `Cookie`. The code spreads them into the cache and then sets `Cookie` explicitly from the cookie jar (`si = {...ai, Cookie: oi}`, line 296), so a cookie value ends up in the cached header set. It is stored in the encrypted skill cache on desktop (§5.7), and it lives in process memory while in use.

### 5.4 Google Docs (`FC/2668-esm-google_docs.mjs`, 120 lines; `FC/2667-esm-google_docs_injected_bundle.mjs`, 1,159 lines)

- Read: `getDocumentHTML` (`/document[/u/N]/d/<id>/export?format=html`, line 29–33) and `getDocumentText` (`format=txt`, lines 34–38). Both use `#i` (lines 102–113): cookie fetch, 15 s timeout, and a check for redirect to `accounts.google.com/ServiceLogin` or `/v3/signin` (`Redirected to Google login — cookies may be expired`).
- Write: `connect(url)` opens a tab, waits up to 20 s for `.docs-texteventtarget-iframe` (lines 39–56), then installs the injected driver `window.__googleDocsDriver` (`installPageScript`, line 55–56). The driver is `GoogleDocsDriver` from `packages/google-docs-driver` (bundle line 1156). Methods: `getDocumentTitle`, `getDocumentText`, `getSelectedContent`, `insertText`, `selectAll`, `selectTextRange`, `insertHtmlContent`, `pasteFromMarkdown`, `applyDiffs`, `applyDiffsAsSuggestions(diffs, mode)`, `addComment`, `deleteSelection` (lines 63–100).
- The driver works on Docs' own DOM classes: `.docs-texteventtarget-iframe`, `.kix-canvas-tile-content`, `.docs-title-input`, `.docs-mode-switcher`, `.docs-toolbar-mode-switcher-suggesting-menu-item`, `.docs-material-colorpalette-colorswatch-custom`, and `[aria-label="Add a custom color"]` (bundle lines 327–697). This is brittle against Google UI changes. **Derived.**
- Suggestion mode toggling is done by clicking the mode switcher menu (bundle lines 549–583).

### 5.5 Google Sheets (`FC/2670-esm-google_sheets.mjs`, 1,138 lines)

- Read: `getSpreadsheetInfo`, `readSheet`, `readAllSheets` (lines 632–690). Each read fetches `https://docs.google.com/spreadsheets/d/<id>/edit?gid=<gid>` with cookies (`#r`, lines 756–771). It parses the embedded bootstrap JSON: `extractBootstrapGridId`, `extractChunkBounds`, `discoverSheets`, `extractSheetCells` (`"firstchunk":[[` marker). **Derived:** there is no public Sheets API call; the connector reads the page's embedded data.
- Write and interaction: `connect` (line 691), `writeMatrix`/`writeTsv`/`writeHtml` (723–737), `navigateToCell`, `switchSheet` (743), `setNote`, `addComment` (746–752), `readSelection`. These run JS source strings in the Sheets tab via `evaluate` (`EXTRACTOR_FN_SOURCE`, `WRITE_TSV_FN_SOURCE`, etc.), i.e. DOM-driven writes.

### 5.6 Google People, accounts and throttle

- `googlePeople.lookup(uid, knownId)` (`FC/2669`, lines 79–107): reads `SAPISID` from the `people-pa.clients6.google.com` cookies (`extractSapisid`, line 8), computes `Authorization: SAPISIDHASH <ts>_<sha1(ts + " " + SAPISID + " " + origin)>` (lines 2–5), and POSTs `application/json+protobuf` to `ListPeopleByKnownId` (line 31). The request carries a Google web API key, which is a public web key embedded in the client: `x-goog-api-key: AIzaSy…(redacted)` (`FC/2669.mjs:96`). Results cached per `(uid, id)` with `CACHE_TTL_MS` (value not traced).
- `googleAccounts.list()` (`FC/2666`, lines 27–43): fetches `SignOutOptions?hl=en` with cookies and parses signed-in accounts (`[accountId] name (email)`). This is how `uid` (the `/u/N/` index) is chosen across Google connectors.

### 5.7 Caching and persistence of connector state

- `getOrRefreshSkillCache` (`SD/2477-esm-cache_1__2.mjs`): per-account, per-skill files at `<account cache dir>/<skill>/<sha256(cacheKey)>.json.enc` (`getSkillCachePath`). Writes use `writeCacheEntry`: `encrypt(purpose, JSON)` then `writeFile(..., mode 0600)`. Locks use `proper-lockfile` with `LOCK_STALE_MS = 6e5` (10 min) and `retries: 240`.
- Encryption: `encrypt` uses the installation **data key (DK)** through `encryptWithDk` (`SD/1364-esm-dk_manager.mjs`). But `PLAINTEXT_DK = isCloudRuntime()` (same module), so **in the cloud runtime the "encrypted" cache is stored as base64 plaintext**. **Derived.**
- Who writes there: Gmail header capture (`gmail`, 6 h), Slack workspace map (`slack`, `workspace:<account>`, containing the `d` cookie and workspace tokens, `SD/2750`), and other `skill` caches.
- Persistence summary: Slack tokens and the `d` cookie are persisted (encrypted on desktop) for `CACHE_EXPIRES_MS` (value not traced). Gmail request headers including `Cookie` are persisted for 6 h (encrypted on desktop).

### 5.8 LinkedIn (`FC/2674-esm-linkedin.mjs`, 923 lines)

- Base: `https://www.linkedin.com/voyager/api/` (line 600). Cookies: `li_at` and `JSESSIONID` from `https://www.linkedin.com/` (`#f`, lines 902–911). Missing either throws `LinkedIn session cookies missing li_at or JSESSIONID`. The CSRF token is `JSESSIONID` with quotes stripped.
- Headers (`#d`, lines 862–900): `cookie`, `csrf-token`, `x-restli-protocol-version: 2.0.0`, `x-li-lang: en_US`, `accept` (`application/vnd.linkedin.normalized+json+2.1`, `application/json`, or `application/graphql`), `user-agent` (Chrome 147 macOS string, static). POST adds `content-type: application/json; charset=UTF-8`.
- Pacing: `#p` (near the end of the module) waits at least `REQUEST_MIN_INTERVAL_MS = 1000` plus random `0..REQUEST_JITTER_MS = 750` ms between requests per account (`SD/2674` constants). Auth cache: `AUTH_CACHE_EXPIRES_MS = 6e5` (10 min). On 401/403 the auth cache is invalidated.
- Read operations: `getMe`, `getProfile(vanityName)` (GraphQL `voyagerIdentityDashProfiles`, line 617–630), `searchPeople`, `searchCompanies` (638–643), `getCompany(universalName)` (644–654), `getJob` (655–661), `getUserPosts` (662–671, GraphQL `voyagerFeedDashProfileUpdates`), `getInbox`, `getConversation`, `subscribeMessages` (messaging GraphQL, lines 672–702, 730–).
- Write operations: `sendMessage` (703–729, messaging `createMessage` path; `originToken` UUID and `trackingId`), `sendInvitation` (755–766), `acceptInvitation`, `ignoreInvitation`, `withdrawInvitation` (767–782). The GraphQL `queryId` values are hard-coded in the module (Derived: they change when LinkedIn redeploys, which is a fragility).

### 5.9 X (`FC/2751-esm-x.mjs`, 628 lines)

- Auth: cookies `auth_token` (required) and `ct0` (required) from `https://x.com/` (`#…`, lines 473–479). Headers (lines 482–490): `Authorization: Bearer <public web bearer, redacted: AAAAAAAAAAAAAAAAAAAAAN…(redacted), FC/2751.mjs:167>`, `x-csrf-token: <ct0>`, `x-twitter-auth-type: OAuth2Session`, `x-twitter-active-user: yes`, `x-twitter-client-language: en`.
- Endpoints: `https://x.com/i/api/graphql/<queryId>/<operationName>` (lines 516–521; POST body `{variables, features, queryId}` or GET form), and `https://x.com/i/api/<path>` (lines 539–563).
- Query IDs are **scraped at runtime** from the x.com JavaScript bundles: the connector fetches the first 5 script URLs and extracts `queryId:"…",operationName:"…"` pairs (lines 580–616). Result cached for `QUERY_ID_TTL_MS = 864e5` (24 h). Throttle `THROTTLE_MS = 500` between calls (`#g`, lines 620–624).
- Read operations: `getMe`, `getUser`, `getTweet`, `getTweetThread`, `getTimeline`, `search`, `getUserTweets`, `getBookmarks`, `getDmInbox`, `getDmConversation`, `getNotifications`.
- Write operations: `tweet`, `reply`, `deleteTweet`, `like`/`unlike`, `retweet`/`unretweet`, `bookmark`/`unbookmark`, `follow`/`unfollow`, `sendDm`, `block`/`unblock`, `mute`/`unmute` (lines 362–433).
- **Inferred:** because the calls mimic the web app with the user's own cookies, actions appear as the user's own activity. The write set is the largest of any connector.

### 5.10 YouTube (`FC/2753-esm-youtube.mjs`, 281 lines)

- No cookies and no account (0 cookie references). Uses InnerTube: `https://www.youtube.com/youtubei/v1/<search|player|next>?key=<INNERTUBE key, redacted: AIzaSyAO_FJ2…(redacted), line 192>&prettyPrint=false`. Client version `2.20260206.01.00` for WEB (line 193). An ANDROID context (`androidSdkVersion: 36`, `createAndroidContext`, line 28) is used for `player` without the key (line 33).
- Operations: `search` (199–208), `getMetadata` (209–231, `player`), `listTranscriptLanguages` (232–238), `getTranscript` (239–262, via `player` captions, Inferred), `getComments` (263–281, `next` with continuation tokens).
- Transcript fetch of a video without captions surfaces `YoutubeTranscriptTooManyRequestError` when the response contains `g-recaptcha` (`SD/2752`).

### 5.11 Notion (`FC/2689`, `FC/2686` transport, `FC/2685` store, `FC/2682` collection, `FC/2680` block, `FC/2678` record, `FC/2679` discussion, `FC/2683` monitor, `FC/2684` space, `FC/2681` user, `FC/2677` operations)

- Auth: `token_v2` cookie found in `https://app.notion.com/`, `https://www.notion.so/`, or `https://www.notion.com/` (`FC/2689`, lines 12, 69–72). Missing → `No token_v2 cookie found — Notion session may be expired`. The client is `NotionClient({token_v2, activeUserId})`, cached per profile (`getClient`, lines 36–50). `listAccounts` calls `getSpaces` (line 53).
- Transport (`FC/2686`): base `https://app.notion.com/api/v3/` (line 10), `MAX_RETRIES = 10`, `BACKOFF_FACTOR_MS = 1000`, retryable statuses `429, 502, 503, 504` (lines 10–12). It is the **private Notion web API (v3)**, not the public API.
- RPC methods observed as string literals: `getSpaces`, `syncRecordValues` (`FC/2685:74`), `loadPageChunk` (`FC/2685:82`), `queryCollection` (`FC/2685:116`), `search`, `searchPagesWithParent`, `loadUserContent`, `saveTransactionsFanout` (writes; `submitTransaction` wrapper), `getUploadFileUrl`, `setBookmarkMetadata`, `getTasks`, `enqueueTask`, `deleteBlocks`, `getPublicSpaceData`, `getPublicPageData` (`FC/2680:333`), `getBacklinksForBlockInitial`.
- Realtime: `monitor` uses `wss`-style Primus on `https://msgstore.www.notion.so/primus/` (`FC/2683:34`) with ping/poll handling (lines 37–80).
- **Mapping of the names in the brief:** `record`, `block`, `space`, `user`, `collection`, `discussion`, `store` and `monitor` are **client-side model classes** of this private client, not separate endpoints. `record` (`FC/2678`) builds `{table, id, path, command, args}` operations (`buildOperation`, line 2) and submits them via `submitTransaction`. `block` (`FC/2680`, 871 lines) covers page content, children, property edits and delete/move. `collection` (`FC/2682`, 574 lines) covers databases: schema updates (`updateCollectionPropertySchema`, line 153–161), `queryCollection`, and property value encoding (lines 419–498). `space` (`FC/2684`) covers workspace pages and `addPage`. `user` (`FC/2681`) covers profile fields. `discussion` (`FC/2679`) covers comments. `store` (`FC/2685`, plus `store_1..3`) is a local cache of record values loaded with `syncRecordValues` and `loadPageChunk`.
- Exposed to the agent: the REPL global `notion` (`NotionRepl`): `getClient({email, workspaceName, userId})`, `listAccounts()`, `invalidateCache()` (`FC/2689`, lines 30–75). The returned client exposes `search`, `getBlock(url|id)`, `currentUser`, `currentSpace`, block/collection methods, `blockToMarkdown`, `markdownToBlockSpecs`, and `children.addFromMarkdown` (per `BS/notion/SKILL.md` lines 16–48; method existence confirmed by the class names above).
- Write semantics are transaction-based (optimistic `set`/`listAfter`/`listRemove`/`update` ops). This is the most write-capable connector in the slice.

### 5.12 Slack (`SD/2750-esm-slack_1.mjs`, minified, 7.8 KB)

- Credentials: the `d` cookie (`xoxd-…`) from `app.slack.com` (`getCookiesForUrl`; regex `d=(xoxd-…)` in the module, `No d cookie (xoxd-) found`). Per-workspace tokens come from the **Slack web client itself**: the connector opens `https://app.slack.com/client`, reads `localStorage['localConfig_v2']` in that tab (`#o` evaluate), and maps `teams[teamId].token` (`#r`). Tokens are not stored in a Slack app; they are the web client's own tokens.
- `getClient(teamId?)` returns a `WebClient` (the `import_dist$6.WebClient` in the bundle, which is `@slack/web-api`, **Inferred** from the class name and the constructor shape). It is constructed with the token, `headers: {Cookie: "d=<value>"}`, `retries: 0`, `rejectRateLimitedCalls: true` and a timeout.
- Exposed: `slack.listWorkspaces()`, `slack.getClient(teamId?)`, `slack.invalidateCache()` (`BS/slack/SKILL.md` lines 23–95). The skill says to look up methods at `docs.slack.dev/reference`, so the agent gets the **whole Slack Web API** through the client.
- Cache: the workspace map lives in the skill cache (§5.7) with `CACHE_EXPIRES_MS`.

### 5.13 Image search and imagegen

- `imageSearch.search(query, {limit, license, …})` (`FC/2672`, lines 114–150): HTML scrape of `https://www.google.com/search` with `tbm=isch`, via the browser `fetch` (cookies plus browser UA). Parses with `parseImageSearchHtml(html, {limit, licensableByFilter})`. Errors: `Google Images returned a bot challenge. Open <url> in the browser, solve it, then retry.` (`/sorry/` path), and `No usable Google Images results were extracted` when parsing finds nothing. Throttled by `withGoogleSearchThrottle`.
- `imagegen.generate({prompt, inputImages?})` (`FC/2673`, lines 1–81): validated with zod (`generateInputSchema`), reference images as path or `{data, mimeType: image/*}`, then `models.generateImages(...)` (line 32). Output images are saved in the session directory. The connector is only attached when `imageGenerationModels` is passed (`SD/2758`, `ni ? {imagegen: ni} : {}`). Provider is the configured Aside or BYOK model; no separate image vendor key is embedded.

### 5.14 Other connector observations

- `FC/1253`, `FC/1248`, `FC/1124` are the Notion store family (see §5.11). `FC/2287` (MCP content conversion) and `FC/2289` (line reader) are MCP helpers. `FC/1802-esm-content_1.mjs` (221 lines) was not read. `FC/1897-esm-apps.mjs` is an **SDK resource** (`Apps` with `Chat`), not MCP Apps, and is not a connector.
- `FC/1307-esm-flow_1.mjs` (29 lines) is a small module named `flow$1`. I did not trace its callers.
- Google throttle and the Google search throttle apply to image search only (not to Gmail or Docs).

## 6. MCP client (item 5 of the brief)

### 6.1 How users add servers (UI and tRPC)

**Observed**
- Settings UI: `AM/assets/mcps-CbW5Bjxb.js`. It uses `mcp.saveServer.mutationOptions()`, `mcp.connect.mutationOptions()`, a `connectionStatus` query with `refetchInterval` 1000 ms while the status is `connecting`, and the labels `Streamable HTTP`, `Authentication` and the transport value `streamable-http` (16 occurrences).
- Daemon tRPC router `mcpRouter` (`SD/3931-esm-routes_13.mjs`, one minified line; mounted as `mcp` in `SD/3986-esm-router.mjs`) exposes these procedures: `testConnection`, `saveServer`, `deleteServer`, `connect`, `cancel`, `connectionStatus`, `refreshTools`, `setEnabled`. `testConnection` starts a temporary `McpManager` with `startupTimeoutMs = MCP_CONNECTION_TEST_TIMEOUT_MS = 1e4` and shuts it down (10 s). `saveServer` writes `settings.mcp.servers[name]`, drops the stale inventory, disconnects the old connection, stores an optional OAuth `clientSecret` in secure storage, and disables an `auto`-auth HTTP server until the user connects (`SD/3931`).
- Server settings schema (`SD/1123-esm-schema_3.mjs`): `mcpServerNameSchema` = 1–32 characters, `[A-Za-z0-9_-]`. Two transports:
  - `stdio`: `{enabled, transport:'stdio', command (trimmed, min 1), args[], env{}}`.
  - `streamable-http`: `{enabled, transport:'streamable-http', url (must pass isSecureMcpUrl), auth}` where `auth` is `{type:'auto', clientId?}`, `{type:'none'}` or `{type:'headers', headers{}}`.
- `isSecureMcpUrl` (`SD/0416-esm-http_security.mjs`): `https:` always; `http:` only for loopback hosts.
- Legacy settings with `url` and `headers` are migrated (`normalizeMcpServerSettings`, `SD/1123`).
- Per-server status: `connect`, `connecting` (with `authorizationUrl`), `connected` with `authStatus` of `not_required`, `authorized` or `required`, `invalid_server`, `unreachable`, plus messages (`FC/2319`, lines 38–83, 141–199).

### 6.2 Transports

- **stdio** (`FC/2303-esm-stdio.mjs`, 142 lines; `StdioTransport`): spawns with `cross-spawn`. Environment: `{...process.env, ...options.env}` unless `inheritEnv === false` (line 72). **Observed:** the whole daemon environment is inherited by default. The server entry adds `PATH` from the user's login shell (`getMcpShellPath`, `SD/2317`) when `command` has no `/`. `command` may be a full command line (`parseMcpCommand`) or an absolute/`~` path (`expandHome`). Process groups are tracked and killed on exit (`killProcessTree`, `installExitHook`, `liveProcessGroups`, line ~110–140). stdout is read as line-delimited JSON-RPC (`FC/2289-esm-lines.mjs`).
- **Cloud restriction:** `MCP stdio servers are unavailable in the cloud agent host.` (`SD/2317`, `createTransport$1`). **Derived:** stdio MCP is desktop-only.
- **Streamable HTTP** (`FC/2304-esm-streamable_http.mjs`, 428 lines; `StreamableHttpTransport`): POST JSON-RPC; `Accept` for JSON and SSE; `MCP-Protocol-Version` header after initialize (line 275); captures `Mcp-Session-Id` (`captureSession`); opens a GET SSE stream after `notifications/initialized` (line 213, `startGetStream`); reconnects with backoff (`reconnectDelay`, `maxRetries`); sends `DELETE` with a 1 s timeout on close (line 238–240). Errors: `McpAuthRequiredError` (401 with `WWW-Authenticate`), `McpSessionExpiredError` (404 with session), `McpHttpError` (lines 153–170). Uses `secureMcpFetch` (HTTPS or loopback only).
- JSON-RPC client (`SD/2286-esm-client_2.mjs`, `McpClient`): methods `initialize` (protocol `2025-11-25`, client name `aside-browser`, version = daemon version), `notifications/initialized`, `ping`, `tools/list` (paged with cursor, `listAll`), `resources/list` (paged), `tools/call {name, arguments}`, and response validation (`validateInitializeResult`, `validateCallToolResult`). Default request timeout 30 s; the connect client uses `requestTimeoutMs: 1e4` (`FC/2319:168`). Pending requests carry a `cancellable` flag that is false for `initialize`, so only non-initialize requests are cancelled on abort (`SD/2286`).
- Protocol versions: `LATEST_PROTOCOL_VERSION = '2025-11-25'`, `SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', …]` (`SD/2285-esm-types_7.mjs`).
- Limits (`SD/2317-esm-manager_1.mjs`, lines 9–15): `DEFAULT_STARTUP_TIMEOUT_MS = 1e4`, `DEFAULT_TOOL_TIMEOUT_MS = 6e4`, `MCP_TOOL_LIST_TOTAL_TIMEOUT_MS = 18e4` (3 min), `MCP_TOOL_LIST_MAX_PAGES = 100`, `MCP_TOOL_LIST_MAX_TOOLS = 1000`, `MCP_AGENT_TOOL_NAME_MAX_LENGTH = 64`.

### 6.3 OAuth flow (`FC/2309-esm-flow.mjs`, `FC/2315-esm-oauth_provider.mjs`, `FC/2308-esm-discovery.mjs`, `FC/2319`)

**Observed flow.**
1. **Discovery** (`discovery`, `FC/2308`): the server's protected-resource metadata is read from `/.well-known/oauth-protected-resource[/<path>]` (lines 42–52), with the `WWW-Authenticate` `resource_metadata` parameter as a hint (`parseWwwAuthenticate`). Authorization-server metadata is tried at `/.well-known/oauth-authorization-server[/path]` and `/.well-known/openid-configuration[/path]` (lines 62–65). Requests use `MCP-Protocol-Version` `2025-11-25` (line 38).
2. **Client identity** (`flow`, lines 102–110 and 178–190): if the user gave a `clientId`, it is used. Otherwise **dynamic client registration** (`registerClient`, `POST registration_endpoint`, lines 102–126) with `client_name: "Aside Browser"`, `redirect_uris: [<daemon>/mcp/oauth/callback]`, `grant_types: [authorization_code, refresh_token]`, `response_types: [code]`, `application_type` derived from the redirect host. A `clientMetadataDocument` (client ID metadata document) branch exists in the flow (line 178), but `McpOAuthProvider` does not implement it (grep of the daemon finds no other definition). **Derived:** CIMD is supported by the flow code but not wired.
3. **Authorization request** (`startAuthorization`, lines 56–74): `response_type=code`, `client_id`, `redirect_uri`, `state`, `code_challenge` with `code_challenge_method=S256` (PKCE; the server must advertise `S256`, line 57–58), `scope` (from the 401 challenge, the resource metadata, or client metadata; `offline_access` adds `prompt=consent`), and `resource` (RFC 8707 resource indicator, the MCP server URL).
4. **Redirect**: `McpOAuthProvider.redirectUrl` = `<DAEMON_BASE_URL>/mcp/oauth/callback` (`FC/2315:147–148`). The authorization URL is returned to the UI as `connecting.authorizationUrl` (`FC/2319:83`), and the UI opens it. The callback route `GET /mcp/oauth/callback?state&code&error&iss` (`SD/4003-esm-http_routes_5.mjs`, `createMcpHttpRouter`) calls `finishMcpOAuthFlow` and shows an HTML page (success, cancelled, or failed). The route is public in the daemon auth list (`SD/1366`).
5. **Flow state**: in-memory `flows` map keyed by `state` with a **10-minute TTL** (`OAUTH_FLOW_TTL_MS = 6e5`, `FC/2319:76, 286`). Requests to the authorization server use a 60 s timeout (`OAUTH_REQUEST_TIMEOUT_MS = 6e4`, line 287) and the HTTPS-or-loopback guard (`secureOAuthFetch`).
6. **Token exchange** (`exchangeAuthorizationCode`, lines ~120–160): `POST token_endpoint` with `grant_type=authorization_code`, `code`, `code_verifier`, `redirect_uri` (must equal the authorization request's). Client auth method chosen by `selectClientAuthMethod` (`client_secret_basic` via `Authorization: Basic` or `client_secret_post`; line 42). Refresh via `refreshAuthorization`.
7. **Step-up**: `insufficient_scope` responses trigger a new authorization with the union scope (`stepUpScope`, lines ~270–290).
8. **Storage**: `McpOAuthProvider` (`FC/2315`) stores client information, tokens, PKCE verifier and `state` under keys `mcp:<accountId>:<serverName>` (lines 19–21) in the **secure storage** (`readSecureStorageItem`/`updateCredential`, lines 35–90). Secure storage uses the native helper (`secure-save`, `secure-read`, `secure-clear`) on **macOS and Windows** only (`SD/1358-esm-secure_storage.mjs`; on other platforms it throws `Secure storage is not supported on platform …`). Credential indexes and a pending-cleanup list keep deletes reliable (`listPendingMcpCredentialCleanup`, `markMcpCredentialCleanupPending`).
9. **Cancel and expiry**: `cancelMcpConnection`, `expireFlow` (clears the timer and the flow entry, `FC/2319:58–60`).

**Auth modes.** `auto` = the flow above (for `streamable-http` only). `none` = no auth. `headers` = static headers stored in server settings (`auth.headers`), sent on every request (`SD/3931` `ti=Xn.auth.type==='headers'?Xn.auth.headers`; `SD/2317` `createTransport$1`). **Observed:** static header values are part of the settings record, so they are not in secure storage. Storage location of the settings file is in round 1 `02` §5 and not re-traced.

**Observed: `env` for stdio** is also stored in plain settings (`env: record(string, string)` in the schema).

### 6.4 Tool exposure to the agent

- Each enabled server's tools become agent tools named `mcp__<server>__<tool>` with characters outside `[A-Za-z0-9_-]` replaced by `_` (`getAgentToolName`, `SD/2317` line 7). If the name exceeds 64 characters it is cut and suffixed with a SHA-256 hash (lines 7–8).
- The tool description comes from the MCP `description`. Parameters are the MCP `inputSchema` (used as an `Unsafe(...)` schema in `createMcpAgentTools`, `SD/2317` line 6).
- Results: `callTool` → `mcpResultToAgentContent` (`SD/2317` line 8): text, image (passed through `resizeImage`, §4.3), audio (replaced by `[audio <mime> omitted]`), `resource_link` (text `name: uri`), `resource` (text). Errors: `isError` results are passed back with `isError: true` (lines 6–7 of `SD/2317`).
- **Derived:** the agent sees MCP output after `guardUntrustedToolResultForLlm` (`SD/2331-esm-untrusted_tool_output.mjs`, applied in message conversion `SD/2332`) unless the model is a small tier (`SMALL_MODEL_TIER_PATTERN = /(?:^|-)(?:mini|nano|haiku)(?:-|$)/`). The guard neutralizes role-control syntax and citation delimiters in the output. Its application to MCP results is **Derived** from the tool-result path, but `mcpResultToAgentContent` itself does not call the neutralizer (grep: 0 hits in `SD/2317`).
- Permissions: tool rules match names with globs (`tool: string` with `mcp__*` as the documented example, `SD/0418-esm-types_22.mjs`). So a user can allow or deny `mcp__<server>__*` with the permission engine described in round 1 `02` §3.
- Per-server inventory cache: `cachedMcpToolSchema` and `mcpToolInventorySchema {tools, refreshedAt}` in settings (`SD/1123`). `toolInventoryMigrationVersion` (0 or 1) handles a legacy shape (`mcpSettingsSchema`). `refreshTools` re-lists.

## 7. Ad and tracker handling in the daemon (item 6)

- `FB/1390-esm-tracking_params.mjs` is **not** a blocker. It removes known tracking query parameters from URLs before they are stored or shown:
  - `TRACKING_PARAMS` (lines ~8–28): `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `gclid`, `gclsrc`, `fbclid`, `mc_cid`, `mc_eid`, `msclkid`, `twclid`, `li_fat_id`, `_ga`, `_gl`, `_t`, `_ts`, `_nc`.
  - `GOOGLE_SEARCH_PARAMS` (only on `google.*/search`): `sca_esv`, `sxsrf`, `gs_lp`, `gs_lcp`, `gs_lcrp`, `gs_ssp`, `sclient`, `uact`, `ved`, `oq`, `aqs`, `sourceid`, `ei`, `biw`, `bih`.
  - `stripTrackingParams(url)` returns the URL unchanged if nothing matched (lines 1–22).
  - Callers: browser history import (`SD/2257-esm-history_extract.mjs`, after `scrubAuthParams`) and context capture (`SD/2773-esm-record_capture.mjs`, `scrubUrl`, which also runs `scrubAuthParams` and `redactText`). **Observed.**
- The daemon does not block requests, scripts or network calls. `network.access` and `browser.access` are permission hooks (round 1 `02` §3), not ad filters.
- Ad and tracker blocking is in the C++ layer (`asideAdblock` extension API, round 1 `03` §3.1 and the Chromium fork). Not analysed here, per the brief.

## 8. Providers and third-party dependencies (visible versions and names)

| Dependency | Where | Version or evidence |
|---|---|---|
| MCP protocol | `SD/2285` | `2025-11-25` (latest), `2025-06-18`, others listed |
| `@silvia-odwyer/photon-node` (photon-rs) | `FB/3688`, `FB/2311` | WASM `photon_rs_bg.wasm`; version not visible in these modules |
| `quickjs-emscripten` + `@jitl/quickjs-wasmfile-release-sync` | `SD/3779`, `SD/3776` | REPL sandbox (QuickJS WASM) |
| `@slack/web-api` (inferred) | `SD/2750` (`WebClient`) | Inferred from the class name and option shape |
| `debug` npm package | `FB/2012` | browser entry, version not visible |
| `cross-spawn` | `FC/2303` (`import_cross_spawn`); `spawnCommand` helper in `SD/0043-esm-process.mjs` | version not visible |
| `proper-lockfile` | `SD/2477`, `SD/1385` | version not visible |
| `emittery` | `FB/1403`, `SD/1384` | version not visible |
| `zod` | throughout (`FB/1378`, `FC/2673`) | v4-style `object$1`, `literal$1` names |
| `ffmpeg` (external, bare command) | `FB/1402` | not bundled; user PATH |
| `dayjs` | `FB/1383` | bundled |
| `@posthog` client (analytics) | `SD/0392` | PostHog client, `isBlockedUA` for bot pageviews |
| Chrome UA strings (static) | `FB/1409` (Chrome 148), `FC/2674` (Chrome 147), `FC/2668`/`FC/2669` (macOS Chrome) | static, not rotated |
| Google web API key (public) | `FC/2669:96` | `AIzaSy…(redacted)` |
| InnerTube key (public) | `FC/2753:192` | `AIzaSy…(redacted)` |
| X public web bearer | `FC/2751:167` | `AAAAAAAAAAAAAAAAAAAAAN…(redacted)` |

Providers for LLM calls (vision for CAPTCHA, image generation) are the user's configured models (round 1 `01`).

## 9. Backend and network endpoints in this slice

| Host | Path / purpose | Auth | Source |
|---|---|---|---|
| `localhost:45103` (Chromium) | `GET /json/challenge`, `POST /json/auth/session`, `GET /json/version`, `GET /json/list`, `ws …/devtools` | signed challenge → `AsideSessionToken` | `FB/1383`, `SD/1384` |
| `127.0.0.1:21420` (daemon) | `/extension-bridge/extension` (WS), `/extension-bridge/command`, `/extension-bridge/` (status) | daemon token (`aside.daemon.auth.*` subprotocol or `AsideDaemonSessionToken`), loopback only | `FB/1379`, `SD/4011`, `SD/1366` |
| `127.0.0.1:21420` (daemon) | `/mcp/oauth/callback` | public path, state-checked | `SD/4003` |
| `api.aside.com` (cloud) | `PUT /drive/cookies` (cookie snapshot, only with sync on) | Aside API auth | `SD/2235-esm-client_3.mjs` (`putRemoteCookies`) |
| `mail.google.com` | `/sync/u/N/i/{bv,fd,…}?hl=en&rt=r&pt=ji` (POST), `/mail/u/N/` (tab) | cookies + captured headers | `FC/2665` |
| `docs.google.com` | `/document[/u/N]/d/<id>/export?format=html|txt`; `/spreadsheets/d/<id>/edit?gid=` | cookies | `FC/2668`, `FC/2670` |
| `accounts.google.com` | `/SignOutOptions?hl=en`; `/v3/signin/confirmidentifier?authuser=` (sign-in check) | cookies | `FC/2666`, `FC/2665` |
| `people-pa.clients6.google.com` | `…InternalPeopleMinimalService/ListPeopleByKnownId` | `SAPISIDHASH` + SAPISID cookie | `FC/2669` |
| `www.google.com` | `/search?tbm=isch` | cookies, browser UA | `FC/2672` |
| `www.linkedin.com` | `/voyager/api/…` (REST, GraphQL, messaging GraphQL) | `li_at`, `JSESSIONID`, `csrf-token` | `FC/2674` |
| `x.com` | `/i/api/graphql/<queryId>/<op>`, `/i/api/<path>`; bundle scraping for query IDs | `auth_token`, `ct0`, public bearer | `FC/2751` |
| `www.youtube.com` | `/youtubei/v1/{search,player,next}` | InnerTube key, no cookies | `FC/2753` |
| `app.notion.com` | `/api/v3/<method>` | `token_v2` cookie | `FC/2686`, `FC/2689` |
| `msgstore.www.notion.so` | `/primus/` (realtime) | token cookies | `FC/2683:34` |
| `app.slack.com` | `/client` (tab), cookie `d` | `d` cookie + web-client token | `SD/2750` |
| `<MCP server>` | streamable-http URL (https, or loopback http) | `auto` OAuth, `none`, or static headers | `FC/2304`, `FC/2319` |
| `<AS of MCP server>` | `/.well-known/*`, `token_endpoint`, `registration_endpoint`, `authorization_endpoint` | HTTPS or loopback | `FC/2308`, `FC/2309` |

## 10. Corrections to round 1, open questions and unknowns

### 10.1 Corrections and clarifications

1. **Round 1 described a "browser tool" with about 40 tools and a REPL.** In this build the browser is reached only through the `repl` tool (JS in a QuickJS sandbox). There is no per-action `browser` tool and no action enum. Round 1's "browser REPL" statement is right, but "browser tool" in the brief is not a separate schema (§3.6).
2. **`FB/2012-cjs-browser__2.mjs` is the `debug` npm package browser entry**, not an Aside browser module, and `FB/1410 browser_v3` is only an import barrel (§3.6).
3. **`bot_detection` is not anti-bot.** It is PostHog's crawler-UA classifier for analytics `$bot_pageview` (§3.9). Round 1 did not claim otherwise, but the module name suggests evasion.
4. **`user_agent_utils` is empty** (§3.9). There is no UA spoofing module.
5. **`captcha_solver` is not a CAPTCHA service integration.** It is fixed-geometry clicks/drags, Photon crop, and OCR by the user's configured vision model. The skill text names reCAPTCHA, Turnstile and hCaptcha, but no vendor code exists (§4.2).
6. **`tracking_params` is not an ad blocker.** It strips UTM and click-ID parameters from URLs in history import and context capture (§7). Round 1 did not claim blocking, but the name could mislead.
7. **`harden_surface` freezes the REPL API**; it does not harden web pages (§3.8).
8. **Round 1 said the daemon authenticates to CDP "the same way" as the daemon** (`02` §4). Confirmed: `/json/challenge` → native signature → `/json/auth/session` (§3.1). The CDP token type is `AsideSessionToken` (not `AsideDaemonSessionToken`).
9. **Extension bridge auth:** round 1 did not state the mechanism. It is the `aside.daemon.auth.<token>` WebSocket subprotocol, after `GET /auth/daemon/verify` (§3.3).
10. **Round 1 said MCP tool names and CLI MCP were not in the daemon.** The daemon does contain a full MCP **client** (for user-added MCP servers) with `mcp__<server>__<tool>` naming. The `aside mcp` server (CLI) is still not in this slice.
11. **Cookie sync exists** and can upload a cookie snapshot of the browser to `PUT api.aside.com/drive/cookies` every hour when `experimental.sync` is on in cloud mode (`SD/2261` `COOKIE_POLL_MS = 36e5`, `SD/2240` `syncCookies`, `SD/2238` exclusions, `SD/2242` gate, `SD/1123` schema default `false`). Google and YouTube cookies are excluded; LinkedIn, X, Notion, Slack and other cookies are **not** excluded by that regex (§9 and §5.2 list the sites). Round 1 `02` §6 did not mention this.

### 10.2 Open questions

- **Extension bridge WebSocket vs daemon middleware:** resolved for the extension (subprotocol auth, §3.3). Not resolved: whether a non-extension local process can connect to `/extension-bridge/extension` if it has the token. Inferred: yes, if it has an installation-derived session token.
- **CDP port protection:** the signed challenge is client-side (daemon). Whether the Chromium fork requires the `Authorization` header on every CDP method, or only on `/json/*`, is **Unknown** (fork side not traced here).
- **MCP OAuth clientMetadataDocument (CIMD):** the flow supports it, the provider does not use it (§6.3). Unknown whether it is planned.
- **Gmail captured headers:** the cache holds request headers that include `Cookie` (§5.3). Whether those headers are redacted before any log or evidence output was not traced.
- **Interactive snapshot redaction:** only capture mode is redacted (§3.7). Whether agent snapshots that can contain passwords or card numbers are redacted elsewhere is **Unknown**.
- **MCP tool output guard:** `guardUntrustedToolResultForLlm` applies to all non-small-model tool results (Derived). The MCP path is not separately exempted. Whether the guard covers the entire MCP result text is **Inferred** only.
- **`isStableAiTabViewport`:** predicate not traced (§4.4).
- **`ffmpeg` availability:** the video feature needs a PATH `ffmpeg`. **Unknown** whether the app checks for it or whether any installer provides it (not traced).

### 10.3 Unknowns I did not resolve

- Success rate and real-world behaviour of each connector. None of this was run (static only, by rule).
- Exact Notion, LinkedIn, X, Gmail, Slack operation list at the REPL level beyond the names above (the SKILL docs were read for Notion, Slack, X only).
- Whether `CACHE_TTL_MS` (Google People), `CACHE_EXPIRES_MS` (Notion, Slack) have the values I assumed. I did not read those constants.
- Which Chromium build the CDP calls target (Chromium version is in round 1 `01`/`05`).
- The `kakaotalk` and `onboarding` REPL extensions, and `cua`. Out of scope.

### 10.4 Evidence index for the most important new findings

1. No browser action enum; `repl` only. `SD/3805-esm-toolset.mjs`, `SD/3795-esm-repl.mjs`, `SD/1323-esm-tool_descriptions.mjs` (icon only).
2. Signed CDP session: `FB/1383-esm-aside_secure_auth.mjs` (challenge lines 62–78, 17, 36–44).
3. Extension bridge: `FB/1379-esm-extension_bridge_server.mjs` (lines 89–135, 183–253), `pretty/agentmgr-background.js:7790–7794`, `SD/1366` (`aside.daemon.auth.` prefix), `SD/4011` (mount).
4. CAPTCHA: `FB/3689-esm-captcha_solver.mjs` (`readText`, `#i`, geometry constants), `BS/captcha-solver/SKILL.md`.
5. Capture redaction rule set: `FB/1386-esm-aside_world_bundle.mjs` ~560–810.
6. Snapshot size and diff: `FB/1409-esm-browser.mjs:79–82, 541–560`; `FB/1404-esm-diff.mjs`.
7. Connector auth is browser-cookie riding, no OAuth: §5.2 table.
8. Gmail header capture and 6 h cache: `FC/2665-esm-gmail.mjs:249, 255–300, 449–476`.
9. Notion is the private v3 API at `app.notion.com/api/v3/` with `token_v2`: `FC/2686:10`, `FC/2689:12, 69–72`.
10. MCP is a full client with DCR + PKCE, callback at `/mcp/oauth/callback`, tokens in macOS/Windows secure storage: `FC/2309`, `FC/2315:147–154, 19–21`, `SD/1358`, `SD/4003`.
11. stdio MCP inherits the full daemon environment and is blocked on cloud: `FC/2303:72–75`, `SD/2317` (`createTransport$1`).
12. Cookie snapshot upload gate and hourly cadence: `SD/2261`, `SD/2240`, `SD/2235`, `SD/1123`.
13. Skill cache is encrypted only on desktop (`PLAINTEXT_DK = isCloudRuntime()`): `SD/1364`, `SD/2477`.
14. Video needs a bare `ffmpeg`: `FB/1402` (spawn at ~line 65).
15. Viewport default 1440×900 and minimum 960×540: `SD/1393`, `FB/1409`.

---

*Report written as a static dossier. No Aside binary, script, addon or bundle was executed, loaded or required. No network calls were made. No account was signed in to. All secrets are described by kind and location only.*
