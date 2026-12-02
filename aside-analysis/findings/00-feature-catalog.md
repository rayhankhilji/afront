# Aside feature catalog (vendor claims)

Scope: all 45 files in `$S/site/text/` (marketing pages, features, pricing, developer docs, 17 blog posts, Help Center, privacy policy, terms, manifesto, and both changelogs read in full). Every entry below is a vendor claim taken from text. Nothing here is confirmed by code. Code checks are listed in Section 5. Quotes are copied from the source text; the file name is relative to `$S/site/text/`.

Status key used below: CLAIMED = stated by Aside. CONFLICT = two Aside sources disagree (detailed in Section 6).

## Summary

- Aside positions itself as a browser whose agent uses the user's own logged-in sessions, with no integrations, plus a built-in password vault, memory, routines, computer use (desktop apps), a CLI/MCP/REPL, and a Free/Pro/Max plan with credits.
- The most security-relevant claims are: agents never receive raw passwords; sensitive actions wait for confirmation; "data is fully encrypted on your device"; key protection via Secure Enclave/TPM with a post-quantum install key; sandbox isolation of filesystem and network.
- Four claims conflict with other Aside text and deserve first priority in code review: (1) "Final confirm" is off by default while marketing says sensitive actions wait for confirmation; (2) browser sync uses a key that "Aside keeps for your account," which conflicts with "encrypted on your device"; (3) the default AI password access policy is "Always allow"; (4) API-key vault items are readable by the agent, which the replit post admits. Benchmark conflicts are listed in Section 6.
- Plan prices are $0 / $20 / $200 per month (Free / Pro / Max) with Enterprise by sales contact. Ultrabrowse has no published numeric limit.

---

## 1. Feature table

### 1a. Headline marketing features

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| Cross-site agent, no integrations | Agent acts in the user's logged-in websites | "Unlike agents that rely on integrations, Aside uses websites and accounts directly." | index.txt | CLAIMED |
| Agent sign-in via autofill | Agent logs in through the vault, never sees the password | "Aside lets agents sign in through autofill without exposing your credentials to the AI." | index.txt | CLAIMED |
| Sensitive-action gating | Payments, posts, messages wait for the user | "Sensitive actions like payments, posts, and messages wait for your confirmation." | index.txt | CONFLICT (see 6.1) |
| Sandbox guardrails | OS isolation of filesystem and network | "It isolates filesystem and network access with sandbox guardrails." | index.txt | CLAIMED |
| Bring-your-own model | ChatGPT/Claude subscription or API key | "You can use your ChatGPT or Claude subscription, or bring your own API key." | index.txt | CLAIMED |
| Post-quantum install key | PQ protection of installation key, macOS 26+ with Secure Enclave | "Post-quantum installation-key protection is available for new installations on supported Macs with Secure Enclave running macOS 26 or later" | index.txt | CLAIMED |
| Personal work assistant | Positioning beyond the browser | "Aside is a personal work assistant that started as a browser." | blog_aside-computer-use-ranks-number-one-in-cua-driver-bench.txt | CLAIMED |
| "Real browser" bot-evasion | Runs in the user's real browser profile | "It is a real browser, so it does not get detected as a bot." | blog_how-we-built-the-sota-browser-agent-that-outperforms-fable.txt | CLAIMED |
| Benchmark #1 | Top score on three browser-agent benchmarks | "Aside ranked #1 on Online-Mind2Web, BU-Bench-V1, and Odysseys, surpassing OpenAI, Anthropic, and Browser Use." | features_browser-agent.txt | CLAIMED (see 6.4) |
| Ultrabrowse upsell | Deep-research mode | "For deep research or complex tasks, turn on Ultrabrowse ." | features_browser-agent.txt | CLAIMED |
| Ultrabrowse typo on page | Page says "Ultrawork needs Ultrabrowse" | "Ultrawork needs Ultrabrowse" | features_browser-agent.txt | Typo, not a feature |

### 1b. Browser features

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| Ask AI | Start a task from the new-tab omnibox | "Use `Ask AI` when you want to start a task from the browser UI." | help_browser-basics.md | CLAIMED |
| Ask Aside hotkey | Opens side panel with current page | "Use `Cmd/Ctrl+E` to start `Ask Aside`." | help_browser-basics.md | CLAIMED |
| Side panel with page context | Current page attached to task | "Use the side panel when the current page should become task context." | help_side-panel.md | CLAIMED |
| Split tabs | Two panes side by side | "Use split tabs when you need to keep two pages visible while Aside works" | help_browser-basics.md | CLAIMED |
| Text and lasso shortcuts | Summarize, Translate, Copy code, Search image | "Selection shortcuts are on by default." | help_browser-basics.md | CLAIMED |
| Lasso chat | Persistent chat on a page selection | "Keeps a persistent chat for the current page selection." | changelog_components.md (v1.26.804.1737) | CLAIMED |
| Pinned tabs | Pinned tab area, synced | "Added Pinned Tabs." / "Your Pinned Tabs can now sync through the cloud." | changelog_native.md (v1.0.630.1; v1.0.719.1) | CLAIMED |
| Vertical sidebar and tabs | Floating sidebar on hover | "The floating vertical tab sidebar now appears when you hover near the left edge of the browser." | changelog_native.md (v1.0.630.1) | CLAIMED |
| Tab Switcher | Ctrl+Tab switcher | "Press `Ctrl + Tab` to open the switcher." | changelog_native.md (v1.0.719.1) | CLAIMED |
| Tab search | Search open tabs from sidebar | "Adds tab search from the sidebar, with a floating bubble and quick actions." | changelog_native.md (v1.0.623.1) | CLAIMED |
| Agent Tabs | Tabs opened by agents grouped together | "Selecting an agent tab now lets you use it as a regular page without pressing Take over." | changelog_native.md (v1.0.914.1) | CLAIMED |
| Agent tab cleanup | Idle agent tabs auto-close | "Aside automatically closes tabs it used for tasks." / "Clean up agent tabs ... After 2 hours" | blog_test-and-debug-replit-app-with-ai-agent.txt | CLAIMED |
| Background agent tabs | Agent does not take focus | "so tabs opened by the agent do not take focus, open popups, or interrupt the user" | blog_how-we-built-the-sota-browser-agent-that-outperforms-fable.txt | CLAIMED |
| Profiles | Several profiles under one account | "Use one Aside account with multiple browser profiles." | changelog_native.md (v1.0.1022.1) | CLAIMED |
| Browser import | Bookmarks, history, cookies, passwords, extensions from other browsers | "Aside can import:" (then list: Browsing history, Cookies, Bookmarks) | help_get-started.md | CLAIMED |
| Ad blocker | Filter-list ad blocking, on by default at setup | "The ad blocker now follows rules that block ads based on where they load from" / "Ad blocking and default filters turn on during setup." | changelog_native.md (v1.0.1125.1); changelog_components.md (v1.26.921.1617) | CLAIMED |
| Local translation | On-device page/selection translation | "Adds local context-menu translation for selected page text." | changelog_components.md (v1.26.804.1737) | CLAIMED (see VT-40) |
| Mini Popup | Global-hotkey mini chat from any app | "Open Ask Aside from any app using a configurable global shortcut." | changelog_native.md (v1.0.825.1) | CLAIMED |
| Screen capture | Viewport, full page, element, or area PNG | "Right-click > Capture, or Cmd+Shift and drag, to grab the viewport, the full page, a hovered element, or a free-form area." | changelog_components.md (v1.26.824.1341) | CLAIMED |
| Auto PiP | Video pops out when switching tabs | "Added Auto PiP." | changelog_native.md (v1.0.706.1) | CLAIMED |
| Memory Saver | Discards inactive tabs | "Enabled Memory Saver by default to reduce memory usage from inactive tabs." | changelog_native.md (v1.0.910.1) | CLAIMED |
| Keyboard shortcuts | User remapping, Hyper-key on macOS | "Change shortcuts for Aside actions and Mini Popup." | changelog_native.md (v1.0.1022.1) | CLAIMED |
| Streaming DRM | Widevine CDM updater | "Find `Widevine Content Decryption Module`." | help_troubleshooting.md | CLAIMED |
| Chromium base | Chromium 158.0.8127.90 in latest listed build | "Updated Chromium from `156.0.8078.100` to `158.0.8127.90`." | changelog_native.md (v1.0.1125.1) | CLAIMED |
| Dark mode, themes | Forced dark mode, theme refresh | "Applies forced dark mode earlier and reports it through settings." | changelog_native.md (1.0.516.1) | CLAIMED |

### 1c. Agent and task features

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| Task modes | Default or Incognito profile state | "`Incognito` mode | Run the task without normal browser profile state." | help_tasks.md | CLAIMED |
| Permission modes | Read only / Guard / Full access | "`Guard` is the default for new tasks." | help_security.md | CLAIMED |
| Rule values | Allow / Ask / Deny; Deny wins | "Deny takes precedence over ask and allow." | help_security.md | CLAIMED |
| Multi-step tasks | Pause for input, approval, or wait | "A task can keep working through multiple steps, pause for input, ask for approval, or resume after a wait." | help_tasks.md | CLAIMED |
| Queue / Steer follow-ups | Queue for later, or inject into active run | "`Steer`: Aside sends your new message into the active run so the agent can adjust." | help_tasks.md | CLAIMED |
| Final confirm | Pauses before pay/post/send | "To have Aside ask you before it pays, posts or sends anything, turn on Final confirm in the task box. It starts off." | how-to-use-aside.txt | CONFLICT (see 6.1) |
| Wait-and-resume | Stage a message, wait for reply, reopen task | "Have Aside stage the message, wait for the reply, and reopen the task when the answer arrives." | blog_hr.txt | CLAIMED |
| Computer Use (desktop apps) | Agent reads and drives native apps | "Computer Use lets tasks read and control apps on this computer." | help_troubleshooting.md | CLAIMED |
| CU background mode (macOS) | Works without taking mouse/keyboard | "On a Mac, Aside normally works in the background, so your mouse and keyboard stay yours." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| CU on Windows | Takes over mouse and keyboard | "On Windows, clicking and typing take over the mouse and keyboard until that step ends." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| CU app targeting | `@` mention picks an app | "type @ and the start of its name" | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| CU via iPhone Mirroring | Controls iPhone apps from the Mac | "Aside reaches them through iPhone Mirroring, the Apple app for controlling your iPhone from your Mac." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| CU exclusions | Not in routines or incognito | "It does not run in scheduled routines or incognito tasks." | blog_aside-vs-dia.txt | CLAIMED |
| Aside Code | Experimental, Mac-only coding agent | "an experimental, Mac-only coding agent you turn on under Settings > Experimental" | blog_test-and-debug-replit-app-with-ai-agent.txt | CLAIMED |
| REPL (JS, Playwright-style) | Browser control via JavaScript | "Aside writes Playwright JS code to control browsers" | blog_how-we-built-the-sota-browser-agent-that-outperforms-fable.txt | CLAIMED |
| Routines: cron | Starts a new task on a schedule | "Starts a new task on a schedule." | help_automation.md | CLAIMED |
| Routines: heartbeat | Wakes an existing chat | "Wakes an existing chat and continues it." | help_automation.md | CLAIMED |
| Routine overlap | Skips overlapping runs | "Aside skips overlapping routine runs and pauses routines when their target chat is unavailable." | help_automation.md | CLAIMED |
| Routine suggestions | Drafts from browsing history | "Routine suggestions are draft routines." | help_automation.md | CLAIMED |
| Event-triggered routines | Inbox-driven and event wakes | "Adds event triggers, inbox-driven wakes, and routine filter UI." | changelog_components.md (v1.26.612.1504) | CLAIMED |
| Interval routines | Every N minutes, default 30 | "It repeats every N minutes and defaults to 30" | blog_free-manychat-alternative-instagram-comment-link.txt | CLAIMED |
| Subagents | Child agents, visible in task | "Groups subagent activity inside each task and lets you follow a subagent's live work in the side panel." | changelog_components.md (v1.26.814.1913) | CLAIMED |
| Cross-task messaging | Tasks in same account/project message each other | "Tasks in the same account and Project can find each other and send messages." | changelog_components.md (v1.26.1001.14) | CLAIMED |
| Skills | User or agent-written Markdown procedures | "Aside's built-in skill creator writes the steps to a Markdown file on your computer." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| Projects | Workspace folder, instructions, tasks | "Adds dedicated spaces for work that needs its own files, instructions, and local workspace." | changelog_components.md (v1.26.723.2306) | CLAIMED |
| Ultrabrowse | Long research mode with more planning | "Use `Ultrabrowse` when a task needs source-heavy research, more planning, or careful comparison across pages." | help_ultrabrowse.md | CLAIMED |
| Side chat | Separate chat beside task | "Lets you open a separate chat in the task side panel with the main conversation as context" | changelog_components.md (v1.26.812.1644) | CLAIMED |
| Shared session link | Read-only public snapshot, revocable | "Copy a public link from session detail for a read-only snapshot of the chat" | changelog_components.md (v1.26.826.1414) | CLAIMED |
| PDF and Office | Native PDF; Office upload | "Adds native PDF support" / "Accepts DOC, DOCX, PPT, PPTX, XLS, and XLSX files in chat uploads." | changelog_components.md (v1.26.701.2158; v1.26.710.1610) | CLAIMED |
| Image generation | Generate and edit images in chat | "Generates and edits images in chat." | changelog_components.md (v1.26.820.1844) | CLAIMED |
| Agent runtime install | Node.js, Python, file search installed on demand | "Installs Node.js, Python, and file search from Settings > Agents or `aside runtime install`." | changelog_components.md (v1.26.820.1844) | CLAIMED |
| Interactive terminal | Terminal commands in a task | "Interactive terminal commands work in a task." | changelog_components.md (v1.26.1002.100) | CLAIMED |
| Handle with Aside | Opens Gmail/Slack message in side session | "In Gmail and Slack, click Handle with Aside to open that message in a side panel session." | changelog_components.md (v1.26.903.1631) | CLAIMED |
| Google Sheets / files | Reads and writes sheets and local files | "Aside can read and write Google Sheets, so the log stays somewhere you can sort." | blog_free-manychat-alternative-instagram-comment-link.txt | CLAIMED |
| Channels (remote control) | Start/steer tasks from Slack, Telegram, Discord, iMessage | "Channels let you start and steer tasks from Slack, Telegram or Discord while Aside runs them on your computer." | blog_aside-vs-dia.txt | CLAIMED |
| Local models | Ollama, LM Studio | "Run models on your computer with Ollama or LM Studio." | help_ai.md | CLAIMED |
| Task controls | Model and speed per task | "A new task has controls for mode, permissions, working folder, and model." | help_tasks.md | CLAIMED |
| Credit warnings | Omnibox warning below 20% | "Warns about Aside monthly usage in the omnibox only when less than 20% remains." | changelog_components.md (v1.26.824.1341) | CLAIMED |
| Plan paywall | Shows limits when task needs paid plan | "Shows plan limits when a task needs a paid plan." | changelog_components.md (v1.26.804.1737) | CLAIMED |
| Task notifications | Completion alerts | "Sends task completion notifications when focus is away and opens sessions from notification clicks." | changelog_components.md (v1.26.611.1524) | CLAIMED |

### 1d. Memory

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| Memory | Context from tasks reused later | "Aside keeps context from your tasks and brings it back when your agent needs it." | features_memory.txt | CLAIMED |
| Memory storage | Markdown files on device, editable | "Memory is written in markdown and stored on your device. You can see where it came from. If something is wrong, edit it." | features_memory.txt | CLAIMED |
| Dreaming | Post-task extraction of people, companies, decisions | "Dreaming Aside extracts key details from each task, like people, companies, and decisions." | features_memory.txt | CLAIMED |
| Site-specific memory | Remembers working navigation path per site | "When the agent gets stuck on a website, Aside remembers the path that worked." | features_memory.txt | CLAIMED |
| Memory history and revert | Change log per dream/extraction, with revert | "Revert" / "Revert Dream now" (UI mock) | features_memory.txt | CLAIMED |
| Memory retention | Never / 30 / 90 days for episodic memories | "`Never forget`", "`30 days`", "`90 days`" | help_memory.md | CLAIMED |
| Memory on by default | Memory on, Context Awareness off | "Memory is on by default. Context Awareness is off until you turn it on" | blog_how-to-use-aside.txt | CLAIMED |
| Context Awareness | Opt-in capture of browsing/activity summaries | "Context awareness, which captures your activity, is opt-in and off by default." | blog_aside-vs-claude-in-chrome.txt | CLAIMED (see VT-24) |
| History lookup | Searches visited pages on request | "History lookup is separate and searches pages you have visited." | blog_aside-vs-claude-in-chrome.txt | CLAIMED |
| Local memory engine | Embedding models run locally | "It remembers your work with self-organizing memory, powered by local embedding models." | blog_how-we-built-the-sota-browser-agent-that-outperforms-fable.txt | CLAIMED |
| Memory engine platforms | Runs on macOS 13/14 and non-AVX2 Windows | "The memory engine runs on macOS 13 and 14 and Windows computers without AVX2." | changelog_components.md (v1.26.1122.515) | CLAIMED |

### 1e. Password manager (Aside Vault)

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| Aside Vault | Logins, agent uses without seeing password | "Aside Vault lets your agent sign in and get work done, without ever seeing your passwords." | features_password-manager.txt | CLAIMED (see 6.7, VT-04) |
| API keys are visible | Agent reads API keys off the page | "API keys are different: the agent reads a key off the page to place it, so say where it goes." | blog_test-and-debug-replit-app-with-ai-agent.txt | CLAIMED (boundary) |
| Access policy | Always allow / While unlocked / Never | "`Always allow`" "`While unlocked`" "`Never`" | help_password-manager.md | CLAIMED |
| Default policy | Default is Always allow | "The default is `Always allow`." | help_passwords.md | CLAIMED (see 6.3) |
| Per-item override | Imported items override global policy | "Imported items can override the global policy per item." | help_password-manager.md | CLAIMED |
| Incognito block | No vault access in incognito | "Agents cannot use password manager access in incognito sessions." | help_password-manager.md | CLAIMED |
| Biometric unlock | Touch ID / Windows Hello | "Aside Vault supports Touch ID on macOS and Windows Hello on Windows to unlock the vault." | help_password-manager.md | CLAIMED |
| Audit log | Logs each credential use | "Every credential use is logged so you know what the agent touched." | index.txt | CLAIMED |
| Scoped access | Per-task access | "Give the agent access only to what each task needs." | features_password-manager.txt | CLAIMED |
| Passkeys / FIDO2 / TOTP | Autofill passkeys and OTP | "Supports passkey, FIDO2, and TOTP prompts where the site asks for them." | help_password-manager.md | CLAIMED |
| Agent enrolls 2FA | Agent sets up authenticator without seeing secret | "The agent can enroll the authenticator and fill codes without seeing the secret." | changelog_components.md (v1.26.1021.2359) | CLAIMED |
| Card and identity items | Card fields and identity autofill without returning values | "Aside Vault supports saved payment-card and identity items, not just website logins." | blog_aside-vs-claude-in-chrome.txt | CLAIMED |
| Generated signup password | Vault generates password, agent gets reference only | "The agent receives a reference to that password, not its characters" | blog_aside-vs-claude-in-chrome.txt | CLAIMED |
| Imports | 1Password, Apple Passwords, Bitwarden, Dashlane, LastPass, Chrome; also Edge, Firefox, Proton Pass, NordPass | "Import your passwords and passkeys from your current password manager in one click." | features_password-manager.txt; help_passwords.md; changelog_components.md (v1.26.813.1554; v1.26.1011.1437) | CLAIMED |
| External managers | Connect NordPass / others; agent unlocks | "Connect NordPass and let the agent unlock and autofill from it." | changelog_components.md (v1.26.1011.1437) | CLAIMED |
| Recovery key | 12-word key to reset unlock password | "Enter the 12 words, then set a new unlock password." | help_troubleshooting.md | CLAIMED |
| Vault reset | Creates empty vault if no key | "This creates an empty vault; the passwords in the old vault cannot be recovered." | help_troubleshooting.md | CLAIMED |
| Clipboard clearing | Clears after copying a secret | "Clears the clipboard after you copy a secret." | changelog_components.md (v1.26.824.1930) | CLAIMED |
| Blocks cross-site autofill | Agent cannot fill on other sites | "Blocks cross-site agent autofill." | changelog_components.md (v1.26.721.1635) | CLAIMED |
| Saved cards in iframes | Card autofill across hosted payment frames | "Autofills payment cards across hosted payment iframes." | changelog_components.md (v1.26.610.1628) | CLAIMED |

### 1f. Security and privacy controls

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| Local-first | Account/billing/sync server-side, tasks local | "Aside is local-first." | policy_privacy.txt | CLAIMED |
| Fully encrypted on device (claim) | Vault data encrypted on device | "Your data is fully encrypted on your device." | index.txt | CONFLICT (see 6.2) |
| Key protection | Secure Enclave, TPM, software fallback | "Key protection uses Secure Enclave on Mac or the TPM on Windows when available, with a software-backed fallback." | index.txt | CLAIMED |
| Software P-256 install keys | Macs without Secure Enclave | "Supports software P-256 installation keys on Macs without Secure Enclave while keeping the public key scheme unchanged." | changelog_components.md (v1.26.629.231) | CLAIMED |
| Browser sync key | Aside holds sync key for account | "Browser sync is encrypted with a sync key that Aside keeps for your account." | help_devices.md | CONFLICT (see 6.2) |
| Sandbox toggle | OS-level isolation of commands | "`Sandbox` controls whether commands run with OS-level isolation." | help_security.md | CLAIMED |
| Full-access warning | Must confirm before sandbox off | "A task that needs full access asks you to confirm before turning the sandbox off." | changelog_components.md (v1.26.1020.1855) | CLAIMED |
| Credential store block | Agent cannot read OS credential stores | "The agent cannot read credential stores." | changelog_components.md (v1.26.1010.1739) | CLAIMED |
| Prompt-injection caveat | Admits limits | "The Services may not catch every prompt injection, malicious instruction, or unsafe context." | policy_terms.txt | CLAIMED (disclaimer) |
| Guard mode boundary | Guard covers files, not web actions | "That covers files and folders, not web actions or purchases, so the stop line in your prompt does that job." | blog_test-and-debug-replit-app-with-ai-agent.txt | CLAIMED |
| Analytics toggle | Sharing on by default | "Analytics sharing defaults to on." | help_privacy.md | CLAIMED (see 6.5) |
| Delete history | Time-ranged clear of browsing data | "Delete browsing history" with ranges "Last 15 min" to "All time" | help_privacy.md | CLAIMED |
| Third-party cookies | Allow or block all | "Aside reads the current third-party cookie setting and lets you choose `Allow` or `Block all`" | help_privacy.md | CLAIMED |
| Email-verified recovery | Email code before password recovery | "Requires email verification before password recovery" | changelog_components.md (v1.26.715.1706) | CLAIMED |
| Disposable email blocked | Sign-up filter | "Disposable-email sign-ups are blocked." | changelog_components.md (v1.26.1007.1853) | CLAIMED |
| Device sign-out | Revoke remote devices | "lets you sign out a remote device" | changelog_components.md (v1.26.723.2306) | CLAIMED |
| Channel access | Owner-only by default | "New bots default to owner-only access and receive randomized usernames." | changelog_components.md (v1.26.1107.24) | CLAIMED |
| Training opt-out | No training on user content by default | "By default, we do not use your User Content, Output, browser context, browsing history, password manager data, or files to train AI models." | policy_terms.txt | CLAIMED |
| Zero-retention providers | ZDR/no-training configs | "we configure third-party AI model providers with zero-data-retention, no-training, or equivalent settings" | policy_terms.txt | CLAIMED (see VT-54) |
| Enterprise controls | Who can run agents, shared profiles, vault access | "Control who can run agents, use shared profiles, and access vaults." | pricing.txt | CLAIMED |
| Automatic updates | Auto check, download, install | "The Services may check for, download, and install updates automatically." | policy_terms.txt | CLAIMED |

### 1g. Plans and pricing

| Item | Detail | Exact quote | Source | Status |
|---|---|---|---|---|
| Free tier | $0 | "$ 0 / f o r e v e r" (spacing as extracted) | pricing.txt | CLAIMED |
| Free: credits | 500 per month | "500 credits per month" | pricing.txt | CLAIMED |
| Free: routines | Up to 3 active | "Free plan users can keep up to 3 active routines." | help_automation.md | CLAIMED |
| Free: other | Password manager, personalized memory, bring your own subscription | "Built-in Password manager" / "Personalized memory" / "Bring your own subscription" | pricing.txt | CLAIMED |
| Pro tier | $20 per month | "$ 2 0 / m o n t h" (spacing as extracted); "3x Free usage" | pricing.txt | CLAIMED |
| Pro: includes | Ultrabrowse, unlimited routines, Channels, cloud handoff coming soon | "Cloud handoff (Coming Soon)" | pricing.txt | CLAIMED |
| Pro: models | Priority models where plan allows | "Pro and Max plans include more Aside model access, including priority models where the current plan allows them." | help_ai.md | CLAIMED |
| Max tier | $200 per month | "$ 2 0 0 / m o n t h" (spacing as extracted); "40x Free usage" | pricing.txt | CLAIMED |
| Max: extras | Early access program | "Join early access program" | pricing.txt | CLAIMED |
| Enterprise | Contact sales; seats, billing, API/cron starts | "Start browser agent runs from your app, cron jobs, or internal tools." | pricing.txt | CLAIMED |
| Yearly discount | 20% off | "Monthly Yearly (-20% off)" (no yearly price in text) | pricing.txt | CLAIMED (price not stated) |
| Credit rates | Vary by model and speed; Fast mode costs more | "Credit rates differ by model and speed, so the same task can cost more with a larger model, Fast mode, or a long conversation." | help_subscription.md | CLAIMED |
| Credit renewal | Paid on billing anniversary; Free on UTC month | "Paid-plan credits renew on the subscription's billing anniversary." / "Free-plan credits renew at the start of each UTC calendar month." | help_subscription.md | CLAIMED |
| Add-on credits | Do not expire; roll over | "Purchased add-on credits do not expire. There is no time limit after purchase." | help_subscription.md | CLAIMED |
| Monthly credits | Do not carry over | "Unused monthly plan credits do not carry over." | help_subscription.md | CLAIMED |
| Credit use order | Monthly first, then purchased | "Monthly plan credits are used first." | help_subscription.md | CLAIMED |
| Guest Pass | Referral reward | "both referrer and recipient get 400 credits if both still have an active paid subscription" | changelog_components.md (v1.26.1002.1950) | CLAIMED |
| Ultrabrowse by tier | Pro and up; Free sees upgrade prompt | "On the Free plan, you see an upgrade prompt for Pro." | help_ultrabrowse.md | CLAIMED |
| Ultrabrowse limits | No numeric limit published | "Shows clearer limits for Ultrabrowse and routine creation on the free plan." (no numbers) | changelog_components.md (v1.26.620.1506) | GAP |
| Channels by tier | Pro and Max | "Yes, on Pro and Max." | blog_aside-vs-dia.txt | CLAIMED |
| Computer Use by tier | Now every plan; earlier Max-only | "It is off by default and available on every plan, Free included." (current) vs "available to Max subscribers and experimental accounts" (v1.26.1023.5) | blog_how-to-use-aside-computer-use.txt; changelog_components.md | CONFLICT over time (see 6.6) |
| Credit exhaustion | Buy add-on or change plan from task | "Lets you buy add-on credits or change plan from a credit-exhausted task." | changelog_components.md (v1.26.821.53) | CLAIMED |
| Cancellation | Effective at period end | "If you cancel a paid subscription at period end, Plan & Usage shows the cancellation date." | help_subscription.md | CLAIMED |
| Subscription connections | Connect existing AI plans on any tier | "Connect an existing AI subscription" with ChatGPT, Claude, GitHub Copilot, Grok | help_ai.md | CLAIMED (not tier-gated in text) |

### 1h. Platforms and requirements

| Item | Detail | Exact quote | Source | Status |
|---|---|---|---|---|
| macOS | 15.0 or later | "It requires macOS 15.0 or later, or Windows 10 version 22H2 or later, or Windows 11." | index.txt | CLAIMED |
| Windows | Official since 1.0.914.1; x64 and ARM64 | "Windows installers are available for both x64 and ARM64." | index.txt; changelog_native.md | CLAIMED |
| Apple silicon vs Intel | Separate builds, not universal | "On macOS, Aside now has separate versions for Apple Silicon and Intel instead of a universal binary." | changelog_native.md (v1.0.1022.1) | CLAIMED |
| No iPhone app | Mac and Windows only | "No. Aside runs on Mac and Windows computers." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| CU macOS permissions | Accessibility and Screen Recording | "Accessibility and Screen Recording." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| CU excluded contexts | Not cloud or remote-control tasks | "Tasks running in the cloud or on another device through Remote Control cannot use it." | help_troubleshooting.md | CLAIMED |
| iPhone Mirroring | macOS 15+ on Apple silicon or T2; iOS 18+; not EU | "It is not available in the European Union." | blog_how-to-use-aside-computer-use.txt | CLAIMED |
| Local model endpoints | Default localhost ports | "`http://localhost:11434/v1`" and "`http://localhost:1234/v1`" | help_ai.md | CLAIMED |
| Context Awareness platforms | Mac; Windows capture added later | "Windows can capture app activity and search it with existing history." | changelog_components.md (v1.26.921.1617) | CLAIMED |

### 1i. Developer features

| Feature | Description | Exact quote | Source | Status |
|---|---|---|---|---|
| CLI, MCP, REPL | Three surfaces | "Aside provides a CLI, a Model Context Protocol (MCP) server, and a browser automation REPL." | developers.txt | CLAIMED |
| CLI install (macOS) | Shell installer from releases host | `curl -fsSL https://releases.aside.com/install.sh \| bash` | help_developers.md | CLAIMED |
| CLI install (Windows) | Signed PowerShell installer; publisher check | "download the signed installer, verify its publisher and timestamp, then run it" | help_developers.md | CLAIMED |
| Natural-language tasks | `aside "..."` | `aside "Open localhost:3000 and run a smoke test"` | developers.txt | CLAIMED |
| Resume | `aside session resume <id>` | `aside session resume <session-id> "Continue"` | developers.txt | CLAIMED |
| Session pruning | CLI sessions deleted ~15 min after finish unless saved | "CLI sessions are removed about 15 minutes after they finish" | help_developers.md | CLAIMED |
| Multi-account CLI | Account selection | `aside account list` / `aside --account u1 "Summarize the current page"` | help_developers.md | CLAIMED |
| MCP over stdio | `aside mcp` | "This is a local command, not an HTTP `/mcp` endpoint." | developers.txt | CLAIMED |
| Computer-use MCP | Extra flag | "`aside mcp --computer-use`" | help_developers.md | CLAIMED |
| REPL | Deterministic browser steps with same snapshots as agent | "The difference is that Aside's REPL also gives you the same page snapshots and stable element refs that the browser agent uses" | blog_developers.txt | CLAIMED |
| Skill install into coding agents | Installs aside-browser skill | "`aside skills install` installs the aside-browser skill into Codex, Claude Code, Cursor, or OpenCode." | changelog_components.md (v1.26.902.1713) | CLAIMED |
| Auth path override | Custom CLI credential file | "Without this variable, the CLI uses `~/.aside/cli/auth.json`." | help_developers.md | CLAIMED (see VT-41) |
| Login approval | Approve in app with 8-digit code | "Approve `aside login` from a signed-in Aside browser with an 8-digit code" | changelog_components.md (v1.26.1008.1840) | CLAIMED |
| Public download API | Resolves installers; no sessions | "The public HTTP API documented here resolves browser installer downloads; it does not create or control agent sessions." | developers.txt | CLAIMED |
| Download endpoints | 302 redirects by OS/arch | "`GET /api/download/macos?arch=arm64` resolves the macOS Apple Silicon installer." | developers.txt | CLAIMED |
| Agent-readable docs | llms.txt, openapi, Markdown negotiation | "Request `Accept: text/markdown` on `https://aside.com/`" | developers.txt | CLAIMED |
| Runtime and sessions in CLI | `aside exec`, `settings save-sessions`, `--update` | `aside exec --account u1 -m openai-codex/gpt-5.5 "Plan this workflow"` | help_developers.md | CLAIMED |

---

## 2. Technical claims in the blog posts (quoted)

### 2a. How we built the SOTA browser agent (blog_how-we-built-the-sota-browser-agent-that-outperforms-fable.txt)

- Harness base: "We chose pi-mono/core as the foundation, but we had to build everything else on top of it ourselves (e.g. compaction, skills, hooks, sandbox, REPL, bash, and browser automations)"
- Tool surface: "We have only two core tools: REPL and bash ." and "Aside writes Playwright JS code to control browsers, unlike OpenClaw or Hermes, which use dedicated browser-control toolsets."
- Prompt size: "Ours, including tool definitions, costs 10K tokens. Claude Code burns 20K." and "Playwright MCP spends 13K tokens explaining it."
- Asidewright (own Playwright-compatible library): "Familiar to LLMs: interface is 100% identical to Playwright"; "Lightweight: Each API is an opinionated, thin wrapper around CDP methods. No injected scripts, middle layers, or bloat."; "Token-efficient: up to 80% fewer tokens than agent-browser"; "reports asynchronous events to the agent with steering messages, such as popup opened, download started, and tab closed."
- Snapshot format: "We remove many intermediate elements with heuristics and add information that helps LLMs, such as focus state, iframe ID, and clickable state." and "Aside's output was 70% smaller" (measured on aside.com/sota vs agent-browser).
- Vision fallback: "We added a CUA interface to Asidewright so Aside can use visuals and click coordinates when needed."
- Background tabs: "We patched Chromium's Blink engine so tabs opened by the agent do not take focus, open popups, or interrupt the user's foreground task." (curly apostrophes in source)
- Viewport: "We patched Blink so background tabs opened by the agent always render at 1440x900, regardless of the user's window size."
- Bot evasion: "We modified Chromium internals using the same technique used by Browserbase and Browser Use."
- API reverse engineering: "If the page blocks the normal path, it captures network requests, figures out the internal API, and uses that as a workaround. The request looks identical to the site's own request, so it does not get flagged as a bot."
- Memory: "self-organizing memory, powered by local embedding models."
- Credentials: "Credentials are autofilled into pages without ever being exposed to the model. Sensitive actions wait for your approval."
- Harness provenance: "We built most of our harness from scratch." Model-run scores are labeled "in our run" in the post.
- FAQ: "Q. Will you open-source the browser? No."

### 2b. AI agent that doesn't get blocked (blog_ai-agent-that-doesnt-get-blocked.txt)

- Browser location: "It runs each task in the Aside browser on your computer, in the tabs and profile you already use."
- CAPTCHA solving: "Aside tries CAPTCHAs itself: it ships a solver for checkbox, slider and image CAPTCHAs."
- SMS codes: "Aside read the code from Messages on the Mac and finished the sign-in."
- Passwords: "The agent does not receive the raw password. You keep the secret, and the agent gets a signed-in page to work on."
- Pause on MFA: "When a site asks for MFA, a passkey approval or an identity check, the task pauses and waits for you."
- Final confirm: "For anything that spends money or speaks in your name, turn on Final confirm in the task composer. ... It's off by default."
- Incognito: "The agent gets a session with none of your logins, and Aside Vault stays off, so it can't sign in anywhere."
- Amazon: "Aside does not offer a way around that."

### 2c. Cua Driver Bench (blog_aside-computer-use-ranks-number-one-in-cua-driver-bench.txt)

- Result: "Aside Computer Use passed 88/90 trials on macOS in Cua Driver Bench on AgentEnv , run by Scale ."
- Scores: "With Claude Opus 5.5, it scored 97.8% , well ahead of Cua Driver (74.4%), Codex Computer Use (51.1%), and agent-desktop (47.8%)."
- Cost: "The model cost per full pass was about 208x less , including failed attempts."
- Speed: "With Claude Sonnet 5.5, Aside was also about 6x faster than Codex Computer Use by median trial time."
- Background control: "we put effort into analyzing macOS internals to open and control desktop apps in the background."
- Snapshots: "we applied the snapshot-stabilization approach that we built for Asidewright"
- REPL: "we expose a computer API in our JavaScript REPL, allowing the agent to write code and recover errors without repeating failed actions or recreating the snapshots."
- Harness scope: "Each setup ran 10 tasks 5 times in the foreground and 8 tasks five times in the background, for 90 trials in total."

### 2d. Aside vs Dia (blog_aside-vs-dia.txt)

- Method: "We read each company's own documentation on November 19, 2026, checked every Aside claim against the code of its current release, and collected 85 public first-hand posts and reviews"
- Confirmation: "Aside sends or submits unless you turn on a confirmation step."
- Memory: "Markdown files on your computer that you can open and edit"
- Where a request goes (Aside column): "The task runs on your computer. The model you pick receives the task's context"
- Desktop: "Computer Use lets its agent open and work in the desktop apps on your Mac or Windows PC , outside the browser, and it is available on every plan."
- Routines: "Routines you schedule, run on your computer while it is awake"
- Background on Mac: "On a Mac, Aside does most of this in the background"
- Admission: "Aside's browser-agent scores come from its own runs" and Scale ran the CUA test, "not Aside."
- Models: "Aside's models, your ChatGPT, Claude, GitHub Copilot or Grok plan, an API key, or a local model"

### 2e. Aside vs Claude in Chrome (blog_aside-vs-claude-in-chrome.txt)

- Memory storage: "Aside saves memory as Markdown files on your computer, under your Aside account and not under any one model provider."
- Password flow: "Aside checks the site URL and your access policy before using a matching saved login."
- Default: "the documented default is Always allow."
- Model routing: "Model-agnostic does not mean identical capability."
- Cloud leak caveat: "When you use a cloud model such as Claude, relevant memory can be included in prompts sent to that provider."
- Benchmark: "Opus 5.5 passed 88 of 90 trials with Aside and 62 of 90 with Cua Driver v0.47.10."
- Computer use: "You can keep Claude as your model and let Aside control the desktop apps."

### 2f. Other blog claims

- Replit post (blog_test-and-debug-replit-app-with-ai-agent.txt): "Aside Vault signs in through autofill, so the agent uses the login without receiving the raw password . API keys are different: the agent reads a key off the page to place it."
- Replit post: "New Aside tasks start in Guard mode, which asks before working in folders outside the approved ones."
- Developers post (blog_developers.txt): "Aside can watch Datadog, Sentry, Grafana, Cloudflare, or a custom admin page, then wake the task when the signal changes."
- Manychat post (blog_free-manychat-alternative-instagram-comment-link.txt): "Each run, the agent opens instagram.com in your browser, goes to the post, reads the comments that arrived since the last run, and sends a DM"; "Aside Free ... has no DM cap and no branding because it is not a messaging service; it is your browser sending the messages."
- Best AI browsers (blog_best-ai-browsers.txt): "Only Aside's agent also works in desktop apps on both Mac and Windows."
- How-to (blog_how-to-use-aside.txt): "Routines run while your computer is awake and Aside is running."
- Use-case posts (blog_sales.txt, blog_operations.txt, blog_hr.txt, blog_researchers.txt): "A person still clicks pay" and similar; these are workflow descriptions, not separate features.

---

## 3. Changelog timeline (chronological)

Two tracks exist: the **native browser shell** (`1.0.x.y`, file changelog_native.md) and the **components** bundle (`1.26.MMDD.HHMM`, file changelog_components.md; date in version string matches release date). Several native entries have no date in the source; they are marked undated. Internal component names are in bold.

**Native browser shell**

- 1.0.225.1 (Feb 25, 2026): initial Aside Browser release.
- 1.0.301.1 (Mar 1): vertical-tab bookmarks; Liquid Glass on macOS Tahoe and newer.
- 1.0.303.1 (Mar 3): **App updater** (self-update); browser agent moves into the side panel.
- 1.0.314.1 (Mar 14): import from Chrome, Safari, Arc.
- 1.0.331.1 (Mar 31): **AI Tabs** group design (later renamed Agent Tabs).
- 1.0.415.1 (Apr 16): **Aside account authentication and sync**.
- 1.0.515.1 (May 15): import paths for Firefox, Safari, Chromium, Dia, Atlas, Comet; **account password gate**.
- 1.0.526.1 (May 27): AI Tabs "Take over" action.
- 1.0.531.1 (Jun 1): Windows imports for Chrome, Edge, Arc, Comet.
- 1.0.603.1 (Jun 3): AI Tabs renamed **Agent Tabs**; floating vertical tabs.
- 1.0.619.1 (Jun 20): Safari import; bookmarks-only import.
- 1.0.623.1 (Jun 23): tab search from the sidebar.
- 1.0.630.1 (undated): Pinned Tabs; floating sidebar.
- 1.0.706.1 (undated): **Pinned Tab v2**; Auto PiP; Google OAuth2 fix; Chromium 150.0.7871.47.
- 1.0.713.3 (undated): profile switcher by trackpad.
- 1.0.719.1 (undated): **Tab Switcher** (Ctrl+Tab); Pinned Tab cloud sync.
- 1.0.728.1 (undated): **local profiles** (no onboarding; sign in later for Aside Provider).
- 1.0.825.1 (undated): **Mini Popup**.
- 1.0.910.1 (undated): Memory Saver on by default; Helium import.
- 1.0.914.1 (undated): **Windows officially available**; macOS 27 compatibility.
- 1.0.1022.1 (undated): Windows ARM64 officially supported; separate Apple silicon and Intel builds; **Profiles v2**.
- 1.0.1116.2 (undated): multi-profile import; Kagi search option; Chromium 156.0.8078.100.
- 1.0.1125.1 (undated; latest in corpus): Chromium 158.0.8127.90; ad-blocker rule update.

**Components (agent, password manager, daemon, memory, routines)**

- v1.26.528.1924 (May 27, 2026): initial component release (**agent UI, password manager, landing pages, routines, settings, browser automation, shared UI**).
- v1.26.601.1856 (Jun 1): review-before-action mode. v1.26.602.1729 (Jun 2): external password managers (beyond 1Password).
- v1.26.604.1707 (Jun 3): routine suggestions from browser history.
- v1.26.606.1622 (Jun 6): custom skills; tab search; cross-site autofill block.
- v1.26.611.1524 (Jun 11): searchable model picker; **Intercom** settings feedback.
- v1.26.612.1504 (Jun 12): event-triggered routines.
- v1.26.618.1507 (Jun 18): install page.
- v1.26.619.1734 (Jun 19): pricing pages, plan change UI; Apple Passwords support.
- v1.26.620.1506 (Jun 20): Touch ID setup prompt.
- v1.26.622.1544 (Jun 22): first **Aside Help Center** pages.
- v1.26.624.1450 (Jun 24): DeepSeek and Kimi providers.
- v1.26.626.218 (Jun 25): **AI Gateway** model catalog selection.
- v1.26.627.119 (Jun 26): Grok subscription; **custom providers / Ollama / LM Studio** settings.
- v1.26.629.231 (Jun 29): software P-256 installation keys for Macs without Secure Enclave.
- v1.26.701.2158 (Jul 1): native PDF support; models migrated to **Pi explicit runtime providers**.
- v1.26.708.1707 (Jul 8): built-in **skill creator**.
- v1.26.710.1610 (Jul 10): Office attachments; GPT-5.6 Responses API models.
- v1.26.711.1147 (Jul 11): **MCP servers** with authenticated HTTP connectors.
- v1.26.715.1706 (Jul 15): task approvals; Mistral support.
- v1.26.716.1706 (Jul 16): **Pi native compaction engine**.
- v1.26.723.2306 (Jul 23): **Projects**; Kimi Code; device management.
- v1.26.726.101 (Jul 26): Claude Opus 5; model list pulled from catalog API; background service switched to HTTP/1.1 on Node 26.
- v1.26.730.1655 (Jul 30): sync repair with account password.
- v1.26.804.1737 (Aug 4): **Channels** (Slack and Telegram remote control); /compact; local translation; **PDFium runtime**.
- v1.26.812.1644 (Aug 12): side chat. v1.26.813.1554 (Aug 13): Proton Pass import.
- v1.26.814.1913 (Aug 14): Plan & Usage per-model credit CSV; subagent UI.
- v1.26.818.1059 (Aug 18): Slack and Telegram remote control opens to Pro.
- v1.26.820.1844 (Aug 20): image generation; runtime installs for Node.js and Python.
- v1.26.824.1341 (Aug 24): **Mini popup** (native mini chat); screen capture.
- v1.26.826.1414 (Aug 26): shared session links.
- v1.26.902.847 (Sep 2): Aside models picker; default GPT-5.6 Luna; CLI `skills list/show`.
- v1.26.902.1713 (Sep 2): `aside skills install`; `aside update`.
- v1.26.903.1631 (Sep 3): Handle with Aside (Gmail, Slack).
- v1.26.907.1712 (Sep 7): referral link.
- v1.26.908.1846 (Sep 8): pinned chats; password vault redesign.
- v1.26.914.1644 (Sep 14): **Aside Password Manager renamed Aside Vault**; onboarding rebuild.
- v1.26.916.1738 (Sep 16): Context Awareness is macOS-only at this point.
- v1.26.921.1617 (Sep 21): locked accounts still show logins; Meta Muse provider; Windows Context Awareness.
- v1.26.922.1752 (Sep 22): two-step forgot-password with 12-word recovery key.
- v1.26.923.1843 (Sep 23): GPT-6 Sol and Luna replace GPT-5.6. v1.26.923.310: Claude Opus 5.5.
- v1.26.929.1756 (Sep 29): Claude subscription 1-hour prompt cache.
- v1.26.1001.14 (Oct 1): cross-task messaging.
- v1.26.1002.100 (Oct 2): Guest Pass (400 credits each); one account across Chromium profiles.
- v1.26.1004.105 (Oct 4): **Aside Memory Engine** for all accounts.
- v1.26.1007.1853 (Oct 7): disposable-email block.
- v1.26.1010.1739 (Oct 10): agent cannot read credential stores; page titles and external text cannot inject system messages.
- v1.26.1010.2149 (Oct 10): prompt caching via Vercel, Cloudflare, OpenRouter.
- v1.26.1011.1437 (Oct 11): **NordPass** connect; agent unlocks and autofills.
- v1.26.1020.1855 (Oct 20): full-access requires confirmation before sandbox off; Context Awareness needs Input Monitoring and Screen Recording.
- v1.26.1020.23 (Oct 20): Windows ARM native installer.
- v1.26.1021.2359 (Oct 21): memory injected with each message; TOTP QR capture; Context Awareness available to all accounts (off until enabled).
- v1.26.1023.5 (Oct 23): **Computer Use** (Max subscribers and experimental accounts); reduced signals that let sites detect Aside.
- v1.26.1029.43 (Oct 29): **browser data recovery**; **iMessage** channel; Channels "Only me" mode.
- v1.26.1107.24 (Nov 7): **Computer Use available to all users**.
- v1.26.1110.455 (Nov 10): Claude Fable 5.2, Kimi K3.1.
- v1.26.1111.1046 (Nov 11): GitHub Copilot Auto.
- v1.26.1115.1556 (Nov 15): browser import redesign; horizontal tabs default on new installs.
- v1.26.1118.1753 (Nov 18): GPT-6.2 Astra and Sol; Mac desktop actions faster.
- v1.26.1121.1917 (Nov 21): **new local retrieval engine** for memory; Gemini 4 Neon.
- v1.26.1122.515 (Nov 22): memory engine on macOS 13/14 and non-AVX2 Windows.

---

## 4. Privacy policy: named and unnamed service providers

Named in policy_privacy.txt:

| Provider | Role | Quote | Data |
|---|---|---|---|
| PostHog | Product analytics | "PostHog and Aside analytics systems." | Anonymous ID, events, settings, model provider and model selected, error summaries, feature flags, **email address**, plan, timezone, locale, OS, device model. Only when analytics is enabled. |
| Intercom | Support, feedback, business contact | "Intercom, email, and Aside support systems." | Name, email, company, message, attachments |
| Stripe | Payments, subscriptions, credits | "Stripe and Aside billing systems." | Stripe customer, subscription and payment-intent IDs; card brand, last four, expiry |

Other providers described only by category (not named in the policy):

- Hosting: "Aside account systems", "Aside sync systems", "Aside API systems" (hosting vendor not named; see VT-11).
- Email delivery: "email delivery" (unnamed).
- AI model providers: "Hosted AI model providers receive the model-visible context needed to run the task." Provider names come from help and changelog, not the policy: OpenAI, Anthropic, Google, xAI, OpenRouter, Vercel AI Gateway, Cloudflare AI Gateway, GitHub Copilot, DeepSeek, Kimi, Mistral, Meta (Muse), Command Code, Xiaomi MiMo, Qwen, Grok (help_ai.md; changelog).
- Model-visible context per task: "your prompts, instructions, tool results, selected browser snapshots, selected screenshots, selected files, and assistant responses."
- Sync: "Encrypted vault sync records" and "Encrypted Chromium sync entity data ... Nigori encryption metadata".
- Account recovery: "encrypted recovery backup ciphertext".
- Terms (policy_terms.txt) add a payment processor (unnamed) and "our payment processor".

Other third parties named in the Help Center and changelogs (not in the policy): Google (sign-in, Safe Browsing, Widevine, Chromium), Apple (Apple Passwords, iMessage, iPhone Mirroring), Telegram, Slack, Discord, Notion, Linear, Gmail, Google Sheets, 1Password, Bitwarden, Dashlane, LastPass, Proton Pass, NordPass, Kagi, Scale (ran the Cua Driver Bench).

---

## 5. Verification targets (for code reverse-engineering)

Each target names the claim, where the claim appears, and where in the app to look. Confirm means code should show the stated behavior; refute means code showing otherwise would contradict the claim.

| ID | Claim (quoted) | Source | What to check in the code |
|---|---|---|---|
| VT-01 | "Your data is fully encrypted on your device." | index.txt | Whether browser-sync and vault keys leave the device in a form Aside can decrypt. |
| VT-02 | "Sensitive actions like payments, posts, and messages wait for your confirmation." | index.txt | Default of Final confirm in settings schema (expect off); whether send/submit/pay actions gate without it. |
| VT-03 | "The default is `Always allow`." | help_passwords.md | Default value of the AI access policy; whether autofill runs without per-use prompt by default. |
| VT-04 | "without ever seeing your passwords" / "The agent does not receive the raw password." | features_password-manager.txt; blog_ai-agent | Autofill tool return values; any path where the password string reaches model context or tool output. |
| VT-05 | Post-quantum install key, macOS 26 with Secure Enclave | index.txt | Strings and algorithms in `aside-native.node`, Framework, and daemon: ML-KEM/Kyber, ML-DSA/Dilithium; file names `aside.install.sig` and `aside.install.kem` (named in help_troubleshooting.md). |
| VT-06 | "Hardware-backed E2E encryption" and Secure Enclave / TPM key protection | features_password-manager.txt; index.txt | Calls for `kSecAttrTokenIDSecureEnclave` (macOS) and "Microsoft Platform Crypto Provider" (Windows, named in troubleshooting). Confirm key is non-exportable. |
| VT-07 | "Post-quantum encryption" row in the Vault comparison table (Aside column "Yes") | features_password-manager.txt | Whether vault encryption (not just install key) uses a PQ scheme. |
| VT-08 | Recovery key is 12 words | help_troubleshooting.md; changelog 1.26.922.1752 | Wordlist (BIP-39?), entropy size, and how the recovery backup is encrypted. |
| VT-09 | "Browser sync is encrypted with a sync key that Aside keeps for your account." | help_devices.md; help_troubleshooting.md | Whether the sync key or a wrapped copy is uploaded to Aside servers (`Nigori` metadata). This is the conflict in 6.2. |
| VT-10 | Analytics "email address" in events; "Analytics sharing defaults to on" | policy_privacy.txt; help_privacy.md | PostHog capture payloads: presence of email field; default value of the analytics toggle. |
| VT-11 | Hosting unnamed; "Aside API systems" | policy_privacy.txt | Base URLs in daemon (api hosts, releases.aside.com, aside.com) and DNS/CDN headers (for example Cloudflare or Vercel). |
| VT-12 | "Hosted AI model providers receive the model-visible context"; ZDR settings | policy_terms.txt | Provider base URLs in daemon: api.anthropic.com, api.openai.com, openrouter.ai, api.x.ai, generativelanguage.googleapis.com, api.deepseek.com, api.mistral.ai, GitHub Copilot, and any AI Gateway host. Check for ZDR or no-training headers. |
| VT-13 | Subscription OAuth for ChatGPT, Claude, Copilot, Grok | help_ai.md | OAuth client IDs, redirect URIs (localhost callbacks; changelog mentions callback port conflicts), where refresh tokens are stored. |
| VT-14 | Local models at `localhost:11434` and `localhost:1234` | help_ai.md | Hard-coded defaults for Ollama and LM Studio in daemon. |
| VT-15 | Asidewright: "100% identical to Playwright", "No injected scripts" | blog_how-we-built | Whether a Playwright package is bundled; whether any content script is injected into pages by the agent (contradicts "No injected scripts"). |
| VT-16 | Modified a11y snapshot with "focus state, iframe ID, and clickable state" | blog_how-we-built | Snapshot builder code; ref-ID scheme. |
| VT-17 | Background-tab focus suppression and fixed 1440x900 viewport via Blink patch | blog_how-we-built | Chromium framework symbols or patch markers for agent-tab focus; viewport override constants. |
| VT-18 | "Reduced the signals websites can use to detect Aside" | changelog_components.md (v1.26.1023.5); blog_how-we-built | webdriver flag, `chrome.runtime` or extension resource exposure, CDP-visible strings. |
| VT-19 | "ships a solver for checkbox, slider and image CAPTCHAs" | blog_ai-agent | Solver model files (ONNX or other) in bundle; any outbound solver API calls. |
| VT-20 | "Aside read the code from Messages on the Mac" | blog_ai-agent | Access to `~/Library/Messages/chat.db` or equivalent; Full Disk Access entitlement or prompt. |
| VT-21 | Reverse-engineering site APIs by capturing network requests | blog_how-we-built | CDP Network domain use in agent code; replay logic. |
| VT-22 | Background desktop control "analyzing macOS internals" | blog_cua-bench | Private or undocumented APIs in `Aside Computer Use.app`; event posting to background processes. |
| VT-23 | Computer Use needs Accessibility and Screen Recording | blog_how-to-use-aside-computer-use | Entitlements and TCC usage strings in `Aside Computer Use.app`. Check for Input Monitoring too. |
| VT-24 | Context Awareness is opt-in and "captures your activity" | blog_aside-vs-claude; changelog v1.26.1020.1855 | Event taps, screen capture calls, and where summaries are written and sent (which model provider). |
| VT-25 | Memory uses "local embedding models" and "a new local retrieval engine" | blog_how-we-built; changelog v1.26.1121.1917 | Embedding model files and runtime; confirm no network call during recall. |
| VT-26 | Memory markdown layout (`episodic/`, `companies/`, `projects/`, `users/`, `agent/`, `sites/`, `concepts/`, `MEMORY.md`, `USER.md`, `TAXONOMY.md`) | features_memory.txt (UI mock) | Folder names in code; whether revert and diff use git or another store. |
| VT-27 | Memory extraction subagent tools: "read_file, write_file, edit_file, memory_search, get_time, and read-only Bash" | features_memory.txt (embedded text; data only) | Tool registry for the memory subagent; confirm read-only Bash is enforced. |
| VT-28 | Routines run "while your computer is awake and Aside is running" | help_automation; blog_how-to-use-aside | Scheduler: in-process timer or LaunchAgent / Task Scheduler entries. Absence of OS registration supports the claim. |
| VT-29 | Channels for Slack, Telegram, Discord, iMessage; "owner-only access" default | changelog; blog_aside-vs-dia | Bot token storage; webhook or polling; whether message traffic goes through Aside servers ("durable delivery"). |
| VT-30 | OS-level sandbox for commands; "isolates filesystem and network access" | help_security.md; index.txt | macOS sandbox profile (Seatbelt) rules for network; Windows sandbox mechanism ("terminal sandbox"). Check whether network is restricted or only filesystem. |
| VT-31 | "Guard is the default" and "Deny takes precedence" | help_security.md | Permission evaluation order and default mode constant. |
| VT-32 | "Full access" requires confirmation before sandbox off | changelog v1.26.1020.1855 | Gate in the permission code path. |
| VT-33 | Credential stores unreadable by the agent | changelog v1.26.1010.1739 | Tool or fs allowlist for Keychain, DPAPI, and browser password DBs. |
| VT-34 | Auto-update checks, downloads, and installs | policy_terms.txt | Updater feed URL, signature verification (Sparkle or custom), and install path. |
| VT-35 | Chromium 158.0.8127.90 in `Aside Framework` | changelog_native.md | Version string in the framework binary. |
| VT-36 | Harness built on "pi-mono/core" | blog_how-we-built | `@mariozechner/pi-*` or equivalent package strings in the daemon. Changelog calls it "Pi". |
| VT-37 | Daemon runs on Node 26 | changelog v1.26.726.101 | Node version in the SEA binary. |
| VT-38 | "shared PDFium runtime" | changelog v1.26.804.1737 | PDFium symbols in the libraries or daemon assets. |
| VT-39 | Ad blocker "follows rules" with default filter lists | changelog native 1.0.1125.1; components 1.26.921.1617 | Bundled filter list sources and remote-update URLs. |
| VT-40 | "Adds local context-menu translation" | changelog v1.26.804.1737 | On-device model vs cloud translation endpoint. |
| VT-41 | CLI credential file `~/.aside/cli/auth.json`; `ASIDE_CLI_AUTH_PATH` | help_developers.md | Is the file encrypted or plain JSON? Where is the token stored? |
| VT-42 | Windows installer signed with publisher "CN=AT YOUR SIDE INC, O=AT YOUR SIDE INC" | help_developers.md | Authenticode of `AsideInstaller-x64.exe` and `install.ps1`. Company name in the site is "Aside Computer Inc." |
| VT-43 | Internal pages `aside://components`, `aside://histograms`, `aside://tracing` | help_troubleshooting.md | Routes in `aside_resources` pak. |
| VT-44 | Ultrabrowse adds "more planning" and is plan-gated | help_ultrabrowse.md; pricing.txt | Ultrabrowse flag, its model or reasoning change, and whether the gate is client-side or server-side. |
| VT-45 | Credit rates and plan entitlements | help_subscription.md | Price IDs and entitlement constants in the bundle (monthly and yearly -20%). |
| VT-46 | Computer Use "available on every plan" (since Nov 7) | blog; changelog | Feature flag for CU; any remaining Max checks. |
| VT-47 | "The agent cannot read credential stores" and "Page titles and external text cannot inject system messages" | changelog v1.26.1010.1739 | Prompt construction: whether page text is placed in system or developer roles. |
| VT-48 | "We have only two core tools: REPL and bash" | blog_how-we-built | Full tool registry; count and names (compare with computer-use, memory, and channel tools). |
| VT-49 | "tool definitions, costs 10K tokens" | blog_how-we-built | Size of serialized tool schemas plus system prompt. |
| VT-50 | Benchmark scores (99.0%, 93.0%, 97.8%) | blog posts | Not verifiable by static analysis. Code can show whether the benchmark harness is the product harness. |
| VT-51 | "checked every Aside claim against the code of its current release" | blog_aside-vs-dia | Claim about a third party's audit method; treat as unverified. |
| VT-52 | Incognito disables vault and profile state | help_password-manager.md; blog_ai-agent | Incognito code path for vault access and profile binding. |
| VT-53 | Guest Pass 400 credits each | changelog v1.26.1002.1950 | Constant in billing code or server response shape. |
| VT-54 | OpenRouter requests identify Aside | changelog v1.26.804.1737 ("identifies Aside in OpenRouter request headers") | HTTP-Referer and X-Title headers in OpenRouter client. |
| VT-55 | Install command `curl -fsSL https://releases.aside.com/install.sh \| bash` | help_developers.md | Whether the script verifies a signature or checksum before running. |

---

## 6. Conflicts and gaps between Aside sources

- **6.1 Confirmation default.** index.txt and features text say sensitive actions "wait for your confirmation." how-to-use-aside.txt and blog_ai-agent say Final confirm "starts off" / "It's off by default." blog_aside-vs-dia.txt says "Aside sends or submits unless you turn on a confirmation step." help_password-manager.md says sensitive actions "should still wait for your confirmation when the task asks for approval" (conditional wording). Check VT-02.
- **6.2 Local encryption vs server-held sync key.** index.txt: "Your data is fully encrypted on your device." help_devices.md: browser sync uses "a sync key that Aside keeps for your account." help_troubleshooting.md: "Aside keeps this key for you, so a new device gets it on its own." Check VT-01 and VT-09.
- **6.3 Default password policy.** help_passwords.md: "The default is `Always allow`." help_password-manager.md and blog_aside-vs-claude-in-chrome.txt agree. Marketing describes control ("only where you allow"). Check VT-03.
- **6.4 Benchmark numbers.** features_browser-agent.txt puts "Browser Use 97.7%" in the same chart as Aside's 99.0%, but the blog gives Browser Use OSS as 80% on BU-Bench and does not state a 97.7% value anywhere in the text. The chart also has three benchmark labels (Online-Mind2Web, BU Bench v1, Odyssey) but shows one set of values, and Odyssey has no numeric value in text. Cua Driver results for the same model: 67/90 (blog_aside-computer-use-ranks-number-one-in-cua-driver-bench.txt, "the same model through Cua Driver passed 67/90") versus 62/90 (blog_aside-vs-claude-in-chrome.txt, "62 of 90 with Cua Driver v0.47.10").
- **6.5 Analytics default.** help_privacy.md says sharing defaults to on. policy_privacy.txt collects analytics data "Only when analytics is enabled." These are consistent only if "on" means default-enabled opt-out; the policy does not say which.
- **6.6 Computer Use tier.** Max-only and experimental (v1.26.1023.5, Oct 23), then "Available to all users" (v1.26.1107.24, Nov 7), then "available on every plan, Free included" (blogs, Nov). Current behavior matches the blogs. Earlier builds may still be in the field.
- **6.7 API-key items.** The vault is described as never exposing secrets to the agent (features_password-manager.txt, blog_ai-agent). blog_test-and-debug-replit-app-with-ai-agent.txt says "the agent reads a key off the page to place it." Treat API keys as a boundary, not as protected.
- **6.8 Memory location.** features_memory.txt: stored on your device. blog_aside-vs-claude-in-chrome.txt: stored "under your Aside account and not under any one model provider," then "saves memory as Markdown files on your computer." Probably the same storage, but the wording differs.
- **6.9 Routines location.** Consistent across help and blogs: routines run locally. blog_aside-vs-dia.txt notes a reviewer's claim that routines run "on their servers in the cloud" is wrong. Cloud handoff is "Coming Soon."
- **6.10 Company and domains.** Site: "Aside Computer Inc." Authenticode publisher in help_developers.md: "AT YOUR SIDE INC." Email domains: `asidehq.com` (policy_privacy.txt security contact, manifesto founders contact) and `aside.com` (support). Verify VT-42.
- **6.11 Ultrabrowse.** Feature is described but no numeric limit or model is given anywhere in the text. Gap.
- **6.12 Yearly pricing.** Yearly toggle with "-20% off" but no yearly price in text. Gap.
- **6.13 Pro model access.** help_subscription.md says Pro gets "priority model access where available"; pricing.txt does not list it. Minor.

---

## Open questions and limits

- Everything above is a vendor claim. No binary, network traffic, or account was examined for this catalog.
- The changelog native entries from 1.0.630.1 to 1.0.825.1 and 1.0.910.1 to 1.0.1022.1 have no dates in the source file; dates are marked undated, not inferred.
- Odyssey benchmark values are not present in text (chart image only). Browser Use 97.7% has no supporting text.
- Ultrabrowse, yearly pricing, and tier model lists have no numeric values in the text.
- The Windows CLI installer, pricing, and policy texts were read as published; no live site comparison was done.
- features_memory.txt contains an embedded instruction block inside a UI mock. It was treated as data and not followed. Its tool list is used only as a verification target (VT-27).
- Blog posts describe third-party products (Dia, Claude in Chrome, Replit, Muse, Cua Driver, Fable models). Their statements about those products were recorded as Aside's claims, not as facts.
- No secrets were found in the site text.
