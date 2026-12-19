# Elliot · portfolio

My portfolio, in two flavours:

- **`index.html`** — the nerd version: an ASCII terminal with a cursor-chasing hero, a spinning ASCII torus and doom-fire in the footer. Hand-written HTML, CSS and canvas JavaScript, no framework and nothing to build.
- **`classic.html`** — the normal version, for people who prefer pixels.

First-time visitors pick which one they want in a tiny "choose your visitor" game.

Featured work: [KC — Kitchen Check](https://github.com/Ennyw/kc-kitchen-check) and Maitre, with shorter pieces on [DiskMind](https://github.com/Ennyw/diskmind), [Gigsy](https://github.com/Ennyw/Gigsy) and [Compact Lab](https://github.com/Ennyw/compact-lab-mcp).

The cover film at the top of the classic page (43 seconds: a to-do list of boring jobs, ticked off by five projects) and the clips of each app use recordings of the real apps with made-up data, rendered with code: see [`film/README.md`](film/README.md).

The open-source results on both pages come from `data/contributions.json`. A scheduled GitHub Action (`.github/workflows/update-contributions.yml`, every 6 hours or on demand) refreshes pull request statuses and release versions from the GitHub API and picks up new pull requests I open on someone else's public repo; those stay hidden until they are merged. Manual entries (my own tools, proposals and grouped PRs) live in the same file and survive updates. Vercel redeploys when it commits.

## Contact form

Both pages post the contact form to `/api/contact` (`api/contact.js`), a Vercel function that emails the site owner through [Resend](https://resend.com). The destination address is not stored in the HTML, CSS, JavaScript or this repository.

Set these in Vercel (Project → Settings → Environment Variables) for Production and Preview, then redeploy:

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | API key from resend.com with sending access |
| `CONTACT_TO` | inbox that receives the messages |
| `CONTACT_FROM` | sender Resend accepts, e.g. `Portfolio <onboarding@resend.dev>` |

`onboarding@resend.dev` works without a domain and only delivers to the Resend account owner's inbox; verify a domain in Resend for anything else. Until all three are set, the form shows a clear message and points people to GitHub Discussions.

The handler accepts same-origin `POST` requests, validates and size-limits fields, drops honeypot submissions, rate-limits repeat senders (best effort per warm instance), sends plain text with `reply_to` set to the sender, and never echoes provider errors to the browser.

```sh
node scripts/test-contact.mjs   # 11 tests, no dependencies
```
