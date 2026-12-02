# Product

## What Afront is

Afront is a free, open-source web browser with an AI agent built in. You tell it what you want ("book a table for two on Friday", "compare these three laptops", "clear out my newsletters") and the agent does the work in your own browser. It uses the sites you're already signed in to, so you don't need to set up integrations.

The goal is to match what the best commercial AI browsers do, with four differences:

1. **Free and open source.** There's no subscription and no credits. You bring your own model: an API key from Anthropic, OpenAI, Google, OpenRouter or another provider, or a model running on your own computer through Ollama or LM Studio.
2. **Local-first.** Your history, memory, passwords and task transcripts stay on your computer. Afront runs no servers that your data has to pass through.
3. **Encrypted for real.** Everything sensitive at rest is encrypted, not just some of it. That covers API keys, memory, transcripts and the password vault.
4. **Safety rules enforced by the browser, not only by the prompt.** Actions such as paying, sending, posting and deleting are stopped by Afront's own code until you approve them. A model that ignores its instructions still can't do these things on its own.

## Who it's for

- **People who want an AI browser without a subscription.** Most of them aren't developers, so installing, setup and everyday use must not need a terminal.
- **People who care where their data goes.**
- **Developers who want to extend the agent** with tools (MCP), skills, or a command-line interface.

## Design

Afront has its own name, look, icons and wording. It should feel as polished and calm as the best AI browsers. It must not copy any of them: no borrowed layouts, artwork, icons or text. See [AGENTS.md](../AGENTS.md#clean-room).

## Feature map

Milestones are defined in [roadmap.md](roadmap.md). "Parity" means the user can get the same job done; it doesn't mean the feature looks or works internally the same.

### The agent

| Feature | What the user gets | Milestone |
|---|---|---|
| Agent chat in a side panel | Chat next to any page. The agent can read the page and act on it. | M1 |
| Tasks | Hand off a job. The agent works in its own background tabs while you keep browsing. There's a list of running and finished tasks with full transcripts. | M2 |
| Approvals | The agent stops and asks before sensitive actions, naming the action and the site. You can approve once, or always for that site. | M1 (basic), M2 (per-site rules) |
| Model choice | Use any provider's API key or a local model. Pick a default model and a fast model for background jobs. | M1 |
| "Ask" from the new tab page | The new tab page is both a search box and an "ask the agent" box. | M2 |
| Quick-ask popup | A global keyboard shortcut opens a small prompt box from anywhere. | M3 |
| Deep research mode | A setting for longer, more thorough runs, with more steps, sub-agents and the highest reasoning level. | M3 |
| Projects | Group chats and tasks with shared instructions and files. | M3 |
| Inbox | Notifications from tasks: finished, needs approval, failed. | M2 |

### Memory and context

| Feature | What the user gets | Milestone |
|---|---|---|
| Memory | The agent remembers your preferences and facts across chats. You can read, edit and delete every memory, which are stored as plain notes. | M3 |
| Memory search | The agent finds relevant memories and past chats when it needs them, using search that runs on your computer. | M3 |
| Browsing history as context | With your permission, the agent can search your history and bookmarks. | M3 |
| Context awareness (opt-in) | A private, encrypted log of what you're working on, so the agent can pick up where you left off. Off by default. | Later |

### Doing things for you

| Feature | What the user gets | Milestone |
|---|---|---|
| Routines | Scheduled tasks, such as "every morning, summarise my unread newsletters". | M3 |
| Password manager | A built-in encrypted vault with autofill. The agent can sign in for you, but it never sees the password itself. Import from other browsers and password managers. | M4 |
| Payments (opt-in) | The agent can fill in saved cards. It needs your approval each time, or can buy without asking under a spending limit you set. | Later |
| Tools and skills | Connect MCP servers. Add skills, which are reusable instructions. | M3 |
| Command line and MCP server | Run Afront's agent from a terminal, or from other AI tools such as Claude Code. | M4 |
| Messaging channels | Message your agent from Telegram, Slack or Discord. | Later |
| Desktop apps (computer use) | Let the agent operate other apps on your computer. macOS first. | Later |

### Browser features

| Feature | What the user gets | Milestone |
|---|---|---|
| A real Chromium browser | Chrome extensions, Chrome-level speed and compatibility, and importing from Chrome, Safari, Firefox, Arc or Brave. | M0 |
| Vertical tabs, split view, tab search | Modern tab management. | M2 |
| Tidy tabs | Automatic tab grouping, plus closing tabs you haven't used in a while (optional). | M3 |
| Select-and-ask | Draw a box around part of a page and ask about it. | M3 |
| Screenshot and translate | Capture a page or region; translate a page on your computer. | M3 |
| Ad and tracker blocking | Built in, on by default. | M2 |
| Sync across devices | Optional and end-to-end encrypted. It can run on a server you host yourself. | Later |

## Non-goals

- **Paid plans, credits or an Afront-run model service.** If a hosted option ever exists, it will be optional and separate.
- **Using consumer chat subscriptions through other apps' sign-in.** Afront only uses access that providers officially allow, such as API keys and approved sign-in flows, and never pretends to be another app.
- **Collecting usage data by default.** Crash reports and usage statistics are opt-in.
