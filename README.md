# Afront

Afront is a free, open-source AI browser. You ask it to do something on the web (find flights, fill in a form, sort your inbox) and it does the clicking for you, in your own browser. It uses your own AI model keys, or models running on your computer, and keeps your data on your machine.

**Status:** planning. Nothing to install yet. The plan is in [docs/](docs/README.md):
- [what Afront will do](docs/product.md)
- [how it's built](docs/architecture.md)
- [the milestones](docs/roadmap.md)
- [how to build the browser](docs/chromium-fork.md)

## What's in this repository

- [`docs/`](docs/README.md) is the product, architecture, build and security documentation.
- [`research/aside-analysis/`](research/aside-analysis/README.md) is a teardown of Aside, a commercial AI browser. It covers how the features work, which providers it uses and how it's built, with [148 screenshots](research/aside-analysis/screenshots/README.md). Afront uses this as a map of features, not as a source of code: see [AGENTS.md](AGENTS.md#clean-room).
