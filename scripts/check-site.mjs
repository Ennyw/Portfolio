// Checks the pages without a browser: every local file they point to exists, every #link has a target,
// ids are unique, every image has alt text, and each page has what search and link previews need.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];

for (const page of ['index.html', 'classic.html', '404.html']) {
  const html = readFileSync(root + page, 'utf8').replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/g, '');
  const bad = (m) => problems.push(`${page}: ${m}`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) bad(`id "${id}" is used twice`);
  for (const [, url] of html.matchAll(/\s(?:href|src|poster|data-video|data-light|data-dark)="([^"]+)"/g)) {
    if (/^(https?:|data:|mailto:)/.test(url)) continue;
    if (url.startsWith('#')) { if (!ids.includes(url.slice(1))) bad(`${url} points nowhere`); continue; }
    const file = url.split(/[?#]/)[0].replace(/^\//, '');
    if (file && !existsSync(root + file)) bad(`${file} is missing`);
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(tag)) bad(`no alt text: ${tag}`);
  if (page === '404.html') continue;
  for (const need of ['name="description"', 'rel="canonical"', 'property="og:title"', 'property="og:image"', 'name="twitter:card"']) if (!html.includes(need)) bad(`no ${need}`);
  const card = html.match(/property="og:image" content="https:\/\/ennyw\.vercel\.app\/([^"]+)"/);
  if (card && !existsSync(root + card[1])) bad(`${card[1]} is missing`);
}

const { items } = JSON.parse(readFileSync(root + 'data/contributions.json', 'utf8'));
for (const i of items) for (const key of ['title', 'short', 'repo', 'url', 'desc', 'status']) if (!i[key]) problems.push(`contributions.json: "${i.title}" has no ${key}`);

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('Pages, links and previews look right');
