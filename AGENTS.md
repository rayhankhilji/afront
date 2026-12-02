# Afront agent guidelines

Afront is a free, open-source AI browser. People run its agent with their own model keys or with local models, and their data stays on their machine.

## Clean room

`research/aside-analysis/` documents how Aside, a proprietary browser, works. Use it to learn what features exist and how they behave. Never copy Aside's code, prompts, UI text, artwork, icons, names or branding into Afront, and never load files extracted from Aside's app into Afront's build. Write Afront's own implementation, wording and design. When an idea came from the research, say so in the pull request.

## Product rules

- **Local-first.** No Afront-run servers are required. Model calls go straight from the user's machine to the provider they chose. Afront collects no data that leaves the machine unless the user turns it on.
- **The user stays in control.** The agent asks before acting on sensitive things: sending messages, buying things, entering passwords, deleting data. Each request names the action and the site.
- **Credentials.** API keys and passwords live in the OS keychain or an encrypted store, never in plain files or logs.
- **Written for everyone.** Text people read while installing and using Afront must make sense to someone who isn't a developer.

## Git

Use Conventional Commit subjects, such as `feat(agent): add tab grouping tool`. Never commit secrets, build output or `node_modules/`.
