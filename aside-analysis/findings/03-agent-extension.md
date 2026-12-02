# 03 - The "Aside Browsing Agent" component extension (AsideAgentManager)

Scope: `$V/Libraries/AsideAgentManager` (MV3, name "Aside Browsing Agent", version 1.26.1124.1745, extension id `fjdhphbdlfjogobdofoaagnlnkoibdge`).
Static analysis only. Nothing was executed. Claims are marked CONFIRMED (code seen) or INFERRED.

Path shorthands used below:
- `BG` = `$S/pretty/pp-agentmgr-background.js` (pretty-printed `background.js`, line numbers are for this file)
- `PA/` = `$S/pretty/agentmgr/` (my pretty-prints of `content/content.js`, `lasso-recovery.js`, `react-grab-bridge.js`, `tab-preview-player.js`, `translate-frame.js`, `remix.js`; plus `assets/` for pretty-printed UI chunks, plus `framework-strings.txt` = `strings -a` of the Chromium fork binary)
- `DM` = `$S/pretty/pp-daemon-main.mjs` (daemon, used only to close the loop on what the extension talks to)
- `EXT` = the extension directory itself (manifest, html, raw assets)
- REA: parent analysis record `ev_ef2a7ba21d4f212fec496640d3f3221840d1bb967fa0b77d24a09f474ab03661` (analyze_javascript_application over the whole extension; 872 files, 860 parsed JS, 0 parse failures, 611 tRPC-style endpoint nodes, 25 route strings). Summary view: `ev_ece30efbb2b52e9e1004ed9e4055fb9173910d32ce6e157a4d2d61dcc8cc124b`. Bundle: `$S/rea/agentmgr-js.evidence.json`.

## Summary

The extension is mostly a thin front-end and a bridge. It is not the agent.

1. The agent loop, the CDP automation, the accessibility snapshot, click/type/scroll execution, screenshots, and the CAPTCHA solver all live in the local Node daemon (`Aside Daemon`), not in the extension. The extension talks to the daemon over loopback: HTTP/tRPC on `http://127.0.0.1:21420/trpc`, plus one WebSocket at `/extension-bridge/extension`. CONFIRMED (BG:10372, BG:10781, BG:14541).
2. Although the manifest requests the `debugger` permission, the extension never attaches the debugger. It only calls `chrome.debugger.getTargets()` (11 call sites, zero `attach`/`sendCommand`) to translate Chrome `tabId` into CDP `targetId`. The daemon then drives pages over a separate CDP endpoint, default `localhost:45103` (`ASIDE_BROWSER_CDP_HOST`). CONFIRMED (BG:11080, BG:14042, DM:67915, DM:129369).
3. The extension is the daemon's "hands inside the browser UI": open/close/group tabs ("Agent Tabs" tab group), create background agent tabs, history search, notifications and sounds (offscreen document), downloads watching, third-party-cookie setting, Apple Passwords native helper, password-manager autofill relay to the sibling Vault extension, and a whitelisted `chrome.*` API passthrough (`Aside.callExtensionMV3Api`). CONFIRMED (BG:14245 to 14540).
4. The rest is UI: a React 19 SPA (side panel, full-page `main.html`, new tab override, minipopup, account-password page) plus smaller iframes (tabsearch, capture toolbar, selection popup, translate status) injected into pages from content scripts.
5. Private Chromium APIs (`chrome.asideAccount`, `chrome.asideNotification`, `chrome.asideMiniPopup`, `chrome.asideOmnibox`, `chrome.asideAdblock`, `chrome.asideBrowserImport`, `chrome.asideBrowserPreferences`, `<webview>.attachTab` via `asideWebView`) are compiled into the Chromium fork. The extension manifest grants them via `at.studio.Aside.*` permission names. The one on the critical path is `chrome.asideAccount.signDaemonAuthChallenge`, which is how the extension authenticates to the daemon with a browser-held key. CONFIRMED.
6. `https://api.anthropic.com/*` in `host_permissions` is not used by any code in the extension (the string appears only in `manifest.json`). It is also redundant with `<all_urls>`. See section 3.5.
7. "Doesn't get blocked" is a product of three things, not of an evasion library in the extension: the agent drives the user's real logged-in Chromium profile; Chromium internals were patched ("same technique used by Browserbase and Browser Use", per Aside's own blog; binary has `AsideAiTabsViewport`, `setAiTabsMetadata`); and the daemon ships an LLM-vision CAPTCHA helper. No fingerprint-spoofing code was found in the extension. See section 1.7.
8. Sensitive-action confirmation has two different mechanisms with different strength: (a) a hard, code-enforced `approval` suspension for filesystem/network/browser/computer scopes, and (b) "Final confirm", which is a system-prompt rule telling the model to call `request_action_confirmation` before send/pay/delete/submit. (b) is behavioural (model-enforced), not a deterministic gate. See section 4.
9. Libraries: React 19.3.1, TanStack-style router (`$userId` file routes, `useRouterState`), tRPC v11 client with TanStack Query, Base UI, Sonner, Streamdown + Shiki + KaTeX + Mermaid (with ELK/dagre/cytoscape/chevrotain/langium) for rendering, zod, openpgp.js (password import), and PostHog only as a source-map/error-tracking marker plus daemon-side analytics. "Crisp" in the folder is a sound-effect pack licence, not Crisp chat. See section 5.

---

## 1. How the agent perceives and acts on pages

### 1.1 Division of labour (CONFIRMED)

| Layer | Where | Does what |
|---|---|---|
| Agent loop, tools, REPL (Playwright-style `page.*`), snapshot generation, CAPTCHA helper | daemon `DM` | Calls the LLM, issues CDP commands to the browser |
| tabId <-> CDP targetId glue, Agent Tabs group, background tab creation, history/downloads/notifications | extension `BG` | Executes commands the daemon sends over the extension-bridge WebSocket |
| In-page UI (selection popup, lasso, capture toolbar, translate toast) | extension content scripts | Human-facing helpers, not agent perception |
| Live view of an agent tab | extension `tab-preview-player` | `tabCapture` video stream into a `<video>` |

Aside's own blog explains the design: "Aside is a coding agent... our core tool is a JS REPL, built on Playwright's syntax"; "Playwright -> Asidewright... each API is an opinionated, thin wrapper around CDP methods. No injected scripts, middle layers"; "CDP or raw DOM is a poor choice for browser control... That is why we use a customized a11y tree instead" (`$S/site/text/blog_how-we-built-the-sota-browser-agent-that-outperforms-fable.txt`). The daemon source matches: deprecation messages say "`page.$()` is deprecated in Asidewright - use `page.locator(selector).first()` instead" (DM:138159).

Note one nuance versus the blog: the blog says "no injected scripts", but the daemon does inject an isolated-world bundle for the accessibility snapshot (below). Treat the blog line as marketing shorthand.

### 1.2 The extension never attaches the debugger (CONFIRMED)

- Manifest permission: `"debugger"` (`EXT/manifest.json`, permissions list).
- Actual use: only `chrome.debugger.getTargets()`, e.g. `BG:11080` (capture), `BG:14042` `De(targetId)` resolves a targetId to a `tabId` with retries `[0,50,100,200,400]` ms and checks incognito mode matches; `BG:12872` and `BG:12879` do the reverse `tabId -> targetId`.
- Why this is enough: `getTargets()` returns `{id, tabId, type, url}` for every DevTools target. `id` equals the CDP `targetId` that the daemon uses over its own connection. The extension keeps a `tabId -> targetId` map (`BG:17392` region) and uses it to attach each session's tabs (`L.sessions.tabs.resolveByTarget`, `BG:17136`, `BG:17389`) and to keep `session.activeTabTargetId` in sync with the user's active tab (`BG:17441 LS()` and `L.sessions.update.mutate`).
- Consequence for "debugger bar": since the extension does not attach, Chrome's "Aside is debugging this browser" infobar is not triggered by the extension. INFERRED: the daemon's CDP endpoint is a Chromium-fork remote-debugging port reached at `http://localhost:45103/json/version` then WebSocket (DM:129369 `webSocketDebuggerUrl`, DM:129499 `cdpUrl ?? http://${ASIDE_BROWSER_CDP_HOST}`, DM:67915).

### 1.3 Perception: the ARIA/accessibility snapshot

CONFIRMED in the daemon (the extension has only a vestigial stub, see below).

- Source modules embedded in the daemon bundle: `src/browser-v3/injected/aria-snapshot/{utils,accname,capture-redaction,generate-accessibility-tree}.ts` and `src/browser-v3/injected/aside-world.ts` (DM:129968, 130316, 130526, 130669, 131325).
- Injection: at attach the daemon calls `Page.addScriptToEvaluateOnNewDocument` with `{source: BUNDLE$1, worldName: ISOLATED_WORLD_NAME, runImmediately: true}` (DM:131868), plus a console interceptor script. It also uses `Emulation.setFocusEmulationEnabled` (DM:131833) so background tabs behave as focused.
- Algorithm (DM:130669 onward, 131325 onward): walk the DOM, compute ARIA role (`getRole`) and accessible name (`accname.ts`), prune intermediate elements, and assign stable ref ids (`e12`, `f2e5` for iframe-prefixed refs). A registry maps ref -> Element; `deref()` re-finds an element by role+name+nth when a ref went stale (DM:131393 area), and `RefStaleError` says "Take a new snapshot and retry" (DM:132516). Options include `selector`, `refId`, `interactive`, `showHidden`, `maxDepth`, and a `capture` mode for passive memory capture.
- Blog claims: tree is "70% smaller" than agent-browser and includes "focus state, iframe ID, and clickable state".
- Redaction on the capture path (not the interactive path): `capture-redaction.ts` replaces values with `[redacted:capture]` for `type=password|tel`, `autocomplete` tokens `current-password|new-password|one-time-code|cc-*`, labels like cvv/otp/pin/ssn, JWTs, AWS keys, `sk-`/`ghp_` style keys, Slack tokens, private-key blocks, OTP-like digits, and Luhn-valid card numbers (DM:130526 to 130660). The interactive path substitutes `USER_PASSWORD_REDACTED = "[redacted]"` (DM:130690).
- Screenshots as fallback: `Page.captureScreenshot` (DM:138418) with a `maxScreenshotSide = 1440` (DM:396462) and a computer-use mode ("Fallback: Computer Use with screenshots", blog).

Extension-side stub: `EXT/aria-snapshot-fallback.js` (and a copy under the same name) looks up a web-accessible resource matching `assets/injected.ts-[^.]+.js` and `import()`s it. That asset does not exist in `assets/` (no `injected.ts-*.js`), and the file is not listed in `manifest.json` `content_scripts`. CONFIRMED dead code in this build; it shows that an earlier extension-side injected ARIA snapshot existed and was moved into the daemon (INFERRED).

### 1.4 Action execution (daemon, CONFIRMED)

- Click: `ensurePointerActionable` computes a hit point, `Input.dispatchMouseEvent` mouseMoved -> mousePressed -> mouseReleased with `clickCount` for dblclick and modifier masks (DM:134195 to 134235). Checkbox/radio/combobox and "obscured" cases fall back to a DOM-level click (`domClickTarget`, DM:134160 to 134180) and re-verify the checked state. So it is CDP-native input with DOM fallbacks, not synthetic `element.click()` by default.
- Type: `Input.insertText` for text and `Input.dispatchKeyEvent` for keys (DM:133095, 133110, 133144, 134063), `DOM.scrollIntoViewIfNeeded` before actions (DM:134013, 134669).
- Scroll: `Input.dispatchMouseEvent` type `mouseWheel` (DM:136613).
- Files and dialogs: `DOM.setFileInputFiles` (DM:134918), `Page.setInterceptFileChooserDialog` (DM:137836), `Page.handleJavaScriptDialog` (DM:129901), `Page.printToPDF` (DM:138592).
- Live video: `Page.startScreencast`/`screencastFrame` (DM:137283).
- Access policy hooks: every browser op calls `ensureAccess("read"|"modify", url)` before acting (DM:137884, 137888, 137956); this is what produces the "Read/Modify/Download from browser" permission prompt (section 4).
- Viewport: background agent tabs are pinned to 1440x900 (`AI_TAB_STABLE_VIEWPORT = {width:1440,height:900}`, DM:132526, used at DM:137266, 139363, 140072) via `Emulation.setDeviceMetricsOverride` (DM:138491). The blog says this is done by a Blink patch so the real tab renders at 1440x900 regardless of window size; the binary has `AsideAiTabsViewport` (framework-strings). The UI also renders action previews with `aspect-1440/900` (PA/assets/action-confirmation-artifact-K9b8YmmF.js:~38).

### 1.5 Extension-side browser hands (the bridge)

CONFIRMED. A class (`Rw`, BG:14630 area) connects a WebSocket to `ws://127.0.0.1:21420/extension-bridge/extension` (BG:14541), sends `{method:"register", connectionId, route:{accountId, profileId, browserMode}}`, receives `registered`, then handles command messages `{method:"..."}`; `ping/pong` is supported. Reconnect backoff `[0,250,750,1500,3000]` ms, an `alarms` keepalive named `extension-bridge:keepalive` (BG:14853), and replacement semantics (close code 1012 "replaced by newer connection"). Commands are routed per Chromium profile and normal/incognito mode; a mismatched route is rejected.

Complete command list (BG:14245 to 14540, via `Pw`/`switch`):

| Method | What it does |
|---|---|
| `Aside.listTabs` | `tabs.query` + `debugger.getTargets` join; hides `chrome://` and other extensions' pages; groups |
| `Aside.ownsTarget` | does this browser instance own this targetId |
| `Aside.openProfileUrl`, `Aside.resolveBindingWindow` | window selection ("last focused normal window", else single window, else ambiguous error) |
| `Aside.createAgentTab` | `chrome.tabs.create({active:false, ...})`, then add to tab group titled **"Agent Tabs"** (`hr`, BG:12822), return `{tabId, targetId}` |
| `Aside.ensureTabInAiTabsGroup`, `Aside.clearAiTabsGroup` | group maintenance; clear closes group tabs except `keepTargetIds` |
| `Aside.controlTab` | open (reuse by targetId, then by normalized URL, else create) or close a tab |
| `Aside.searchHistory` | `chrome.history.search` |
| `Aside.waitForDownload` | polls `chrome.downloads.search` until a matching file is `complete` and returns its absolute path |
| `Aside.showNotification`, `Aside.playNotificationSound` | offscreen doc `notification.html` (reasons `WORKERS`, `AUDIO_PLAYBACK`), click-path routing back to the side panel |
| `Aside.grantNotificationPermission`, `Aside.revokeNotificationPermission` | `chrome.asideNotification.requestPermission(tabId)` / `revokePermission(origin)` (private API) |
| `Aside.getThirdPartyCookies`, `Aside.setThirdPartyCookies` | `chrome.privacy.websites.thirdPartyCookiesAllowed` |
| `Aside.getProfileNames` | `chrome.asideAccount.getProfiles()` |
| `Aside.pickDirectory` | native directory picker via the minipopup host |
| `Aside.callExtensionMV3Api` | generic passthrough, gated by a whitelist `ey` (BG:11522): bookmarks (including create/remove/removeTree), downloads (download/cancel/erase/pause/resume), history (addUrl/deleteRange/deleteUrl), plus read-only tabs/windows/tabGroups/topSites/runtime.getManifest. A second list `Xv`/`GS` (BG:11493, exported) names tab/window mutators but is not what `bw()` enforces (BG:13955, `fc(e)` checks only `ey`). |
| `Aside.performPasswordManagerAutofill`, `Aside.fillPasswordManagerTotpCode`, `Aside.scanPasswordManagerTotpQr`, `Aside.createPasswordManagerGeneratedPasswordRef`, `...fill/resolve/clearGeneratedPasswordRef(s)` | relay to the sibling Vault extension via `chrome.runtime.sendMessage("clcdgiameigmljcbkkcbjiljinmfkncl", {command: ...})` (BG:14102, command names `performAutofill`, `fillGeneratedPasswordRef`, ...) |
| `Aside.applePasswords.*` (`capabilities`, `requestAuth`, `verifyAuth`, `listLogins`, `getPasswords`, `saveLogin`, `getOtps`) | native messaging to `com.apple.passwordmanager` (section 3.3) |

Credential isolation note (matches the marketing claim "credentials go to websites, not the agent"): the autofill command carries only `{tabId, itemId, pwmAccountId, agentSessionId}` (BG:14505). The secret is resolved inside the Vault extension and typed into the page. The agent only references items by id and, for generated passwords, by `refId` (`generated-password-ref` schema, BG:11640 area). CONFIRMED at the extension boundary; what the daemon returns to the model is not in this scope.

### 1.6 The in-page content scripts and helper bundles (human-facing)

Manifest `content_scripts` (CONFIRMED):
- `content/content.js` on `<all_urls>`, `document_idle`, isolated world (351 KB, bundles zod, a hotkey library, and the UI logic below).
- `content/google-docs-selection-bridge.js` on `https://docs.google.com/document/*`, `world: MAIN`. It listens for `aside:google-docs-selection-request` / `...set-selection-request` CustomEvents and reads Google's internal `window._docs_annotate_getAnnotatedText()` to get/set the text selection and caret rect (PA/google-docs-selection-bridge.js:~30). This is how selection-based Ask/replace works inside Docs' canvas editor, where normal DOM selection does not work. The content script also registers a Trusted Types policy `aside-gdocs-driver` (PA/content.js:9363).

What `content.js` implements (PA/content.js):
- Selection popup ("selection shortcuts"): `SELECTION_POPUP_READY|CLOSE|FOCUS_POLICY|APPLY|COPY_CODE|SYNC|SHOW_RESULT` messages to an in-page iframe (`iframe.html`, loaded via `chrome.runtime.getURL("iframe.html")` at PA/content.js:7834 and 7853; `use_dynamic_url: true` on the web-accessible resources). Hotkey default `"Alt"` (PA/content.js:11913; settings schema BG:15060: `textSelectionEnabled`, `lassoSelectionEnabled`, `hotkey`, `shortcuts[]`, defaults "Summarize", "Translate", "Copy code", "Search image" at BG:15088 to 15150, placeholders `{text}`, `{code}`, `{image}`).
- Lasso: custom elements `aside-selection-lasso`, `aside-selection-highlight`, `aside-selection-guard`; region selection collects elements in the dragged area, records selector/tag/role/text/alt/src/href summaries (PA/content.js:10966 `Ib`), and a preview image from an `<img>` in the region (`previewImage`, PA/content.js:10845, 10963). Selection state is posted to the background as `page-selection-context:update` (BG:15431) and kept per tab so the side panel can attach it (`type:"selection"` attachments). "Copy code" asks React Grab (below) for code; "Apply" replaces selected text in place (`replaceableSelectionSession`, PA/content.js:12830).
- AI text transform: the popup streams from the daemon through the background using a runtime port `lasso:transform` -> `POST {daemon}/lasso/transform?accountId=N` with a streamed text response and a sentinel `__ASIDE_LASSO_ERROR__:` (BG:15284 to 15360).
- Capture toolbar (screenshot tool, context menu "Capture"): modes `viewport | full | area`, iframes `CAPTURE_TOOLBAR_*`, `CAPTURE_ANCHOR_*`, `CAPTURE_RESULT_*` (PA/content.js:7999 to 8177). The background handles `capture:capture`: `viewport` and `full` call the daemon via `L.capture.viewport|full.mutate({targetId})` (BG:11089); `area` uses `chrome.tabs.captureVisibleTab({format:"png"})` then crops in an `OffscreenCanvas` (BG:11004, 11032; rate-limit retry 300 ms on `MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND`). Gated by storage flag `aside.capture.enabled` (default true).
- Zoom indicator (`current-zoom-indicator:show`, BG:17030 area).
- Translate: see 1.8.

### 1.7 lasso-recovery.js, react-grab-bridge.js, visual-frame, "doesn't get blocked"

**lasso-recovery.js** (CONFIRMED). A 336 KB self-contained copy of the lasso/selection content script, injected on demand with `chrome.scripting.executeScript({files:["lasso-recovery.js"], target:{tabId, frameIds:[0]}})` (BG:15008). On install/startup the background pings every loaded `http(s)/file` tab with `lasso:ping`; tabs that were open before the extension (re)loaded do not have the content script, so it injects the recovery copy and the new script answers `{ready: !ye}` (PA/lasso-recovery.js:14976). Purpose: avoid "reload your tabs after update" (INFERRED purpose; behaviour CONFIRMED). It also handles `lasso:get-settings`, `lasso:get-account-id`, `daemon-auth:sign-challenge` and `aside:lasso-replace`.

**react-grab-bridge.js** (CONFIRMED). A 444 KB MAIN-world bundle of the open-source "React Grab" library (aidenybai/react-grab; INFERRED authorship from event name `react-grab:element-selected` and API shape `{componentName, filePath, lineNumber, columnNumber}`, PA/react-grab-bridge.js:16264). The content script cannot read React fibers from the isolated world, so it tags target elements with `data-aside-react-grab-target`, inserts hidden bootstrap/response nodes plus a `<script type=module src=chrome-extension://.../react-grab-bridge.js?bootstrapHostId=...>` (PA/content.js:10724 `yb`), waits up to 2 s (`Oh = 2e3`) for a response event, and extracts or copies the source of the grabbed component/code element (actions `copy` and `extract`). It is web-accessible to `<all_urls>` for this reason. Used by the "Copy code" lasso shortcut, not by agent navigation.

**visual-frame.html / visual-frame sandbox** (CONFIRMED). Declared under manifest `sandbox.pages` with CSP `script-src 'self' 'unsafe-inline' 'unsafe-eval' https:`, `allow-scripts allow-forms allow-popups allow-modals`. It is the host for agent "visual replies" (markdown code fences of language `visual`): the chat posts `{type:"aside-visual-document", html}` and the page `document.write`s it (`EXT/visual-frame.html:12-20`). Because it is a manifest sandbox page it has an opaque origin and no extension API access. The renderer (`assets/message-qSvMchVL.js`) speaks an MCP-Apps-like host protocol (`ui/notifications/host-context-changed`, `ui/open-link`, `ui/notifications/size-changed`, plus `aside/file-drag`), forwards theme CSS variables (`--background`, `--foreground`, ...) and sizes the iframe. INFERRED: agent can render charts/mini-apps; CONFIRMED: the sandbox boundary exists.

**tab preview player** (CONFIRMED). `tab-preview-player.html` is a web-accessible page containing a `<video id=preview autoplay muted playsinline>`. `tab-preview-player.js` connects a runtime port named `aside.tab-preview.stream` (PA/tab-preview-player.js:5441, 5603), sends `subscribe{targetId}`, `visibility`, `retry`; the background arbitrates one subscriber per target (visible subscriber wins, others get `fallback: "owned"|"not-visible"|"no-tab"|"capture-failed"`) and answers with `chrome.tabCapture.getMediaStreamId({targetTabId})` (BG:16553 to 16690, 16622). The player calls `getUserMedia({video:{mandatory:{chromeMediaSource:"tab", chromeMediaSourceId}}})` (PA/tab-preview-player.js:5632) and shows the live tab, with optional top-tone analysis for UI tinting (`analyzeTopTone`, canvas at 5474). Permission `at.studio.Aside.ext.private.capture-tab-without-userinteraction` exists so `tabCapture.getMediaStreamId` works without a user gesture (INFERRED from the name; the call is made from a service worker with no gesture). This is the "watch a task run" thumbnail/live preview; the player sits in an iframe inside the side panel/task view.

**Anti-bot / "doesn't get blocked"** (mixed):
- CONFIRMED (marketing, Aside blog `blog_ai-agent-that-doesnt-get-blocked.txt`): runs in the user's own Aside profile with their cookies, IP and history; "tries CAPTCHAs itself: it ships a solver for checkbox, slider and image CAPTCHAs"; pauses for MFA/passkey; "Aside read the code from Messages on the Mac".
- CONFIRMED (blog `...outperforms-fable.txt`): "Avoiding bot detection. We modified Chromium internals using the same technique used by Browserbase and Browser Use"; "We patched Chromium's Blink engine so tabs opened by the agent do not take focus, open popups, or interrupt the user". Not verifiable from the extension; the binary contains `AsideAiTabsViewport`, `ScheduleAutomaticAsideAiTabsTakeOver`, `setAiTabsMetadata`, `aside_agent_tabs_button.cc` (framework-strings), consistent with these claims. Specific fingerprint patches (e.g. `navigator.webdriver`) were not located (the string `webdriver` appears in the binary, but that is expected from upstream Chromium). INFERRED only.
- CONFIRMED (daemon): `CaptchaSolver` (DM:501244 to ~501400) exposes `click(page, bounds)` (clicks 15% in from the left of the widget), `drag(page, from, to, {steps:20})` with 200 ms pauses and interpolated mouse moves, and `readText(page, bounds)` which screenshots the region and asks a vision model with usage kind `captcha_solving` ("Read the distorted/styled text in this image... Respond with ONLY the characters"). So CAPTCHA handling is LLM-vision plus human-like drag, not a third-party solving service (none seen at that site).
- CONFIRMED (blog): "Sometimes, Aside reverse-engineers the site's API... captures network requests, figures out the internal API"; requests look identical to the site's own.
- CONFIRMED (extension): agent tabs are created `active:false` in a dedicated tab group, so no focus stealing at the extension level (BG:14245).

### 1.8 translate-frame.js

CONFIRMED. Not the agent. It is page translation using Chrome's built-in on-device `window.Translator` API (`Translator.availability(...)`, `translate(text, {signal})`; PA/translate-frame.js:484, PA/content.js:18167) with a language list of ~40 locales. The background injects `translate-frame.js` into each frame of a tab via `chrome.scripting.executeScript` (BG:15728), uses `chrome.webNavigation.getAllFrames`, and arbitrates the on-device model with a "lease" protocol: ports `translate-model-lease` (grant up to 3 concurrent holders, tell the oldest to `yield`; BG:15540 to 15600), `translate-page-keep-alive`, and `translate-frame-model` (child-frame ports are proxied to the top frame because only the top frame uses the model; BG:15500). Context menu items: "Translate this page" and "Translate this in {language}" (BG:11300 area). A MutationObserver/IntersectionObserver pipeline translates visible text and re-translates on DOM changes; a custom element `aside-translate-status` shows progress. The daemon is not involved. Target language is stored in `aside.translate.targetLanguage`.

### 1.9 Tabs Tidy, Remix, and context awareness (other agent-adjacent features in the extension)

- Tabs Tidy (CONFIRMED): collects tab title, url, hostname, pathname, and up to 24 tokens per tab, clusters locally, then `POST https://api.aside.com/tabs-tidy/plan` with `{tabs[], existingGroupTitles, customPrompt}` and applies the returned groups (BG:15916, 15957). This is a direct call from the extension to Aside's cloud (not via the daemon). Custom prompt in `aside.tabsTidy.customPrompt` (<=300 chars). Triggered externally by `chrome.runtime.onMessageExternal {type:"aside.verticalTabsTidy"}` (BG:17240 region) from the browser UI.
- Remix (CONFIRMED): per-site user scripts. `chrome.userScripts.register` with `world:"USER_SCRIPT"`, `matches` limited to exact `https://host/*` (wildcards and `<all_urls>` rejected, BG:16820 `vS`), preloaded with a small `aside.prompt()` API that sends `remix:prompt` to the background, which creates a session via `L.sessions.createAndPrompt.mutate({... activeTabTargetId, browserBinding:{profileId, browserMode, windowId, anchorTargetId}})` and opens the side panel (BG:16937). The bundled `remix.js` injects Aside buttons into Gmail (`https://mail.google.com/*`) and Slack (`https://app.slack.com/*`) (EXT/remix.js:~30, BG:16780 area). Settings: `aside.remix.v1`.
- Context awareness (CONFIRMED): the background reports tab activation/dwell and audible-tab signals to the daemon (`L.contextAwareness.reportTabSignal.mutate`, BG:17472; `report-audible-tabs`, BG:17507), and ingests web-push notifications from the browser into the daemon's inbox (`aside.inboxNotification`, `aside.notificationPermissionChanged` via `onMessageExternal`; `L.inbox.ingest.mutate`, BG:17150 to 17220; `source:"web-push-notification"`). This is the memory/inbox plumbing; the evidence store is in the daemon.

---

## 2. UI surfaces and frameworks

### 2.1 Surfaces (CONFIRMED from manifest + html)

| Surface | File | Notes |
|---|---|---|
| Side panel | `sidepanel.html` (`side_panel.default_path`) | Opened by `chrome.sidePanel.open({windowId})` on action click and `Alt+Shift+B` (`_execute_action`) (BG:17090). Byte-identical SPA shell to `main.html`, `account-password.html` and `minipopup.html` (same module graph; only the route differs). |
| Full page app | `main.html` | Web-accessible to `https://api.aside.com/*` and `https://api.asidehq.com/*` (manifest) so Aside's own site can open it in the extension (INFERRED: sign-in/OAuth handoff). Routes use `/u/$userId/...`. |
| New tab override | `newtab.html` (`chrome_url_overrides.newtab`) | Separate small bundle (`newtab-*.js`, `newtab-editor-*.js`), `newtab-theme.js` sets theme before first paint, omnibox modes `Search` / `Ask AI` (`aside.new-tab.omnibox-mode.v1`), uses `chrome.asideOmnibox.*` (createSession, onAutocompleteResultChanged, activateKeyword...). |
| Minipopup | `minipopup.html`, `minipopup-options.html` | Global popup window via `chrome.asideMiniPopup` (`setSize(440, h)`, `hide`, `pickDirectory`, `switchProfile`, `getShortcut/setShortcut`) (PA/assets/browser-binding-CDPs9KxD.js). Composer there has "Final confirm", "Permission", "Password access", "Attach folder", "Incognito mode", "Browser profile" (PA/assets/minipopup-DQjpAIpZ.js:373 to 601). |
| Tab search | `tabsearch.html` | Web-accessible iframe/popup that merges `chrome.tabs.query`, `sessions.getRecentlyClosed`, `history.search`, `bookmarks.search`, and `management.getAll` (apps/extensions) (PA/assets/tabsearch-DnYO1fhO.js:199 to 236); selecting activates a tab, restores a session, or launches an extension. |
| Notification | `notification.html` | Offscreen document (not user visible) that creates notifications and plays `sounds/notification.wav` and `success.wav` (PA/assets/notification-BC4Db68a.js). |
| Account password | `account-password.html` | Copy of the SPA shell. The Chromium binary has `aside-account-password-popup` and `AsideAccountPasswordGate`, `isAsideAccountPasswordGateActive` (framework-strings:613334). INFERRED: native popup that asks for the Aside account password to unlock or gate sensitive operations; the page contents were not isolated further. |
| In-page iframes | `iframe.html`, `tab-preview-player.html`, `tabsearch.html` | Web-accessible to all URLs with `use_dynamic_url`; content scripts mount them for selection popup, capture toolbar, translate toast, handle. |

Side panel "task from current page with page context attached" (CONFIRMED): `browser-binding` code queries the active tab, maps it to a debugger target (`chrome.debugger.getTargets` -> `targetId`), and builds an attachment `{id:"tab:<targetId>", type:"tab", url, name, targetId, faviconUrl}`; `chrome://` and `chrome-extension://` pages are not attachable (`L(e)` check; PA/assets/browser-binding-CDPs9KxD.js:~255 to 300). The same shape is used by `remix:prompt` (BG:16920). The pending draft is stored per `(accountId, targetId)` under `aside.sidepanel.pending.v1:<acct>:<target>` (BG:13350 `Lc`). Help doc `help_side-panel.md` confirms: "The page attachment shows the page title and hostname. Remove the attachment if you want Aside to start without that page."

Ask AI: new-tab omnibox mode and composer placeholder "Ask AI a task, @ for context", shortcut Cmd/Ctrl+E (`help_browser-basics.md`).

Split tabs: Chromium's native Split View (strings such as "Cannot create split view with non-adjacent tabs", `browser.split_view_drag_and_drop_enabled`; shortcuts Cmd/Ctrl+Shift+\ and +-). Not extension code. The related `<webview>` element exposed by permission `at.studio.Aside.blink.expose-wv` is used in an "Experimental -> Live tab webview" settings page (`experimental-webview-tabs`; `webview.attachTab(tabId)` embeds a live tab beside the page; PA assets `experimental-DzVHDj0I.js`). INFERRED: this is the building block for showing the agent's tab next to the chat.

Settings routes (REA route inventory, 25): account, agents, appearance, archived-chats, billing, channels, communication, developers, experimental, general, lasso, memories (+context-awareness, files, histories, settings), mini-popup, model, password, payment-use, plugins/mcps, plugins/skills, privacy, projects, routines (route evidence under parent `ev_ef2a7ba2...`).

### 2.2 Frameworks and libraries (CONFIRMED unless stated)

- React 19.3.1 (`client-B6RHj89p.js`: `version:"19.3.1"`), built with Vite/Rolldown (`rolldown-runtime-*.js`; `rolldown.rs` URL), TypeScript.
- Routing: file-based TanStack-style routes (`/u/$userId/settings/...`, chunks `_sessionId`, `_projectId`, `_channelId`, `_skillId`, `useRouterState`, `Matches`). The env snapshot `TSS_INLINE_CSS_ENABLED` is a TanStack Start/Vite constant (BG:10375). I did not find the literal `@tanstack/react-router` string (minified); treat TanStack Router as INFERRED.
- Data: tRPC v11 client (`createTRPCClient`, `TRPCProvider/useTRPC` from the TanStack integration, `httpLink` variants `mt`/`Mi`, BG:10780 to 10850) with TanStack Query (`new QueryClient({defaultOptions:{queries:{retry,staleTime:10000,refetchOnWindowFocus:false,networkMode:"always"}}})`, BG:10849). Query-key scopes like `{scope:"global", entity:"profile"}`. No Zustand found (0 hits). Component state is React state + TanStack Query + `chrome.storage`/localStorage mirrors (REA found 64 storage nodes: `aside:web-sidebar-state`, `aside.browserTabStyle`, `aside.new-tab.omnibox-mode.v1`, `theme`).
- Validation: zod (v4-style `.prefault`, `.superRefine`) everywhere, including message schemas at the bridge.
- UI kit: Base UI (`ToolbarRootContext`, `DirectionContext`, `CSPContext`, `FieldItemContext` chunk names; `base-ui.com/production-error` string), Floating UI, Sonner toasts, `vaul` drawers, `input-otp`, motion's `AnimatePresence`, Tailwind-style utility classes (class names like `text-muted-foreground`), `class-variance-authority`; fonts AsideDisplay (variable), Geist Mono, Timeless Sans, KaTeX fonts.
- Chat rendering: Streamdown (`data-streamdown`, `message-qSvMchVL.js`), micromark/unified pipeline, Shiki for code highlighting (hundreds of `assets/<lang>-*.js` grammar chunks and `<theme>-*.js` theme chunks such as `ayu`, `catppuccin`, `dracula`, `github`, `gruvbox`, `nord`, `rose-pine`, `tokyo-night`...), KaTeX for math, Mermaid with ELK, dagre, cytoscape (cose-bilkent), chevrotain and langium parsers for diagrams (`*Diagram-*.js` chunks), three.js chunks (INFERRED: 3D box/illustration `3-d-box-top-*.js`), dayjs (inside mermaid gantt).
- Hotkeys: a TanStack-style hotkey library (`useHotkey`, `useHotkeys` chunks).
- Password import: openpgp.js (see section 5).
- Observability: PostHog source-map markers only (section 5).

---

## 3. Private Chromium APIs, the daemon connection, and `api.anthropic.com`

### 3.1 Manifest permissions with the `at.studio.Aside.*` prefix (CONFIRMED in `EXT/manifest.json`; API schemas extracted from `PA/framework-strings.txt`)

| Permission | JS namespace (from embedded schema) | Functions / events | Used here for |
|---|---|---|---|
| `at.studio.Aside.ext.private.account` | `chrome.asideAccount` | `getProfileContext`, `getProfiles`, `setProfileAccount`, `completeProfileAccountSelection`, `openProfileRoute`, `signDaemonAuthChallenge`, event `onProfileContextChanged`; `ProfileInfo{profileIndex,name,isCurrent,isLocked,chromiumProfileId,profilePath,asideUserId,accountId,syncProfileId,localOnly,...}` | Binds a Chromium profile to an Aside account (`bindingVersion`, `boundAccountId`, `boundUserId`; BG:13100 to 13330), opens a profile route, and above all signs the daemon auth challenge (BG:10729). |
| `at.studio.Aside.ext.private.notification` | `chrome.asideNotification` | `requestPermission(tabId)`, `revokePermission(origin)` | Grant/revoke web-notification permission for a page so site push can reach Aside's inbox (BG:14373 to 14392). |
| `at.studio.Aside.ext.private.omnibox` | `chrome.asideOmnibox` | autocomplete session API (`createSession`, `queryAutocomplete`, `openAutocompleteMatch`, `submitQuery`, `addTabContext`, `addFileContext`, `openLensSearch`, `setActiveToolMode`, many events) | New-tab omnibox Search/Ask (newtab assets). The shape mirrors Chromium's AI-mode omnibox plumbing. |
| `at.studio.Aside.ext.private.pref-get-set` | `chrome.asideBrowserPreferences` | window vibrancy, keyboard shortcuts get/set, color scheme, tab style (vertical/horizontal), default zoom, default browser/dock, "keep tasks running", auto-PiP, languages, spellcheck, search engines, `checkForUpdates`, `getSyncStatus` | Settings pages (general/appearance). |
| `at.studio.Aside.ext.private.adblock` | `chrome.asideAdblock` | `getState`, `setEnabled`, subscriptions CRUD, `startSubscriptionUpdate`, custom rules, `testRequest`, diagnostics | Privacy settings (adblock). |
| `at.studio.Aside.ext.private.browser-import` | `chrome.asideBrowserImport` | `getImportSources`, `startImport`, `getImportProgress`, `cancelImport`, `onImportProgress`; `SafariArchive` type | Browser import UI. |
| `at.studio.Aside.ext.private.capture-tab-without-userinteraction` | (permission flag only; no separate namespace schema found) | enables `tabCapture` without a user gesture | Tab preview player (section 1.7). INFERRED. |
| `at.studio.Aside.ext.private.launch-extension` | (flag; `chrome.management.launchExtension` is called in tabsearch, PA/assets/tabsearch-DnYO1fhO.js:364) | launch an extension from the tab search | Tab search launcher. |
| `at.studio.Aside.blink.expose-wv` | `asideWebView` / `<webview>` element (`attachTab`, `detach`, `getState`, event `onDevToolsChanged`) | embed a live tab in an extension page | Experimental "Live tab webview". |
| (not a manifest permission, same family) | `chrome.asideMiniPopup` | `hide`, `getEnabled/setEnabled`, `getShortcut/setShortcut`, `setState`, `setSize`, `setOptionWindowSize`, `pickDirectory`, `switchProfile` | Minipopup host. |

Where each is actually called in this extension: `asideAccount` (background, `lasso-recovery.js`, binding code, provider/route chunks), `asideNotification` (background only), `asideMiniPopup` (browser-binding, mini-popup, session-composer, route chunks), `asideOmnibox` (newtab/search chunks), `asideAdblock` (privacy settings), `asideBrowserImport` (extension-main, general settings, progress), `asideBrowserPreferences` (appearance/general/update-banner/...). `asideWebView` only in the experimental chunk. The Vault extension (AsidePasswordManager) also holds `...ext.private.account` and `...adblock` (its manifest).

Companion UI strings in the binary (`AsideAccountPasswordGate`, `kAsideNotificationsChromeRefreshIcon`, `AsideAgentTabsButton`, `AsideAiTabsViewport`) show the native Views UI that pairs with these APIs.

### 3.2 Extension <-> daemon channel (CONFIRMED)

- Base URL: `http://127.0.0.1:21420` in production (`Qg`, BG:10372). Dev: `http://127.0.0.1:21421` or `VITE_ASIDE_DAEMON_BASE_URL`. Dev web origin `http://localhost:5175` is the only extra allowed browser origin for token-less dev auth. The daemon listens on `ASIDE_HOST || 127.0.0.1` and `ASIDE_PORT || 21420`, loopback only (DM:67908 to 67913). The browser's CDP port is separate: `localhost:45103` (DM:67915).
- API shape: tRPC over HTTP at `/trpc` (BG:10781), with 611 procedure-name literals in the bundle (REA). Main routers: `sessions`, `accounts`, `projects`, `models`, `settings`, `passwordManager`, `memory`, `billing`, `channels`, `developers`, `routines`, `analytics`, `contextAwareness`, `mcp`, `computerUse`, `inbox`, `externalPasswordManagers`, `remoteControl`, `agentRuntime`, `fullDiskAccess`, `meta`, `referrals`, `onboarding`. Sample procedures: `sessions.createAndPrompt`, `sessions.resolveSuspension`, `sessions.tabs.resolveByTarget`, `sessions.interrupt`, `sessions.compact`, `computerUse.setup|status|continue|stop|takeAppshots`, `passwordManager.vault.getSnapshot`, `passwordManager.auth.biometricUnlock`, `mcp.saveServer`, `routines.runNow`, `remoteControl.enable` (REA endpoint nodes under `ev_ef2a7ba2...`).
- Additional plain HTTP: `/auth/daemon/challenge`, `/auth/daemon/session`, `/auth/daemon/verify`, `/auth/me/avatar`, `/agents/chat/<id>/{stream,steer,continue,abort}`, `/lasso/transform` (BG:15284 and the URL builders `lb`, BG:15250 area).
- WebSocket: `ws://127.0.0.1:21420/extension-bridge/extension` with sub-protocol `aside.daemon.auth.<accessToken>` (BG:10674); message types `register`, `registered`, `ping`/`pong`, then command envelopes `{method, params, route}` and responses.
- Auth handshake (BG:10492 to 10690, DM:126297 to 126400):
  1. `GET /auth/daemon/challenge?clientKind=agent-manager-extension` returns `{challenge, challengeId}` (valid 30 s).
  2. The extension signs `"Aside Daemon Auth v1\0" || challenge` by calling `chrome.asideAccount.signDaemonAuthChallenge(challenge)` (timeout 5 s). The key stays in the browser process (not exposed to JS). Pages that are not the service worker relay via `chrome.runtime.sendMessage({type:"daemon-auth:sign-challenge"})` (BG:10724, BG:17301).
  3. `POST /auth/daemon/session {challengeId, signedChallenge}`; the daemon verifies against the installation public key. Accepted key schemes: `p256_v1` (P-256 SPKI) and `pq_v1` (ML-DSA-65, 1952-byte public key) - this is the post-quantum installation key mentioned in marketing (DM:126375 to 126397). Client kinds: `chromium`, `agent-manager-extension`, `password-manager-extension`, `password-importer`, `internal-web`, `cli`.
  4. Returns `{access_token, expiresInSeconds}` (TTL 86 400 s in the daemon, DM:126364). Used as `Authorization: AsideDaemonSessionToken <token>`. Cached in `chrome.storage` under `aside.daemonAuth` with a 12 h TTL (BG:10760). 401 triggers one re-auth; 503 "Daemon startup is still in progress" is surfaced.
- The daemon's CORS allowlist: `https://api.asidehq.com`, `https://api.aside.com`, plus trusted local UI origins (DM:333808 area `isAllowedCorsOrigin`). Extension ids are pinned in `init_extension_ids`: agent manager `fjdhphbdlfjogobdofoaagnlnkoibdge`, Vault `clcdgiameigmljcbkkcbjiljinmfkncl` (DM:68198).
- Error UX: "Aside can't connect to its local service. Restart Aside and try again... check whether another app is using port 21420." plus disk-full and duplicate-instance (`ELOCKED`) messages (BG:13255 area).

### 3.3 Native messaging (CONFIRMED)

`nativeMessaging` is requested for exactly one host: `com.apple.passwordmanager` (BG:12236, `chrome.runtime.connectNative(ly)` at BG:12508). This is Apple's iCloud Passwords browser-extension helper. The extension implements the client side of that protocol itself: an SRP-style key exchange over the RFC 3526 3072-bit group (constants at BG:12328 area), a PIN-verified session, AES-GCM message encryption, message commands such as `{cmd: 14}` for capabilities, and calls `listLogins`, `getPasswords`, `saveLogin`, `getOtps`, exposed to the daemon as `Aside.applePasswords.*`. A 60 s timeout per exchange. There is no Aside-specific native-messaging host; the daemon is reached by loopback HTTP/WS, not by native messaging. The only other extension channel is `chrome.runtime.sendMessage(<VaultId>, {command})` to the Vault extension (allowed via the Vault manifest's `externally_connectable.ids = [fjdh...]` and this extension's `externally_connectable.ids = [clcd...]`).

### 3.4 Other manifest facts

`externally_connectable.ids: ["clcdgiameigmljcbkkcbjiljinmfkncl"]` (only the Vault extension may message in). `onMessageExternal` handlers: `aside.inboxNotification`, `aside.notificationPermissionChanged`, `aside.verticalTabsTidy`. CSP for extension pages is strict (`script-src 'self'; object-src 'self'`). Broad permissions: `<all_urls>`, `userScripts`, `cookies`, `history`, `bookmarks`, `browsingData`, `privacy`, `management`, `downloads`, `tabCapture`, `scripting`, `webNavigation`, `tabGroups`, `sessions`, `topSites`, `favicon`, `offscreen`, `alarms`, `notifications`, `contextMenus`, `sidePanel`, `storage`, `activeTab`, `debugger`, `nativeMessaging`.

### 3.5 Why `https://api.anthropic.com/*` is in host_permissions

- CONFIRMED: the string `api.anthropic.com` occurs only in `EXT/manifest.json` and nowhere in `background.js`, `content/`, `lasso-recovery.js` or any `assets/*.js`. It is already covered by `<all_urls>` in the same list, so it grants nothing extra.
- CONFIRMED context: all LLM traffic goes through the daemon, which has `baseUrl: "https://api.anthropic.com"` provider entries (DM:153413 and following). The BYOK key form in the extension (`connect-dialog-*.js`, provider "anthropic", link to platform.claude.com) submits to the daemon, not to Anthropic.
- INFERRED explanations: (a) leftover from an earlier design in which the extension called Anthropic directly (the old Claude-in-Chrome-style flow), now moved to the daemon; (b) a belt-and-braces entry so extension pages can fetch Anthropic without CORS preflight if a provider-test or OAuth step is added; (c) review/store hygiene. I could not find evidence for any current use. Treat as vestigial.

---

## 4. Sensitive-action confirmation, permission prompts, session suspension

All UI is in the extension; the decision logic is in the daemon. A session has a `status: "suspended"` and a `suspension` record of one of three kinds: `approval`, `ask-user-question`, `action-confirmation` (PA/assets/strip-markdown-DNBB9mz6.js `pp()`; DM:110236 SQL `json_extract(suspension,'$.kind') in ('approval','ask-user-question','action-confirmation')`). The UI resolves them with one tRPC mutation: `sessions.resolveSuspension({sessionId, toolCallId, suspensionId, response, accountId})` (PA/assets/permission-approval-C6uV6TtD.js:1150).

**(a) Permission prompts (`approval`)** - deterministic, code-gated (CONFIRMED).
- The daemon decides ask/allow/deny per scope; for `ask` it calls `suspend("approval", ..., {scope})` (DM:333851, 334556, 545297). Headless triggers and subagents without a parent auto-deny with `source:"policy"` (DM:333835 to 333845).
- Scope types rendered by the side panel (PA/assets/permission-approval-C6uV6TtD.js:3100 to 3220): `tool` (tool name + JSON args), `file` (Read/Write + path), `browser` ("Read | Modify | Download from browser" + URL), `network` ("Access network" + URL), `computer` (app name/bundle id and device, "Let Aside use your mouse and keyboard?" for foreground control, or "Allow Aside to use <App>?").
- Choices: "Allow" (Cmd+Enter), "Deny" (Esc); for background computer-use apps also "Allow for this task" and "Always allow" (stored per account) (lines 2768 to 2790).
- Default permission mode (PA/assets/use-default-permission-mode-BDBnE7Of.js): `read-only` ("Can only work in this task's folder"), `guard` (default; "Documents, Downloads, and this task's folder. Asks before accessing other folders"), `full-access` ("Can read and write anywhere on this computer"). Switching to full access shows a destructive-style dialog "Enable full access?" (use-confirm-full-access-D71b445W.js).

**(b) Final confirm / `action-confirmation`** - behavioural, model-gated (CONFIRMED).
- A per-task toggle "Final confirm" ("Ask first: Ask before actions like send, pay, delete, or submit." vs "Skip confirmation"); last choice stored in localStorage `aside.last-final-confirm.v1`; default off (blog: "It's off by default").
- Daemon side: when `runtimeConfig.finalConfirm` is on (and mode is not `read-only`, and not a headless trigger), the system prompt is appended with a `<final_confirm>` block: "Before any externally visible, destructive, paid, or hard-to-reverse web or app action, you MUST call request_action_confirmation and wait for the user's decision. Covered actions include sending messages or email, posting or publishing, purchases or subscriptions, deletions, account/security/privacy or System Settings changes, invitations, connection requests, and final form submissions" (DM:148188 to 148201, DM:546625 to 546646). The tool call must be alone in its turn and carry a title, message, and a review artifact (`gmail-draft`, `imessage-draft`, `linkedin-message-draft`, `slack-message-draft`, `calendar-event-draft`, `x-tweet-draft`, `linkedin-post-draft`, or a screenshot fallback) (DM:111930 to 111960).
- Limitation to flag: this is an instruction to the model, not a hard interceptor on the final click/Enter. A model that ignores or is manipulated to skip the tool could still act, subject to the browser-access approval scope in (a). No code was found that deterministically blocks a "Submit" click unless the model called the tool (I did not audit all daemon paths).
- UI: "Aside is waiting for your confirmation", the model's title/message, an artifact preview (screenshot at 1440:900 aspect, or typed drafts, or a "Custom skill draft" card), buttons "Cancel" and "Confirm" (Cmd+Enter), plus "Custom answer" to cancel with an instruction (`{verdict:"cancel", instruction}`) (PA/assets/permission-approval-C6uV6TtD.js:1360 to 1480; action-confirmation-artifact-K9b8YmmF.js). Verdicts: `confirm | cancel`.
- `ask-user-question`: model asks a multiple-choice or free-text question (`type:"select"` items + comment, "Custom answer"), same resolve mutation (PA/assets/permission-approval-C6uV6TtD.js:1968 to 2140).

**(c) Payment Use** (CONFIRMED UI): Settings -> Payment Use ("Let Aside buy things for you", cards from Vault). `paymentUse = {enabled, beforePaying: "ask" | "auto-under" | "never", autoApproveUnderUsd, usageNote}`; "Charges at or below this amount skip confirmation" (PA/assets/payment-use-DaVJ9hYU.js:150 to 245). Cards live in Vault; the card is unlocked only when Vault is unlocked ("Unlock Aside Vault to see your cards").

**(d) Other pause/suspension paths** (CONFIRMED by constants, details in other scopes): subscription/credits/rate-limit/overload/disk-full/auth error kinds map to a paused state with UI copy (strip-markdown asset), `computerUse.continue|stop|dismiss`, MFA/CAPTCHA hand-back (blog: "the task pauses and waits for you... task picks up where it left off"). Unattended runs (`routines`) are headless: `UNATTENDED_RUN_PROMPT` tells the model nobody can reply; approvals auto-deny under policy.

**Attention and notifications**: `attention-reporter-*.js` and the notification offscreen page notify when a suspended task needs input; click paths like `/u/<id>/sidepanel?sessionId=..&targetId=..` reopen the side panel on the right tab (BG:13700 to 13800, `$c`).

---

## 5. Third-party libraries and services found in the bundle

| Item | Verdict | Evidence |
|---|---|---|
| Crisp chat widget | NOT present. `CRISP-LICENSE.txt` is the MIT licence of the "Crisp sound patch" (notification/success WAVs, Raphael Salaja). The word "crisp" elsewhere is CSS. | `EXT/CRISP-LICENSE.txt:1-3`; `sounds/*.wav`; no `crisp.chat` strings |
| PostHog | Present only as (1) `_posthogReleaseId` / `_posthogChunkIds` snippet at the top of every chunk (injected by PostHog's bundler/source-map plugin for Error Tracking symbolication; release id `01a20cbc-3577-...`), and (2) analytics through the daemon: the extension calls `analytics.capture`, `analytics.captureException`, `analytics.identify`, `analytics.isFeatureEnabled`, `analytics.isExperimentalEligible` over tRPC. No `posthog-js` SDK and no `posthog.com` host in the extension. The daemon holds a PostHog project key (`ASIDE_POSTHOG_PROJECT_API_KEY`, value redacted `phc_…`, DM:67917) and defaults to `https://us.i.posthog.com` (DM:56167). Incognito contexts skip exception capture (BG:13366 `inIncognitoContext !== true`). | BG:13366, BG:14917 `analytics.capture.mutate({event:"extension.history.cleanup"})` |
| openpgp.js | Present (`assets/openpgp.min-*.js`, lazily imported by `password-import-menu`) to decrypt PGP-encrypted password exports (armored or binary message with a user-entered passphrase). INFERRED target: Proton Pass / Bitwarden-style encrypted exports. | `password-import-menu-BBAaxdKf.js` (`decrypt`, `readMessage`) |
| elk (ELK layered graph layout) | Present as `assets/elk-*.js` (largest chunk). It is a dependency of Mermaid for diagram layout, not an app feature. Likewise dagre, cytoscape + cose-bilkent, chevrotain, langium. | chunk names; REA notes resource-limit failures on `elk`, `chunk-E5HCKRCG`, `markdown-V3J5Aue6` |
| Mermaid, KaTeX, Shiki, Streamdown | Present (diagram, math, syntax highlighting, streaming markdown). | `assets/*Diagram-*.js`, `katex-*`, `KaTeX_*.woff2`, `shiki` chunks |
| Stripe | `js.stripe.com` referenced for subscription/credits flows (`add-on-credits-dialog`, `subscription`, `billing`); `stripe-sign-in-*.webm` demo video. | asset names, URL list |
| Password-manager brand integrations | Logos and import flows for 1Password, Apple Passwords, Bitwarden, Dashlane, LastPass, NordPass, Proton Pass (web assets and `PROVIDER_EXTENSION_IDS` in the daemon: e.g. 1Password `aeblfdkhhhdcdjpifhhbdiojplfjncoa`, Bitwarden `nngceckbapebfimnlniiiahkandclblb`; and `vault.bitwarden.com`, `my.1password.com`, `pass.proton.me`, `app.nordpass.com`, `app.dashlane.com`, `lastpass.com` URLs). | DM:68160; assets `*-password*.webp` |
| LLM providers listed in settings UI | Anthropic, OpenAI, OpenAI Codex, ChatGPT, Claude Code, GitHub Copilot, Meta (Muse), xAI Grok, Kimi, OpenRouter, OpenCode, Qwen, DeepSeek, MiniMax, MiMo, z.ai, Google (AI Studio/Vertex), Bedrock, Azure OpenAI, Cloudflare AI Gateway, LM Studio (`http://localhost:1234/v1`). These are daemon-side routes; the extension only edits settings. | `connect-dialog-Be7-P5nO.js`, `types-CrPowVXt.js` (api kinds `openai-completions`, `anthropic-messages`, `bedrock-converse-stream`, `google-vertex`, ...) |
| Aside own endpoints | `https://api.aside.com` (Tabs Tidy plan; main.html web-accessible origin), `https://api.asidehq.com`, `https://docs.aside.com`, `https://status.aside.com`, `https://releases.aside.com`, `https://static.asidehq.com`, `https://aside.com`, `https://asidehq.com`. | BG:15916; URL scan of assets |
| Others in assets | MCP connector examples (`mcp.granola.ai`), Discord/Telegram/Slack channel integrations (`channels` settings), Google Docs bridge, Unsplash/LinkedIn image hosts for onboarding imagery. | URL scan |
| Not found | Sentry, Intercom, Segment/Amplitude/Mixpanel SDKs, Zustand, i18next, a CAPTCHA third-party service SDK in the extension. | grep sweep (0 hits) |

---

## Open questions / limits

- The daemon was only sampled by targeted grep, not fully analysed: I did not trace how credentials returned by `performAutofill` are kept out of the model context beyond the extension boundary, nor the full set of daemon paths that may bypass `request_action_confirmation`.
- I could not confirm which exact Chromium patches implement "no focus steal", the 1440x900 lock, or any bot-detection changes; only the binary strings (`AsideAiTabsViewport`, `setAiTabsMetadata`, `ScheduleAutomaticAsideAiTabsTakeOver`) and Aside's blog support them. A diff against upstream Chromium would be needed.
- `chrome.debugger` is declared but unused for attach in the extension; I did not determine how Chromium exposes the CDP port 45103 to only the daemon (token or loopback only). `localhost:45103` is reachable by any local process unless the fork restricts it. INFERRED risk, unverified.
- `aria-snapshot-fallback.js` points to a missing asset and is not in `content_scripts`; assume dead code.
- `account-password.html` is the same SPA shell; its exact purpose is inferred from native strings.
- `at.studio.Aside.ext.private.capture-tab-without-userinteraction` and `...launch-extension` have no JS namespace schema in the binary; purposes inferred from names and call sites.
- TanStack Router/TanStack Query are inferred from file-route naming and the `QueryClient` shape; library strings are minified out. React 19.3.1, tRPC client, Base UI, Sonner, Streamdown, Shiki, KaTeX, Mermaid, openpgp are directly evidenced.
- REA could not analyse 3 large chunks (`chunk-E5HCKRCG`, `elk`, `markdown`): "member-mutation analysis scheduled more than 524288 alias states". These are third-party library bundles, so impact on the findings is low.
- Pretty-printed copies I produced: `$S/pretty/agentmgr/{content,lasso-recovery,react-grab-bridge,tab-preview-player,translate-frame,remix,google-docs-selection-bridge}.js`, `$S/pretty/agentmgr/assets/*.js` (permission-approval, session-suspension, payment-use, computer-use, browser-binding, tabsearch, minipopup, notification, etc.), and `$S/pretty/agentmgr/framework-strings.txt`.
