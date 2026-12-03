# What Aside says publicly about its agent (as of 2026-12-03)

A summary, in our own words, of Aside's own public pages: blog, help centre, changelog, pricing. Gathered on 2026-12-03 by a research agent that read web pages only, then checked by the orchestrator. Every point links its source. Most help-centre pages carry no date. Where the [teardown](README.md) found the code does something different, that's noted.

## Reading pages and acting

- The agent mainly reads a trimmed accessibility tree. Elements it can act on get ref IDs plus focus, iframe and clickability details. Aside says its snapshot is about 70% smaller than agent-browser's on the same page. Screenshots and a computer-use mode are the fallback. ([blog, 2026-06-25](https://aside.com/blog/how-we-built-the-sota-browser-agent-that-outperforms-fable)) *Teardown agrees: §3.*
- Its core tools are a JavaScript REPL and bash. The agent drives the browser by writing code against a Playwright-like interface over CDP, which also reports pop-ups, downloads and closed tabs. When the normal route is blocked, it can watch network traffic, work out a site's internal API, and call that directly. (same post)
- Agent tabs work in the background without taking focus, at a fixed 1440×900 viewport. (same post) *Teardown agrees: §3.4.*
- Agent tabs are grouped, and the user can take a tab back from the agent. ([changelog](https://docs.aside.com/changelog/native.md))
- Computer use for desktop apps works from accessibility snapshots, in the background, without taking over the mouse and keyboard. ([blog, 2026-11-11](https://aside.com/blog/aside-computer-use-ranks-number-one-in-cua-driver-bench))

## Planning and tasks

- Built on the open-source pi agent stack, with its own compaction, skills, hooks, sandbox, REPL, bash and browser automation. The system prompt plus tool definitions is about 10K tokens. ([blog, 2026-06-25](https://aside.com/blog/how-we-built-the-sota-browser-agent-that-outperforms-fable))
- Tasks can pause for input or approval and resume. Follow-up messages are either queued or steered into the running task. Chats can have sub-agents. ([help: tasks](https://docs.aside.com/help/tasks.md))
- "Ultrabrowse" keeps the agent working until it's done. ([features](https://aside.com/features/browser-agent)) *Teardown: a toggle that adds a proactivity prompt and the highest thinking level (§1).*

## Memory

- Memory keeps people, companies, decisions and site routes that worked, in folders such as episodic, companies, projects, users, agent, sites and concepts. Stored as markdown on the device, viewable with sources and editable, with a revert for changes made by its consolidation pass. ([features: memory](https://aside.com/features/memory))
- Browsing history can be used as context. Episodic memories can be kept forever, 30 days or 90 days. ([help: memory](https://docs.aside.com/help/memory.md))

## Safety

- Three permission levels per task: read only, a default middle level that asks for unapproved folders, and full access. Tool rules are allow, ask or deny, with deny winning. ([help: security](https://docs.aside.com/help/security.md))
- Payments, posts and messages wait for confirmation, and an optional "final confirm" setting asks before sending, paying, deleting or submitting. ([blog, 2026-11-06](https://aside.com/blog/ai-agent-that-doesnt-get-blocked)) *Teardown: final confirm is off by default and is a prompt rule, not code that blocks the action (§1).*
- The agent triggers sign-in but doesn't receive the raw password; each vault item has an AI-use policy. ([help: password manager](https://docs.aside.com/help/password-manager.md)) *Teardown: the agent could still read a filled value back from the page (§1).*
- Local data is encrypted with keys in the Secure Enclave or TPM. ([homepage](https://aside.com)) *Teardown: API keys, memory and transcripts are plain files (§1).*
- A built-in solver handles checkbox, slider and image CAPTCHAs; harder ones pause for the user. On a Mac the agent can read a texted code from Messages. ([blog, 2026-11-06](https://aside.com/blog/ai-agent-that-doesnt-get-blocked))
- Usage analytics are on by default. ([help: privacy](https://docs.aside.com/help/privacy.md))
- Not found on any public page: prompt-injection defences, approval defaults per action, latency figures.

## Models and price

- Aside's own models, consumer subscriptions (ChatGPT, Claude, Copilot, Grok), API keys for several providers, and local models through Ollama or LM Studio. ([help: AI](https://docs.aside.com/help/ai.md)) *Teardown: the Claude subscription route presents itself as Claude Code (§2.3).*
- Free with 500 credits a month, Pro $20 (3× usage), Max $200 (40×). ([pricing](https://aside.com/pricing))

## Benchmarks (all self-reported)

- Online-Mind2Web 99.0% and BU-Bench-V1 93% with GPT-5.5, and first on Odyssey (score shown only as an image). ([blog, 2026-06-25](https://aside.com/blog/how-we-built-the-sota-browser-agent-that-outperforms-fable))
- Cua Driver Bench 97.8% with Claude Opus 5.5. ([blog, 2026-11-11](https://aside.com/blog/aside-computer-use-ranks-number-one-in-cua-driver-bench))
- The teardown found no benchmark code in the app (§1). Independent work found self-reported live-site scores often don't reproduce ([An Illusion of Progress?](https://arxiv.org/abs/2504.01382)).
