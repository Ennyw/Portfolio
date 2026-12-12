// Refreshes data/contributions.json from GitHub: PR states, the latest release
// of my own tools, and new pull requests I open on someone else's repo.
// New ones are added hidden and only show on the site once merged; set "hidden": false
// in data/contributions.json to show one earlier (and edit its title/desc if you like).
// Runs in GitHub Actions (see .github/workflows/update-contributions.yml). No dependencies.
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../data/contributions.json', import.meta.url);
const USER = 'Ennyw';
const token = process.env.GITHUB_TOKEN;
const headers = { accept: 'application/vnd.github+json', 'user-agent': 'portfolio-updater', ...(token ? { authorization: `Bearer ${token}` } : {}) };

async function gh(path) {
  const r = await fetch(`https://api.github.com/${path}`, { headers });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function prStatus(p) {
  if (p.merged_at) return { status: 'merged', detail: `merged ${day(p.merged_at)}` };
  if (p.state === 'closed') return { status: 'closed', detail: `closed ${day(p.closed_at)}` };
  return { status: 'open', detail: p.draft ? 'draft' : 'awaiting review' };
}

const data = JSON.parse(await readFile(FILE, 'utf8'));
const before = JSON.stringify(data.items);

// 1. tracked pull requests: refresh their status
for (const it of data.items) {
  try {
    if (it.pr) {
      const [repo, n] = it.pr.split('#');
      Object.assign(it, prStatus(await gh(`repos/${repo}/pulls/${n}`)));
      // auto-added PRs appear once merged and disappear if closed unmerged
      if (it.auto) it.hidden = it.status !== 'merged';
    }
    if (it.release) {
      const rel = await gh(`repos/${it.release}/releases/latest`);
      it.version = rel.tag_name;
    }
  } catch (e) { console.warn('skipped', it.title, e.message); }
}

// 2. new pull requests on other people's repos get added automatically
try {
  const res = await gh(`search/issues?q=${encodeURIComponent(`author:${USER} is:pr is:public -user:${USER}`)}&sort=created&order=desc&per_page=30`);
  const known = new Set(data.items.map((i) => i.pr).filter(Boolean));
  const grouped = new Set(data.items.map((i) => i.group).filter(Boolean));
  for (const pr of res.items.reverse()) {
    const repo = pr.repository_url.replace('https://api.github.com/repos/', '');
    const key = `${repo}#${pr.number}`;
    if (known.has(key) || grouped.has(repo)) continue;
    const full = await gh(`repos/${repo}/pulls/${pr.number}`);
    const st = prStatus(full);
    if (st.status === 'closed') continue; // closed without merging: never shown
    data.items.unshift({
      title: repo.split('/')[1], short: pr.title, repo, ref: `PR ${pr.number}`, pr: key, url: pr.html_url,
      desc: pr.title, ...st, auto: true, hidden: st.status !== 'merged',
    });
    console.log('added', key, st.status === 'merged' ? '(shown)' : '(hidden until merged)');
  }
} catch (e) { console.warn('search skipped', e.message); }

if (JSON.stringify(data.items) !== before) {
  data.updated = new Date().toISOString();
  await writeFile(FILE, JSON.stringify(data, null, 2) + '\n');
  console.log('updated');
} else console.log('no changes');
