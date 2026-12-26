# Elliot · portfolio

My portfolio, in two flavours:

- **`index.html`** — the nerd version, all in characters: one long flight that starts on my portrait, goes in through the eye and passes through six ASCII rooms. Each room opens (a fridge, a cloche, a floppy disk, a vault...) to show that project's real recording, and you leave through the screen into the next one. `normal/world.js` is the journey, `normal/glyphs.js` turns the 3D scene into characters, `normal/nerd.js` adds the words. The torus, fire, coins and man page are below it.
- **`classic.html`** — the normal version, for people who prefer pictures: seven photographic sets, one per project, with the real app playing on the screen in each. The sets are 3D scenes rendered in Blender with Cycles, each under three lights and with a depth map; the browser blends the light as you scroll, shifts the picture by depth and maps the video onto the screen (`normal/photo.js`, `normal/walk.js`, `normal/main.js`, images in `photos/`).

First-time visitors pick which one they want on a character select where one photograph is split in two, real on one side and drawn live in characters on the other (`normal/select.js`). `index.html?choose` shows it again. Without WebGL both pages fall back to the same words with still pictures.

`normal/three.js` is a trimmed [three.js](https://threejs.org) bundle (MIT), used by the ASCII version. The normal version's font is Hanken Grotesk (OFL).

Featured work: [KC — Kitchen Check](https://github.com/Ennyw/kc-kitchen-check) and Maitre, with shorter pieces on [DiskMind](https://github.com/Ennyw/diskmind), [Gigsy](https://github.com/Ennyw/Gigsy), [Compact Lab](https://github.com/Ennyw/compact-lab-mcp), [1 in 100](https://github.com/Ennyw/1-in-100) and [LovelaceLM](https://github.com/Ennyw/lovelacelm).

The cover film on the classic page (43 seconds: a to-do list of boring jobs, ticked off by five projects) and the clips of each app use recordings of the real apps with made-up data, rendered with code: see [`film/README.md`](film/README.md).

The open-source results on both pages come from `data/contributions.json`. A scheduled GitHub Action (`.github/workflows/update-contributions.yml`, every 6 hours or on demand) refreshes pull request statuses and release versions from the GitHub API and picks up new pull requests I open on someone else's public repo; those stay hidden until they are merged. Manual entries (my own tools, proposals and grouped PRs) live in the same file and survive updates. Vercel redeploys when it commits.

## Checks

`node scripts/check-site.mjs` looks for missing files, dead `#links`, repeated ids, images without alt text and missing search or link-preview tags. It runs with the contact form tests on every push (`.github/workflows/checks.yml`). `vercel.json` sets the security and caching headers, and `img/card.jpg` is the picture shown when the site is shared.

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

The visitor on the character select is rendered from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatar library (MIT).
