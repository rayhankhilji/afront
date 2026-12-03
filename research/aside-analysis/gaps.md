# Gap list: what Aside does that our research didn't cover (2026-12-03)

In December 2026 we ran five public-research topics to shape Afront's agent design:
1. Aside's public posts ([public-claims.md](public-claims.md)).
2. Browser-agent benchmarks and top systems.
3. Open-source browser agents and their licences.
4. What Chromium and CDP expose to an agent.
5. Prompt-injection defences.

The results went into Afront's `docs/architecture.md` ("How the agent works") and decisions D8–D13.

This list compares that research with the [teardown](README.md). Each row is something Aside does, or claims, that the public research left open. It says whether Afront needs it, and what to research next. Priority is for Afront's M1–M3.

| # | What Aside does | Teardown | What our research covered | Afront needs it? | Next step | Priority |
|---|---|---|---|---|---|---|
| 1 | Agent scripts the browser with code in a sandboxed REPL instead of calling tools one at a time | §2.5, §3 | Typed tools only; nothing on code-as-action agents | Afront chose typed tools (D9) so approvals can see every action. Need evidence on what code-as-action buys in success and speed | Read CodeAct-style research; compare in the eval suite with multi-step tool calls | High |
| 2 | Watches network traffic and calls a site's internal API directly when the page route is blocked | public claims | One passing mention of API-based agents | Maybe later; a strong speed win but a big approval and injection surface | Research API-calling web agents and how to gate them | Medium |
| 3 | Stale refs are re-found by role, name and position | §3.2 | Only that refs from other tools expire | Yes (M1): Afront's design re-finds or fails safely | Test re-resolution on fixture pages with changing DOM | High |
| 4 | Trimmed snapshot about 70% smaller than a comparable tool | public claims | Snapshot sources, not trimming techniques | Yes (M1) | Measure token size per page in the eval suite; try trimming rules | High |
| 5 | No "being debugged" bar: uses an authenticated CDP port, not `chrome.debugger` | §3.1 | `chrome.debugger` allowlist, not how to hide its infobar | Yes: Afront keeps `chrome.debugger` and needs a small fork patch | Find the infobar code in Chromium 159 and size the patch | High |
| 6 | Live video preview of agent tabs (`tabCapture`) | §3.4 | Not covered | M2 (tasks view) | Check `tabCapture` limits for background tabs | Low |
| 7 | Long-task compaction: summarise at a context threshold, clear old tool output | §2.5 | Not covered | Yes (M1 basic, M2 long tasks) | Research compaction strategies for web agents | Medium |
| 8 | Sub-agents and parallel workflows | §2.5 | Not covered | M3 (deep research) | Research multi-agent web research setups and their cost | Low |
| 9 | Stronger untrusted-text wrapping for weaker models, using a model trust table | §2.5 | Defences were model-agnostic | Worth testing: Afront supports small local models | Run the injection set per model size | Medium |
| 10 | CAPTCHA solving with a vision model | §3.5 | Not covered | **No.** Afront pauses and asks the user; solving CAPTCHAs breaks site terms and is bot-detection evasion | None; keep the policy in Afront's docs | — |
| 11 | Reads texted sign-in codes from the Messages app | public claims | Not covered | Doubtful; reading private messages needs a strong permission story | Decide in M4 with the vault | Low |
| 12 | Memory: extraction after each session, a scheduled consolidation pass, local embedding search, saved site routes | §5, §10.5 | Not covered (no memory topic) | Yes (M3) | Research topic: agent memory for browsing, including "what worked on this site" | Medium |
| 13 | Password autofill through a relay, with only success reported back; filled values could still be read off the page | §1, §4 | Credentials in general | Yes (M4): every Afront read tool must mask filled secrets, including `extract` | Add a test that tries to read a filled password back | High (cheap to build into M1 masking) |
| 14 | Computer use for desktop apps in the background (macOS Accessibility, ScreenCaptureKit, CGEvent) | §5, §6 | Only the OSWorld benchmark | Later | Research macOS automation APIs and their permissions | Low |
| 15 | Routines: schedules, headless runs, approvals auto-denied; cloud routines | §1, §10.6 | Not covered | Yes (M3); Afront already plans deny-and-report | Research scheduling and wake-from-sleep on macOS | Low |
| 16 | Messaging channels and remote control | §10.6 | Not covered | Later | — | Low |
| 17 | Payments: auto-approve under a set amount | §1 | Not covered | Later | Research card-network agent payment programmes | Low |
| 18 | Tab tidying, on-device translation (Chrome `Translator` API), select-and-ask, per-site helper buttons | §3.7 | Not covered | M3 | Check Chromium 159's built-in AI APIs | Low |
| 19 | Encryption: a Secure Enclave-wrapped data key, post-quantum keys on macOS 26 | §1, §5 | Not covered | Yes: Afront promises encryption at rest for everything sensitive | Research `@napi-rs/keyring` plus a Secure Enclave key from Node | Medium |
| 20 | Speed: Aside publishes no latency numbers; our research found almost no published time or cost per task | — | A gap everywhere | Yes: Afront's eval suite reports time and cost per task (D11) | Build it in M1 | High |
| 21 | Sensitive-action confirmation is a prompt rule that's off by default; several "encrypted" stores are plain files | §1, §7 | Public sources couldn't reveal this | Shows why Afront enforces approvals in code (D10) and encrypts everything | Keep as a comparison point when writing Afront's own security docs | — |

## Suggested REA deep dives

The installed Aside on the research Mac is 1.0.1125.1, the same build the teardown covers. Dives that would close high-priority gaps, recorded here as behaviour (never code or prompt text):
- **#4:** what the snapshot keeps and drops, and how much smaller it gets.
- **#3:** how a stale ref is re-found, and when it gives up.
- **#5:** how the authenticated CDP port works, to size the trade-off against Afront's `chrome.debugger` route.
- **#1:** which browser operations the REPL exposes, to compare against Afront's typed tool list.
