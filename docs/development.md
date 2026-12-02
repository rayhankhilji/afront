# Development

Day-to-day work on Afront doesn't need a Chromium build. The agent service and the UI run against a normal Chromium or Chrome:

| Piece | In the shipped browser | During development |
|---|---|---|
| Afront UI | Built-in component extension | Unpacked extension loaded with `--load-extension` |
| `chrome.afront` API | Implemented in C++ by the fork | A small development stub in `packages/extension/dev/` with the same typings |
| `afrontd` | Started by the browser | Started by `npm run dev` |
| Handshake secret | Passed from the browser at launch | Read from a development-only file created by `npm run dev` |

Anything that needs the fork, such as vertical tabs or agent tabs rendering while hidden, is marked as such and has a development fallback. The stub must match the real API's types exactly. CI checks both against the same API definition.

## Prerequisites

- Node.js LTS (version pinned in `.nvmrc`) and npm.
- Chromium or Chrome for testing. Playwright's bundled Chromium works and is what CI uses.
- An API key for at least one model provider, or Ollama running locally.

## Commands (planned)

```bash
npm ci                 # install locked dependencies
npm run dev            # start afrontd + build the extension in watch mode + open a dev Chromium
npm test               # unit and integration tests
npm run test:e2e       # end-to-end: real Chromium, real extension, scripted model
npm run check          # typecheck, lint, format
npm run build          # production bundles: extension and afrontd single executable
```

`npm run dev` opens a Chromium window with:
- a separate, throwaway profile
- the Afront extension loaded
- `--silent-debugger-extension-api`, so the debugger bar doesn't cover pages

## Testing the agent without spending money

End-to-end tests use a **scripted model**: a fake provider that replays recorded tool calls. Tests are then deterministic and free. A small set of **live-model tests** runs on demand, never on every pull request, against real providers using keys from the developer's environment.

Test sites are local fixture pages (forms, shops, inboxes) served by the test runner. Tests never use real third-party sites.

## Working on the browser fork

See [chromium-fork.md](chromium-fork.md). The usual loop is:
1. Change files in the Chromium checkout.
2. Rebuild with `autoninja`.
3. Run.
4. Run `chromium/scripts/refresh.sh` to save your changes back into `chromium/patches/` or `chromium/src/`.
5. Commit those in this repository.
