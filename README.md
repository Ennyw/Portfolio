# Elliot · portfolio

My portfolio, in two flavours:

- **`index.html`** — the nerd version: an ASCII terminal with a cursor-chasing hero, a spinning ASCII torus and doom-fire in the footer. Hand-written HTML, CSS and canvas JavaScript, no framework and nothing to build.
- **`classic.html`** — the normal version, for people who prefer pixels.

First-time visitors pick which one they want in a tiny "choose your visitor" game.

Featured work: [KC — Kitchen Check](https://github.com/Ennyw/kc-kitchen-check) and Maitre.

The open-source results on both pages come from `data/contributions.json`. A scheduled GitHub Action (`.github/workflows/update-contributions.yml`, every 6 hours or on demand) refreshes pull request statuses and release versions from the GitHub API and picks up new pull requests I open on someone else's public repo; those stay hidden until they are merged. Vercel redeploys when it commits.
