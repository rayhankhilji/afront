# Decisions

This is a short log of decisions that shape Afront, so newcomers know why things are the way they are. Add new entries at the bottom, and don't rewrite old ones; to change a decision, add a new entry that replaces it.

## D1: Our own Chromium fork, built from upstream (2026-12)

**Decision:** Afront is a Chromium fork that we build ourselves from upstream Chromium. We don't fork an existing AI browser.

**Why:**
- We own the architecture, the design and the licence.
- A thin patch set over upstream is easier to keep current than someone else's fork.
- Existing open-source AI browsers carry AGPL licensing and their own product direction.

**Alternatives considered:**
- **Electron.** Builds fast, but Chrome extensions only partly work and it isn't a real Chrome-grade browser.
- **Extension-only.** Quickest, but can't change the browser itself.
- **Forking BrowserOS.** A browser on day one, but AGPL and a rebrand of another product.

## D2: The agent is a separate local service (2026-12)

**Decision:** the agent runs in `afrontd`, a Node.js and TypeScript service supervised by the browser. The UI is a built-in extension.

**Why:**
- Most work stays in TypeScript and can be developed without browser builds.
- Tasks and routines run independently of tabs.
- The fork stays thin.

## D3: Clean room (2026-12)

**Decision:** Afront is inspired by existing AI browsers, including Aside, but copies none of their code, prompts, text, artwork or branding. See [AGENTS.md](../AGENTS.md#clean-room).

## D4: Only official model access (2026-12)

**Decision:** Afront uses API keys, local models and sign-in flows that providers officially allow. It never imitates another app to reuse a consumer subscription.

## D5: Licence (pending)

**Proposal:** MIT for Afront's own code, the simplest permissive licence. Apache-2.0 is the alternative if we want an explicit patent grant. Chromium's BSD-3 code keeps its own licence.

**Needs:** the maintainer's decision before the first public release.
