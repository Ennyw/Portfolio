// The ASCII site. With WebGL the page opens with one long flight (world.js); this file supplies
// its words, buttons and menu colours, reusing the plain page underneath, which is also the fallback.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
const nav = $('#nav'), dock = $('.dock'), meta = $('meta[name=theme-color]');
const setTerm = (el, t) => { if ((el.dataset.term || '') === t) return false; if (t) el.dataset.term = t; else delete el.dataset.term; return true; };
let world = null;
function tint() {
  const at = (y) => { if (world && world.box.getBoundingClientRect().bottom > y) return world.term; let t = ''; for (const s of $$('main section')) { const r = s.getBoundingClientRect(); if (r.height && r.top <= y && r.bottom > y) t = s.dataset.term || ''; } return t; };
  if (setTerm(nav, at(26))) meta.content = getComputedStyle(nav).getPropertyValue('--bg').trim();
  if (dock) setTerm(dock, at(innerHeight - 30));
}
addEventListener('scroll', tint, { passive: true }); addEventListener('resize', tint); tint();

function terminal(mono) { // Compact Lab is a command line, so its screen is drawn rather than filmed
  const c = document.createElement('canvas'); c.width = 1120; c.height = 700; const g = c.getContext('2d'), cmd = 'npx compact-lab-mcp check hello.compact'; let at = -1;
  const out = [[1.8, 'Compiling hello.compact', 'ok', '#fff'], [2.5, 'Artifacts verified', '4 circuits', '#fff'], [3.2, 'Cost gate: PASSED', 'max-k 11, 3.0 KB', '#c4f53d']];
  return { canvas: c, draw(time) {
    const t = time % 8; if (Math.abs(t - at) < .05) return; at = t;
    g.fillStyle = '#0a0420'; g.fillRect(0, 0, 1120, 700); g.textBaseline = 'top'; g.font = `600 36px ${mono}`;
    g.fillStyle = '#c4f53d'; g.fillText('$', 50, 60); g.fillStyle = '#fff'; g.fillText(cmd.slice(0, Math.floor(Math.min(1, t / 1.5) * cmd.length)) + (t % 1 < .5 ? '▋' : ''), 96, 60);
    out.forEach(([s, a, b, col], i) => { if (t < s) return; g.fillStyle = col; g.fillText(a, 50, 165 + i * 72); g.textAlign = 'right'; g.fillText(b, 1070, 165 + i * 72); g.textAlign = 'left'; });
    if (t > 4) { g.font = '900 210px "Arial Black",Arial,sans-serif'; g.fillStyle = '#c4f53d'; g.fillText('READY', 40, 430, 1040); }
  } };
}

function build({ startWorld, LEN }) {
  const mono = getComputedStyle(root).getPropertyValue('--mono').trim(), main = $('main'), still = /[?&]still/.test(location.search);
  const box = document.createElement('section'); box.id = 'world'; box.setAttribute('aria-label', 'Selected work');
  box.innerHTML = `<div class="wpin"><canvas aria-hidden="true"></canvas><div class="hud"><div class="on"><div class="hello card"><p><span class="a">~ $</span> whoami</p><p class="big">Elliot. I like seeing ideas all the way through, from the first sketch to something people can use.</p><span class="go">↓ scroll to look inside</span></div></div></div></div>`;
  main.prepend(box); main.id = 'top';
  const hud = $('.hud', box), panes = [hud.firstElementChild]; panes[0].dataset.term = 'night';
  const ROOM = [['film', 'tunnel', 'night'], ['kc', 'kitchen', 'kc'], ['maitre', 'restaurant', 'maitre'], ['diskmind', 'files', 'dos'], ['gigsy', 'vault', 'matrix'], ['compact', 'lab', 'lab']];
  const rooms = ROOM.map(([id, name, term]) => {
    const s = document.getElementById(id), copy = $('.copy', s), pane = document.createElement('div'); if (term) pane.dataset.term = term;
    copy.classList.add('card'); pane.append(copy); hud.append(pane); panes.push(pane);
    const tip = $('.tip', copy); if (tip) tip.textContent = 'touch the picture to see it in characters';
    const story = $('.box', s); if (story) { // the long version opens on request
      const d = document.createElement('dialog'); d.className = 'story'; d.dataset.term = term; d.setAttribute('aria-label', story.dataset.title); d.innerHTML = `<div class="vh"><span>${story.dataset.title}</span><button class="k" type="button">close</button></div>`; d.append(story); document.body.append(d);
      $$('.rv', d).concat(story).forEach((e) => e.classList.add('in'));
      const b = document.createElement('button'); b.type = 'button'; b.className = 'k'; b.textContent = 'details'; $('.btns', copy).append(b); const g = $('.k.go', copy); g.textContent = g.textContent.replace('open the live demo', 'live demo').replace('download for windows', 'download');
      b.addEventListener('click', () => { d.showModal(); d.scrollTop = 0; window.__layout(); dispatchEvent(new Event('resize')); });
      d.addEventListener('scroll', () => dispatchEvent(new Event('scroll')), { passive: true }); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.vh .k')) d.close(); });
    }
    const video = $('video', s), r = { name, term, pane, copy, video }; if (name === 'tunnel') r.ratio = 16 / 9; if (!video) Object.assign(r, terminal(mono)); else { box.append(video); } return r;
  });
  const total = LEN.face + LEN.room * rooms.length + LEN.end; box.style.height = `calc(${total + 1} * 100svh)`;
  // the menu's "work" lands on the first project, already open
  const work = $('#work'); box.append(work); const kcAt = LEN.face + LEN.room * 1.62; work.style.top = `${kcAt * 100}svh`; work.style.height = `${(total - kcAt) * 100}svh`; work.style.scrollMarginTop = '0px';
  const about = $('#about'); about.before($('.stats')); $$('.stats').forEach((e) => e.classList.add('in'));
  window.__layout();
  const api = startWorld($('canvas', box), { rooms, mono, figure: window.__figure, still }); world = { box, term: 'night' };
  api.target = () => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(total, -r.top / Math.max(1, r.height - $('.wpin', box).clientHeight) * total)); };
  function words() {
    const s = api.target(); let on = s < LEN.face * .3 ? 0 : -1, term = 'night';
    api.list.forEach((r, i) => { const p = (s - r.at) / LEN.room; if (p >= 0 && p < 1) { term = r.term; if (p > .06 && p < .88) on = i + 1; r.copy.classList.toggle('open', p > .4); } });
    panes.forEach((e, i) => e.classList.toggle('on', i === on)); world.term = term;
  }
  addEventListener('scroll', () => { words(); tint(); }, { passive: true }); addEventListener('resize', words); words(); tint(); window.world = api;
}

if (root.classList.contains('gl')) {
  const go = () => import('./world.js').then(build).catch((e) => { console.error(e); root.classList.remove('gl'); window.__layout(); });
  const wait = () => root.classList.contains('booting');
  const ready = () => (window.__figure ? go() : setTimeout(ready, 60));
  if (!wait()) ready(); else { const o = new MutationObserver(() => { if (!wait()) { o.disconnect(); ready(); } }); o.observe(root, { attributes: true, attributeFilter: ['class'] }); }
}
