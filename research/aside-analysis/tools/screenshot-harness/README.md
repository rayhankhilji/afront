# Screenshot harness

This harness produced [`../../screenshots/`](../../screenshots/README.md). It renders Aside's bundled Agent Manager extension (a React app) in an offline Playwright Chromium. A stand-in for Aside's local daemon answers the app's requests with fictional data. No Aside native code runs, and no Aside server is contacted.

## Files

| File | Purpose |
|---|---|
| `prepare-ext.mjs` | Copies `AsideAgentManager` out of the app bundle and loads `shim.js` first in each page and in the service worker. |
| `shim.js` | Stand-ins for Aside's private `chrome.aside*` APIs, which stock Chromium lacks: profile binding, the daemon-auth signer, browser preferences, keyboard shortcuts and languages. |
| `mockd.mjs` | A plain HTTP server on `127.0.0.1:21420`, the daemon's port. It logs each request and answers from `fixtures.mjs`. |
| `fixtures.mjs` | The router. It handles the daemon-auth handshake and the tRPC (`/trpc/a,b?batch=1`) and HTTP routes. It re-reads `fixtures/*.mjs` on every request. |
| `fixtures/*.mjs` | Fictional data, merged in filename order so later files override earlier keys. `99-settings-final.mjs` re-asserts the model inventory that the onboarding fixtures blank. |
| `shoot.mjs` | Takes a JSON list of routes, plus optional clicks, hovers, typing and dark mode, and writes 2× PNGs and `_report.json`. |
| `shoot-mv.mjs` | A variant of `shoot.mjs` with a browser-import stub. `ONB=1` binds a not-yet-onboarded profile for the onboarding screens. |
| `probe.mjs` | Opens one URL and prints its text and errors. |
| `lists/*.json` | The shot lists used for the published set. The `chat-fix*.json` lists are retakes of individual chat shots. |

Every runner launches Chromium with `--no-proxy-server` and `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost`. Any host other than the local stand-in fails to resolve.

## Reproduce

You need Node.js and Playwright with Chromium, plus an extracted `Aside.app` (see [`../../README.md`](../../README.md) section 10.8).

1. Copy and patch the extension. Set `V` to the `Aside Framework.framework/Versions/<version>` folder inside your extracted `Aside.app` first.

   ```bash
   node prepare-ext.mjs "$V/Libraries/AsideAgentManager" ./ext-agent
   ```

2. Start the stand-in daemon and leave it running in its own terminal.

   ```bash
   node mockd.mjs ./mock.log ./fixtures.mjs
   ```

3. Take the shots.

   ```bash
   node shoot.mjs ./ext-agent lists/settings.json ./out/settings
   ```

   For the onboarding screens, use the `shoot-mv.mjs` variant with `ONB=1`:

   ```bash
   ONB=1 node shoot-mv.mjs ./ext-agent lists/memvault-onb.json ./out/onboarding
   ```

4. Optionally convert to WebP, as published.

   ```bash
   for f in out/*/*.png; do convert "$f" -quality 88 "${f%.png}.webp"; done
   ```

## Known gaps

- The event-bus WebSocket (`/ws/event-bus`) isn't served, so the console logs a 404 for it. One consequence: a *running* task view shows a "Failed to connect chat websocket" banner.
- Overlay frames (`iframe.html#/<route>/?data=…`) need a base64url-encoded `{frameId, …}` payload. See `lists/chat.json` for working examples.
