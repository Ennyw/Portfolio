// The ASCII site's journey: his portrait, through the eye, then six rooms. Each room opens to show
// a real screen, and the way out of a room is through that screen into the next one.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Vector3, Fog, DirectionalLight, HemisphereLight, PointLight, StdMat, MeshBasicMaterial, ShaderMaterial, DoubleSide,
  BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, TorusGeometry, LatheGeometry, PlaneGeometry, CircleGeometry, CapsuleGeometry, RoundedBoxGeometry, Vector2, CanvasTexture, VideoTexture, TextureLoader, SRGBColorSpace, NoColorSpace, LinearFilter, RepeatWrapping,
} from './three.js';
import { glyphs } from './glyphs.js';
import { letters } from './models.js';

const PI = Math.PI, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const M = (c, o = {}) => new StdMat({ color: c, roughness: .6, metalness: 0, ...o }), Glow = (c) => new MeshBasicMaterial({ color: c });
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const add = (g, geo, m, p = [0, 0, 0], r = [0, 0, 0], s = 1) => { const o = new Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); g.add(o); return o; };
const box = (g, w, h, d, m, p, r) => add(g, new BoxGeometry(w, h, d), m, p, r), cyl = (g, a, b, h, m, p, r, n = 28) => add(g, new CylinderGeometry(a, b, h, n), m, p, r), ball = (g, R, m, p, s) => add(g, new SphereGeometry(R, 28, 20), m, p, [0, 0, 0], s);
const lathe = (g, pts, m, p, r, n = 40) => add(g, new LatheGeometry(pts.map((q) => new Vector2(...q)), n), m, p, r);
const tex = (w, h, f, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; if (rx) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); } return t; };
const many = (g, geo, m, list, colours) => { const o = new Object3D(), k = new InstancedMesh(geo, m, list.length); list.forEach(([p, r = [0, 0, 0], s = 1], i) => { o.position.set(...p); o.rotation.set(...r); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); o.updateMatrix(); k.setMatrixAt(i, o.matrix); if (colours) k.setColorAt(i, new Color(colours[i % colours.length])); }); k.frustumCulled = false; g.add(k); return k; };
const SW = 4.4, SH = 2.75; // every screen is the same size, so the camera treats them alike

/* ---------- rooms. Each returns { g, bg, ink, acc, light, update(p, t) }; p runs 0..1 as the room opens ---------- */
const rooms = {
  tunnel() { // inside the head: racks of memory, and the old computer it all gets typed on
    const g = new Group(), L = [], cols = ['#ff8a5c', '#d97757', '#7a3a24', '#ffd9c7', '#3a221a'];
    for (let r = 0; r < 34; r++) for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2 + r * .06, R = 6.4 + (i * 7 + r * 3) % 5 * .22; L.push([[Math.cos(a) * R, Math.sin(a) * R, 26 - r * 1.35], [0, 0, a], [.7, 1.25, .5 + rnd() * .7]]); }
    const k = many(g, new BoxGeometry(1, 1, 1), M('#ffffff', { roughness: .5 }), L, cols), rings = [];
    for (let i = 0; i < 7; i++) rings.push(add(g, new TorusGeometry(5.7, .09, 8, 60), Glow('#ff9a6b'), [0, 0, 24 - i * 6]));
    const pc = new Group(); g.add(pc); const cream = M('#efe6d2'), dk = M('#b8ad95');
    add(pc, new RoundedBoxGeometry(5.8, 4.6, 3.2, 4, .28), cream, [0, .15, -1.75]); box(pc, 4.9, 3.25, .3, M('#1a1512'), [0, .1, -.14]); add(pc, new RoundedBoxGeometry(3.4, .5, 2.4, 3, .1), dk, [0, -2.45, -1.7]); add(pc, new RoundedBoxGeometry(6.6, .42, 2.2, 3, .12), cream, [0, -3.0, 1.3], [.1, 0, 0]);
    const K = []; for (let z = 0; z < 4; z++) for (let x = 0; x < 13; x++) K.push([[-2.7 + x * .45, -2.74 + (3 - z) * .035, .62 + z * .44], [.1, 0, 0]]); many(pc, new BoxGeometry(.36, .16, .34), M('#fffaf0'), K, ['#fffaf0', '#fffaf0', '#e8ddc6', '#fffaf0', '#ff7a45']);
    ball(pc, .11, Glow('#ff5427'), [2.3, -1.85, -.1]); for (let i = 0; i < 6; i++) box(pc, .06, .5, .1, dk, [-2.2 + i * .16, -1.85, -.13]);
    return { g, bg: '#120c0a', ink: '#ffe9df', acc: '#ff8a5c', key: '#ffe2cf', far: 14, update(p, t) { k.rotation.z = t * .05; rings.forEach((r, i) => { r.position.z = 26 - ((i * 6 + t * 5) % 42); }); } };
  },

  kitchen() {
    const g = new Group(), steel = M('#c9d8d4', { metalness: .55, roughness: .35 }), white = M('#f3fffb'), mint = M('#7fe0c4'), dark = M('#12382f');
    const tile = tex(256, 256, (x, w) => { x.fillStyle = '#bfeadd'; x.fillRect(0, 0, w, w); x.fillStyle = '#5fae99'; for (let i = 0; i < 4; i++) { x.fillRect(0, i * 64, w, 5); x.fillRect(i * 64, 0, 5, w); } }, 9, 7);
    const chk = tex(128, 128, (x) => { x.fillStyle = '#d9fff2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1d6a57'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }, 11, 22);
    add(g, new PlaneGeometry(34, 26), M('#ffffff', { map: tile }), [0, 6, -4.6]); add(g, new PlaneGeometry(34, 66), M('#ffffff', { map: chk }), [0, -5, 24], [-PI / 2, 0, 0]);
    // the fridge: a real box with a hole in it, so the screen sits inside
    for (const s of [-1, 1]) box(g, .55, 11, 4, white, [s * 2.95, .5, -2]); box(g, 6.45, .6, 4, white, [0, 6.1, -2]); box(g, 6.45, .6, 4, white, [0, -4.7, -2]); box(g, 5.4, 10.6, .3, Glow('#d8fff3'), [0, .6, -3.9]);
    for (const y of [-1.75, 1.95, 4.1]) box(g, 5.35, .1, 3.2, steel, [0, y, -2.1]);
    const food = (x, y, z, k) => { if (k === 0) { cyl(g, .24, .24, .8, M('#fff'), [x, y + .4, z]); cyl(g, .1, .24, .25, M('#fff'), [x, y + .92, z]); cyl(g, .12, .12, .1, M('#ff5427'), [x, y + 1.08, z]); } else if (k === 1) { ball(g, .33, M('#ff5a3c'), [x, y + .32, z]); cyl(g, .03, .03, .18, M('#3aa04a'), [x, y + .7, z]); } else if (k === 2) { cyl(g, .3, .3, .62, M('#ffc928'), [x, y + .31, z]); cyl(g, .32, .32, .1, M('#ff7a45'), [x, y + .66, z]); } else if (k === 3) { ball(g, .42, M('#5fc24e'), [x, y + .4, z], [1, .9, 1]); ball(g, .3, M('#8ee06d'), [x + .2, y + .55, z + .1]); } else { box(g, .75, .42, .6, M('#ff97bf'), [x, y + .21, z], [0, .3, 0]); } };
    [[-2.1, 0], [-1.3, 1], [-.5, 2], [.4, 3], [1.4, 4], [2.2, 0]].forEach(([x, k]) => food(x, 2, -1.4, k)); [[-1.9, 3], [-.8, 4], [.3, 1], [1.05, 1], [1.95, 2]].forEach(([x, k]) => food(x, 4.15, -1.5, k)); [[-2, 4], [-1, 2], [0, 3], [1, 0], [1.9, 1]].forEach(([x, k]) => food(x, -4.4, -1.3, k)); [[-2.1, 1], [-1.4, 1], [.1, 4], [1.6, 3]].forEach(([x, k]) => food(x, -2.95 + .05, -1.6, k)); box(g, 5.35, .1, 3, steel, [0, -2.95, -2.1]);
    const door = new Group(); door.position.set(-3.2, .5, .05); g.add(door); box(door, 6.4, 11.4, .5, white, [3.2, 0, 0]); box(door, 6, 10.9, .2, mint, [3.2, 0, -.3]); box(door, .22, 4.4, .4, M('#ff6a3c'), [5.85, .3, .42]); for (const y of [-3.6, -.6, 2.4]) { box(door, 5.2, .5, .8, steel, [3.2, y, -.75]); for (let i = 0; i < 4; i++) cyl(door, .26, .26, 1, M(['#ffc928', '#ff5427', '#fff', '#5fc24e'][i]), [1.3 + i * 1.2, y + .7, -.8]); }
    box(door, 1.9, 1.2, .08, Glow('#06231c'), [3.2, 2.9, .3]); { const t = tex(256, 160, (x, w, h) => { x.fillStyle = '#04211a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff8a5c'; x.font = '900 104px monospace'; x.textAlign = 'center'; x.fillText('4.0°', w / 2, 116); }); add(door, new PlaneGeometry(1.8, 1.1), new MeshBasicMaterial({ map: t }), [3.2, 2.9, .36]); }
    for (const [x, y, c, a] of [[1.5, 3.3, '#ffe14d', .1], [1.7, 1.2, '#ff97bf', -.12], [2.9, .3, '#fff', .06], [1.4, -1.6, '#ffc928', -.05], [3.6, -2.6, '#8ee06d', .14]]) { box(door, 1.1, 1.1, .06, M(c), [x, y, .29], [0, 0, a]); ball(door, .11, M('#ff5427'), [x, y + .42, .35]); }
    // counters, hanging pans, steam
    for (const s of [-1, 1]) { box(g, 4.6, 3, 22, dark, [s * 7.1, -3.5, 7]); box(g, 5, .3, 22, steel, [s * 7.1, -1.9, 7]); for (let i = 0; i < 4; i++) { const z = 2 + i * 4.6; cyl(g, .95, .85, 1.2, M(i % 2 ? '#ff6a3c' : '#e8f4f0', { metalness: .3 }), [s * 6.3, -1.1, z]); cyl(g, 1, 1, .1, steel, [s * 6.3, -.45, z]); ball(g, .16, M('#12382f'), [s * 6.3, -.3, z]); } cyl(g, .08, .08, 22, steel, [s * 4.6, 6.6, 8], [PI / 2, 0, 0], 10); for (let i = 0; i < 7; i++) { const z = 1 + i * 2.6, o = new Group(); o.position.set(s * 4.6, 6.5, z); g.add(o); o.userData.i = i; cyl(o, .05, .05, 1.5, dark, [0, -.8, 0], [0, 0, 0], 8); i % 2 ? cyl(o, .85, .75, .3, M('#ff8a5c', { metalness: .5, roughness: .3 }), [0, -2.2, 0], [PI / 2, 0, .1]) : lathe(o, [[0, 0], [.4, .1], [.62, .4], [.68, .62]], steel, [0, -2.1, 0]); (g.userData.sw = g.userData.sw || []).push(o); } }
    const steam = many(g, new SphereGeometry(.4, 10, 8), M('#eafff8'), Array.from({ length: 24 }, () => [[0, 0, 0]])), o3 = new Object3D(), inside = new PointLight('#e9fff7', 0, 16, 1.2); inside.position.set(0, 1, 1.4); g.add(inside);
    return { g, bg: '#04201a', ink: '#d4ffef', acc: '#ff8a5c', key: '#f0fff9', far: 17, update(p, t) { door.rotation.y = -ss(.25, .95, p) * 2.15; inside.intensity = 40 * ss(.2, .7, p); g.userData.sw.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.1 + i) * .07; }); for (let i = 0; i < 24; i++) { const k = (t * .22 + i / 24) % 1, s = i % 2 ? 1 : -1; o3.position.set(s * 6.3 + Math.sin(k * 9 + i) * .4, -.2 + k * 5, 2 + (i % 4) * 4.6); o3.scale.setScalar(Math.sin(k * PI) * 1.1); o3.updateMatrix(); steam.setMatrixAt(i, o3.matrix); } steam.instanceMatrix.needsUpdate = true; } };
  },

  restaurant() {
    const g = new Group(), gold = M('#ffc233', { metalness: .6, roughness: .28 }), cloth = M('#ffe9f2'), wine = M('#7a1540'), red = M('#b32a5e');
    add(g, new PlaneGeometry(40, 70), M('#ffffff', { map: tex(128, 128, (x) => { x.fillStyle = '#5a1232'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#ff97bf'; x.lineWidth = 7; x.beginPath(); x.moveTo(64, 0); x.lineTo(128, 64); x.lineTo(64, 128); x.lineTo(0, 64); x.closePath(); x.stroke(); }, 10, 17) }), [0, -5, 22], [-PI / 2, 0, 0]);
    // curtains
    const F = []; for (let i = 0; i < 30; i++) F.push([[-14.5 + i, 4, -7 + Math.sin(i * 1.7) * .35], [0, 0, 0], [.62, 20, .62]]); many(g, new CylinderGeometry(1, 1, 1, 14), M('#ffffff'), F, ['#a8174c', '#c92561', '#8f1040']); for (let i = -3; i < 4; i++) add(g, new TorusGeometry(2.3, .55, 12, 30, PI), red, [i * 4.4, 11.4, -5.6], [0, 0, PI]);
    // the pedestal and the cloche
    cyl(g, 4.1, 4.4, .5, gold, [0, -2.25, -1], [0, 0, 0], 60); lathe(g, [[0, 0], [2.6, 0], [2.2, .3], [1, .6], [.8, 2], [1.4, 2.6], [3.2, 2.9]], wine, [0, -5, -1]); cyl(g, 3.7, 3.7, .12, M('#fff6d6', { metalness: .3 }), [0, -1.95, -1], [0, 0, 0], 60);
    const dome = new Group(); dome.position.set(0, -1.85, -1); g.add(dome); const prof = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * PI / 2; prof.push([Math.cos(a) * 3.45, Math.sin(a) * 4.3]); } const sh = lathe(dome, prof, M('#ffd257', { metalness: .7, roughness: .22, side: DoubleSide }), [0, 0, 0], [0, 0, 0], 64); add(dome, new TorusGeometry(3.45, .14, 12, 70), gold, [0, .05, 0], [PI / 2, 0, 0]); cyl(dome, .16, .22, .5, gold, [0, 4.5, 0]); ball(dome, .48, gold, [0, 5, 0]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (6.6 + (i % 2) * .8), z = 2 + i * 5.2; cyl(g, 1.9, 2.3, 2.9, cloth, [x, -3.5, z]); cyl(g, 1.95, 1.95, .1, M('#ffffff'), [x, -2.02, z]); cyl(g, .13, .13, 1.1, M('#fff3d0'), [x, -1.4, z]); add(g, new ConeGeometry(.13, .45, 10), Glow('#ffcf5a'), [x, -.6, z]).userData.f = 1; lathe(g, [[0, 0], [.35, 0], [.06, .1], [.06, .7], [.4, 1], [.42, 1.6], [.36, 1.9]], M('#ff97bf', { roughness: .15 }), [x + s * -.9, -2, z + .5]); const L = new Group(); L.position.set(s * 5.4, 8.4, z); g.add(L); cyl(L, .04, .04, 4, gold, [0, 2, 0], [0, 0, 0], 6); lathe(L, [[.2, .7], [.5, .6], [1.1, 0]], M('#ff5a92', { side: DoubleSide }), [0, 0, 0]); ball(L, .4, Glow('#ffe6a0'), [0, .05, 0]); }
    const card = (n, s) => tex(256, 170, (x, w, h) => { x.fillStyle = n > 2 ? '#fff' : '#ffc428'; x.fillRect(0, 0, w, h); x.fillStyle = n > 2 ? '#e0452f' : '#5a0a1c'; x.font = '900 50px serif'; x.fillText('★'.repeat(n), 16, 62); x.fillStyle = '#33061a'; for (let i = 0; i < 3; i++) x.fillRect(18, 86 + i * 24, 210 - i * 46, 11); }), cards = [];
    [5, 1, 4, 2, 5, 3].forEach((n) => { const m = new MeshBasicMaterial({ map: card(n), side: DoubleSide }); for (let i = 0; i < 3; i++) { const c = add(g, new PlaneGeometry(1.9, 1.26), m, [0, 0, 0]); c.userData.a = rnd() * 6.3; c.userData.r = 4.4 + rnd() * 2.6; c.userData.y = rnd() * 11 - 3; cards.push(c); } });
    const lamp = new PointLight('#ffe2a0', 30, 20, 1.3); lamp.position.set(0, 4, 5); g.add(lamp);
    return { g, bg: '#24061a', ink: '#ffe3ee', acc: '#ffc428', key: '#ffe9d0', far: 17, update(p, t) { const l = ss(.3, .95, p); dome.position.y = -1.85 + l * 8.4; dome.rotation.z = l * -.28; dome.position.x = l * 1.4; cards.forEach((c, i) => { const a = c.userData.a + t * .16, R = c.userData.r + (1 - p) * 1.5; c.position.set(Math.cos(a) * R, c.userData.y + Math.sin(t * .8 + i) * .4, Math.sin(a) * R * .8 + 1); c.rotation.set(Math.sin(t * .7 + i) * .3, -a * .3 + Math.sin(t + i) * .4, Math.sin(t * .5 + i * 2) * .3); c.visible = c.position.z < 2.6 || Math.abs(c.position.x) > 3.6; }); } };
  },

  files() { // a city of paperwork that tidies itself
    const g = new Group(), blue = M('#3f55ff'), white = M('#ffffff'), yel = M('#ffe14d'), n = 420, to = [], from = [];
    add(g, new PlaneGeometry(80, 90), M('#ffffff', { map: tex(128, 128, (x) => { x.fillStyle = '#0a12c4'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#6f86ff'; x.fillRect(0, 0, 128, 6); x.fillRect(0, 0, 6, 128); }, 26, 30) }), [0, -5, 20], [-PI / 2, 0, 0]);
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, tw = Math.floor(i / 28), k = Math.floor((i % 28) / 2), z = 1.5 + Math.floor(tw / 2) * 3.4; to.push([s * (5.4 + (tw % 2) * 3), -4.7 + k * .74, z, 0]); from.push([(rnd() - .5) * 20, rnd() * 15 - 4.5, rnd() * 26, rnd() * 6]); }
    const page = many(g, new BoxGeometry(2.5, .6, 2.6), white, to.map((p) => [p]), ['#ffffff', '#ffe14d', '#c9d3ff', '#ffffff', '#8ea0ff', '#ff8a5c']), o = new Object3D();
    const T = []; for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, h = 5 + rnd() * 17; T.push([[s * (12 + rnd() * 16), -5 + h / 2, -14 + rnd() * 34], [0, 0, 0], [2.6, h, 2.6]]); } many(g, new BoxGeometry(1, 1, 1), M('#ffffff', { map: tex(64, 128, (x) => { x.fillStyle = '#2233e0'; x.fillRect(0, 0, 64, 128); x.fillStyle = '#ffe98a'; for (let a = 0; a < 4; a++) for (let b = 0; b < 8; b++) if ((a * 7 + b * 5) % 3) x.fillRect(6 + a * 15, 5 + b * 16, 8, 8); }) }), T);
    // the disk: its label is the screen
    const d = new Group(); g.add(d); const body = M('#1b2bff', { roughness: .4 }); add(d, new RoundedBoxGeometry(6.4, 9.6, .7, 3, .18), body, [0, 1.5, -.6]); box(d, 5, 3.5, .12, M('#ffffff'), [0, .1, -.22]); box(d, 5, .38, .14, M('#ff5427'), [0, 1.98, -.2]); box(d, 4.6, 3, .1, M('#1220b8'), [0, 4.6, -.26]);
    const sh = new Group(); d.add(sh); box(sh, 3.6, 3, .2, M('#dfe5ff', { metalness: .5, roughness: .3 }), [0, 4.6, -.14]); box(sh, .8, 2, .22, M('#1220b8'), [.95, 4.6, -.12]); for (const s of [-1, 1]) box(d, .4, .4, .2, M('#0a1490'), [s * 2.8, -2.8, -.2]);
    const old = add(d, new PlaneGeometry(SW + .1, SH + .1), new MeshBasicMaterial({ map: tex(640, 400, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#9fb0ff'; for (let i = 0; i < 6; i++) x.fillRect(30, 70 + i * 58, 580, 5); x.fillStyle = '#0a12a8'; x.font = '700 66px "Comic Sans MS","Segoe Print",cursive'; x.fillText('document (3)', 40, 122); x.fillText('FINAL final', 40, 238); x.fillText('.pdf ???', 40, 354); }) }), [0, .0, .02]);
    return { g, bg: '#0000a0', ink: '#ffffff', acc: '#ffe14d', key: '#ffffff', far: 17, update(p, t) { const e0 = clamp(p * 1.25); for (let i = 0; i < n; i++) { const e = ss(0, 1, clamp(e0 * 1.6 - (i % 53) / 53 * .6)), a = from[i], b = to[i]; o.position.set(mix(a[0], b[0], e), mix(a[1] + Math.sin(t + i) * .3, b[1], e), mix(a[2], b[2], e)); if (Math.abs(o.position.x) < 4.2 && o.position.z > -1) o.position.x += Math.sign(o.position.x || 1) * (4.2 - Math.abs(o.position.x)) * .9; o.rotation.set((1 - e) * a[3], (1 - e) * a[3] * 1.7, (1 - e) * a[3] * .6); o.updateMatrix(); page.setMatrixAt(i, o.matrix); } page.instanceMatrix.needsUpdate = true; sh.position.x = -ss(.45, .9, p) * 1.2; old.visible = p < .93; } };
  },

  vault() {
    const g = new Group(), st = M('#7fd8a0', { metalness: .6, roughness: .32 }), dk = M('#0d4a2c'), gold = M('#ffd54a', { metalness: .55, roughness: .28 });
    // the wall, as a ring around the doorway
    const plate = []; for (let y = -6; y < 9; y++) for (let x = -9; x <= 9; x++) if (Math.hypot(x * 1.7, y * 1.5 - .6) > 5.1) plate.push([[x * 1.7, y * 1.5, -1.6 - ((x * 3 + y * 5) % 2 === 0 ? .15 : 0)]]); many(g, new RoundedBoxGeometry(1.6, 1.4, 1, 2, .08), M('#ffffff', { metalness: .3 }), plate, ['#155a37', '#1b6d43', '#114a2d']);
    add(g, new TorusGeometry(4.6, .5, 16, 70), st, [0, .3, -1]); const B = []; for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; B.push([[Math.cos(a) * 4.6, .3 + Math.sin(a) * 4.6, -.5], [PI / 2, 0, 0]]); } many(g, new CylinderGeometry(.16, .16, .24, 10), gold, B);
    add(g, new PlaneGeometry(60, 60), M('#0f5a34'), [0, -5, 20], [-PI / 2, 0, 0]);
    const C = []; for (let i = 0; i < 520; i++) { const a = rnd() * PI * 2, R = 2 + Math.sqrt(rnd()) * 9, x = Math.cos(a) * R, z = Math.sin(a) * R * .9 + 5; const h = Math.max(0, 2.6 - Math.abs(Math.abs(x) - 6.4) * .8); if (Math.abs(x) < 3.2 && z > 0) continue; C.push([[x, -4.9 + rnd() * h * 1.3, z], [rnd() * .7, rnd() * 3, rnd() * .7]]); } many(g, new CylinderGeometry(.55, .55, .14, 18), M('#ffffff', { metalness: .5, roughness: .3 }), C, ['#ffd54a', '#ffbf1f', '#ffe88a']);
    // gold room behind the door
    add(g, new CylinderGeometry(4.4, 4.4, 7, 40, 1, true), M('#ffcf3a', { side: DoubleSide, metalness: .4 }), [0, .3, -4.8], [PI / 2, 0, 0]); add(g, new CircleGeometry(4.4, 40), Glow('#a06a00'), [0, .3, -8]);
    const S = []; for (let i = 0; i < 200; i++) { const a = PI + rnd() * PI, R = 3.2 + rnd() * .9; S.push([[Math.cos(a) * R, .3 + Math.sin(a) * R, -1.6 - rnd() * 4], [rnd() * 3, rnd() * 3, 0]]); } many(g, new CylinderGeometry(.42, .42, .12, 16), M('#ffffff', { metalness: .4 }), S, ['#ffd54a', '#fff0a8']);
    const door = new Group(); door.position.set(-4.9, .3, -.4); g.add(door); cyl(door, 4.25, 4.45, 1.1, st, [4.9, 0, 0], [PI / 2, 0, 0], 60); cyl(door, 3.3, 3.3, .3, dk, [4.9, 0, .62], [PI / 2, 0, 0], 50); const wheel = new Group(); wheel.position.set(4.9, 0, 1.1); door.add(wheel); add(wheel, new TorusGeometry(1.7, .17, 12, 44), gold); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; cyl(wheel, .11, .11, 1.9, gold, [Math.cos(a) * .95, Math.sin(a) * .95, 0], [0, 0, a - PI / 2], 10); ball(wheel, .26, gold, [Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0]); } ball(wheel, .5, gold, [0, 0, .1]); const bolts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; const b = cyl(door, .22, .22, 1, gold, [0, 0, 0], [0, 0, a - PI / 2], 12); b.userData.a = a; bolts.push(b); }
    const rain = many(g, new CylinderGeometry(.42, .42, .12, 16), gold, Array.from({ length: 60 }, () => [[0, 0, 0]])), o = new Object3D(), R = Array.from({ length: 60 }, () => [(rnd() < .5 ? -1 : 1) * (3.4 + rnd() * 5), rnd(), rnd() * 13, rnd() * 6]), glow = new PointLight('#ffdf70', 0, 18, 1.2); glow.position.set(0, .5, 1.6); g.add(glow);
    return { g, bg: '#021a0d', ink: '#8dffb0', acc: '#ffd54a', key: '#e9ffe9', far: 16, update(p, t) { wheel.rotation.z = -ss(.02, .45, p) * 7; const out = 1 - ss(.25, .45, p); bolts.forEach((b) => { const a = b.userData.a, r = 4 + out * .55; b.position.set(4.9 + Math.cos(a) * r, Math.sin(a) * r, 0); }); door.rotation.y = -ss(.42, 1, p) * 1.95; glow.intensity = 60 * ss(.4, .9, p); for (let i = 0; i < 60; i++) { const q = R[i], k = (t * .23 + q[1]) % 1; o.position.set(q[0], 11 - k * 17, q[2]); o.rotation.set(t * 2 + q[3], t * 1.4 + q[3], 0); o.updateMatrix(); rain.setMatrixAt(i, o.matrix); } rain.instanceMatrix.needsUpdate = true; } };
  },

  lab() {
    const g = new Group(), glass = M('#b99cff', { roughness: .15, metalness: .1 }), lime = M('#c4f53d', { emissive: '#7fb000', emissiveIntensity: .7 }), dk = M('#3a2478'), pink = M('#ff8fc4');
    add(g, new PlaneGeometry(60, 70), M('#ffffff', { map: tex(128, 128, (x) => { x.fillStyle = '#23104f'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#7a55d6'; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(64 + Math.cos(i * PI / 3) * 56, 64 + Math.sin(i * PI / 3) * 56); x.closePath(); x.lineWidth = 7; x.strokeStyle = '#8f6af0'; x.stroke(); }, 15, 18) }), [0, -5, 20], [-PI / 2, 0, 0]);
    box(g, 15, .5, 7, M('#c9b8ff'), [0, -2.5, -1]); for (const s of [-1, 1]) box(g, .6, 2.6, 5, dk, [s * 6.6, -3.8, -1]);
    add(g, new RoundedBoxGeometry(5.6, 4.1, 1.6, 4, .3), M('#e9ddff'), [0, .1, -1.05]); box(g, 4.8, 3.15, .2, M('#0a0420'), [0, 0, -.2]); box(g, 2.6, .5, 1.4, M('#cbb6ff'), [0, -2.1, -1]);
    const bub = [], flask = (x, y, z, k, l) => { const f = new Group(); f.position.set(x, y, z); f.scale.setScalar(k); g.add(f); const pr = [[0, 0], [1.9, 0], [2.05, .2], [.62, 3.1], [.6, 4.4], [.8, 4.5]]; lathe(f, pr, new StdMat({ color: '#cbb4ff', roughness: .1, transparent: true, opacity: .35, side: DoubleSide })); lathe(f, [[0, .1], [1.82, .1], [1.9, .25], [mix(1.9, .62, l), .25 + 2.7 * l], [0, .25 + 2.7 * l]], lime); add(f, new TorusGeometry(.72, .13, 10, 30), pink, [0, 4.45, 0], [PI / 2, 0, 0]); bub.push([x, y, z, k]); return f; };
    flask(-5.6, -2.25, .6, 1.25, .55); flask(5.7, -2.25, .2, 1.35, .7); flask(-1.5, -2.25, 1.6, .3, .6); flask(1.55, -2.25, 1.5, .34, .7); flask(-7.4, -5, 8, 1.7, .6); flask(7.3, -5, 9.5, 1.6, .5); flask(-8.4, -5, 16, 1.5, .7); flask(8, -5, 17, 1.4, .5);
    // pipes over the top, with liquid pulsing through
    const pipe = [[-5.6, 3.4, .6], [-5.2, 4.6, .4], [-3, 4.1, 0], [-1, 3.1, .2], [1, 3.1, .2], [3, 4.3, 0], [5.4, 5, .1], [5.7, 3.9, .2]], P = []; for (let i = 0; i < 90; i++) { const f = i / 89 * (pipe.length - 1), a = Math.min(pipe.length - 2, Math.floor(f)), q = f - a; P.push([pipe[a].map((v, j) => mix(v, pipe[a + 1][j], ss(0, 1, q)))]); } many(g, new SphereGeometry(.3, 12, 10), glass, P); const beads = many(g, new SphereGeometry(.4, 14, 10), lime, Array.from({ length: 9 }, () => [[0, 0, 0]])), o = new Object3D(), bs = many(g, new SphereGeometry(.22, 12, 10), lime, Array.from({ length: 60 }, () => [[0, 0, 0]]));
    // a circuit growing on the wall behind
    const Q = []; for (let i = 0; i < 260; i++) Q.push([[(Math.floor(rnd() * 27) - 13) * 1, Math.floor(rnd() * 17) - 4, -6], [0, 0, rnd() < .5 ? 0 : PI / 2], [1.1, .12, .1]]); const wall = many(g, new BoxGeometry(1, 1, 1), M('#ffffff', { emissive: '#4a2aa0', emissiveIntensity: .8 }), Q, ['#9a78ff', '#c4f53d', '#6b48d8']); add(g, new PlaneGeometry(60, 40), M('#1d0e44'), [0, 6, -6.6]);
    return { g, bg: '#120726', ink: '#ece2ff', acc: '#c4f53d', key: '#f3eaff', far: 17, update(p, t) { wall.count = Math.floor(260 * clamp(.15 + p)); for (let i = 0; i < 9; i++) { const f = ((t * .12 + i / 9) % 1) * 89, q = P[Math.floor(f)][0], r = P[Math.min(89, Math.floor(f) + 1)][0], k = f % 1; o.rotation.set(0, 0, 0); o.position.set(mix(q[0], r[0], k), mix(q[1], r[1], k), mix(q[2], r[2], k)); o.scale.setScalar(1); o.updateMatrix(); beads.setMatrixAt(i, o.matrix); } for (let i = 0; i < 60; i++) { const [x, y, z, s] = bub[i % bub.length], k = (t * .3 + i * .173) % 1; o.position.set(x + Math.sin(i * 9 + k * 6) * .35 * s, y + (3 + k * 5.5) * s, z); o.scale.setScalar(s * (.4 + (i % 5) * .25) * Math.sin(k * PI)); o.updateMatrix(); bs.setMatrixAt(i, o.matrix); } beads.instanceMatrix.needsUpdate = bs.instanceMatrix.needsUpdate = true; } };
  },
};

/* ---------- running it ---------- */
export const LEN = { face: 1.4, room: 1.95, end: 1.2 };
export function startWorld(canvas, { rooms: order, mono, still }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); renderer.autoClear = false; renderer.setClearColor(0, 1);
  const ascii = glyphs(renderer, mono), scene = new Scene(), front = new Scene(), cam = new PerspectiveCamera(50, 1, .1, 90);
  const hemi = new HemisphereLight('#ffffff', '#443355', 1.15), key = new DirectionalLight('#fff', 2.3); key.position.set(-5, 9, 10); scene.add(hemi, key); scene.background = new Color(); scene.fog = new Fog('#000', 14, 62);

  /* his portrait: the visitor from the character select, in relief, and you fly in through his glasses */
  const face = new Group(); scene.add(face); const FW = 8, FH = 10, eye = [.626, 1.237], photos = new URL('../photos/', import.meta.url).href, ft = new TextureLoader().load(photos + 'man-cut.webp'); ft.colorSpace = SRGBColorSpace;
  const sheet = add(face, new PlaneGeometry(FW, FH, 76, 95), new MeshBasicMaterial({ map: ft, transparent: true, alphaTest: .4 }), [0, 1.2, 0]);
  { const i = new Image(); i.src = photos + 'man-depth.png'; i.decode().then(() => { // push the photograph into relief, so he turns with you
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data, p = sheet.geometry.attributes.position, uv = sheet.geometry.attributes.uv;
    for (let k = 0; k < p.count; k++) { const X = (.125 + uv.getX(k) * .76) * (c.width - 1) | 0, Y = (.05 + (1 - uv.getY(k)) * .95) * (c.height - 1) | 0, g = (px[(Y * c.width + X) * 4] / 255 - .5) * 1.5; p.setZ(k, -clamp((1.5 / (1 - g) - 1.5) * 18, -1.1, 1.9)); } p.needsUpdate = true; }).catch(() => {}); }
  const vx = letters('ELLIOT', 4), lm = many(face, new BoxGeometry(.96, .96, .96), M('#ffffff', { roughness: .45 }), vx.map(([x, y, z]) => [[x, y, z]]), ['#fff']), lo = new Object3D(); vx.forEach(([, , z], i) => lm.setColorAt(i, new Color(z > 1 ? '#fff4ec' : '#ff6a3c')));
  const stars = Array.from({ length: 700 }, () => [(rnd() - .5) * 60, (rnd() - .5) * 60, rnd() * 60 - 45, rnd()]), dust = many(scene, new BoxGeometry(.12, .12, .12), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: .35 }), stars.map((s) => [[s[0], s[1], s[2]]]));

  /* the donut at the end */
  const end = new Group(); scene.add(end); { const L = []; for (let i = 0; i < 64; i++) for (let j = 0; j < 20; j++) { const a = i / 64 * PI * 2, b = (j + (i % 2) * .5) / 20 * PI * 2, R = 7.4 + Math.cos(b) * 3; L.push([[Math.cos(a) * R, Math.sin(a) * R, Math.sin(b) * 3], [0, 0, a], .82]); } end.userData.k = many(end, new RoundedBoxGeometry(1, 1, 1, 1, .1), M('#ffffff', { roughness: .4 }), L, ['#d97757', '#fff4ec', '#ff8a5c', '#8a3f26', '#ffd9c7']); }

  /* rooms, built when you are about to need them */
  const loader = new TextureLoader(), list = order.map((o) => ({ ...o, room: null })); let starts = [];
  { let s = LEN.face; for (const r of list) { r.at = s; s += LEN.room; } starts = s; }
  const total = starts + LEN.end;
  const smat = () => new ShaderMaterial({ transparent: true, depthTest: false, uniforms: { t: { value: null }, fit: { value: new Vector2(1, 1) }, dev: { value: 0 }, cell: { value: 12 }, ptr: { value: new Vector3(-9999, 0, 0) }, acc: { value: new Color('#fff') }, time: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;varying vec2 u;uniform sampler2D t;uniform vec2 fit;uniform float dev,cell,time;uniform vec3 ptr,acc;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}
    void main(){vec2 c=floor(gl_FragCoord.xy/vec2(cell,cell*1.6));float k=(1.-u.y)*.55+h(c)*.4;float on=smoothstep(k,k+.05,dev);float d=distance((c+.5)*vec2(cell,cell*1.6),ptr.xy);on*=1.-step(d+h(c)*cell*3.,ptr.z);if(on<.5)discard;vec2 v=(u-.5)*fit+.5;vec3 col=texture2D(t,v).rgb;float e=step(dev,k+.09)*step(dev,.985);gl_FragColor=vec4(mix(col,acc,e*.8),1.);}` });
  function build(r) {
    r.room = rooms[r.name](); scene.add(r.room.g); r.room.g.visible = false;
    r.aspect = r.canvas ? 1.6 : r.ratio || 1.6;
    if (r.canvas) { r.raw = new CanvasTexture(r.canvas); r.raw.colorSpace = NoColorSpace; r.lit = new CanvasTexture(r.canvas); r.lit.colorSpace = SRGBColorSpace; for (const t of [r.raw, r.lit]) { t.generateMipmaps = false; t.minFilter = LinearFilter; } }
    else { r.raw = loader.load(r.video.poster); r.raw.colorSpace = NoColorSpace; r.lit = loader.load(r.video.poster); r.lit.colorSpace = SRGBColorSpace; r.video.preload = 'auto'; r.video.load(); }
    r.back = add(r.room.g, new PlaneGeometry(SW, SH), new MeshBasicMaterial({ map: r.lit, fog: false }), [0, 0, .06]); r.pic = new Mesh(new PlaneGeometry(SW, SH), smat()); r.pic.position.z = .07; r.pic.visible = false; r.pic.material.uniforms.acc.value.set(r.room.acc).convertLinearToSRGB(); r.pic.material.uniforms.t.value = r.raw; r.pic.material.uniforms.fit.value.set(Math.min(1, 1.6 / r.aspect), 1); front.add(r.pic);
  }
  function live(r) { // hand over from the poster to the moving picture once a real frame exists
    if (!r.video || r.on || r.video.readyState < 3) return;
    if (!r.v1) { r.v1 = new VideoTexture(r.video); r.v1.colorSpace = NoColorSpace; r.v2 = new VideoTexture(r.video); r.v2.colorSpace = SRGBColorSpace; for (const t of [r.v1, r.v2]) { t.generateMipmaps = false; t.minFilter = LinearFilter; if (!r.video.requestVideoFrameCallback) t.needsUpdate = true; } }
    if (r.v1.version > 0) { r.on = true; r.pic.material.uniforms.t.value = r.v1; r.back.material.map = r.v2; r.back.material.needsUpdate = true; }
  }

  let W = 0, H = 0, dpr = 1, wide = false, cap = 3;
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === H && dpr === Math.min(devicePixelRatio || 1, cap))) return; W = w; H = h; dpr = Math.min(devicePixelRatio || 1, cap); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); ascii.size(W, H, dpr); wide = W / H > .95; cam.aspect = W / H; }
  const ptr = { x: -999, y: -999, on: 0, tap: -9, dx: 0, dy: 0, sx: 0, sy: 0 };
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = 1; ptr.last = time; }, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); ptr.x = ptr.dx = e.clientX - r.left; ptr.y = ptr.dy = e.clientY - r.top; ptr.on = ptr.held = 1; ptr.tap = time; ptr.last = time; }, { passive: true });
  for (const n of ['pointerleave', 'pointercancel', 'pointerup']) canvas.addEventListener(n, (e) => { ptr.held = 0; if (e.pointerType !== 'mouse' || n === 'pointerleave') ptr.on = 0; });

  const tan = Math.tan(25 * PI / 180), col = new Color(), c2 = new Color(), P = new Vector3(), Q = new Vector3(); let time = 0, S = -1, last = 0, slow = 16, seen = 0, lens = 0, playing = null, api;
  const hold = () => (wide ? Math.max(SW / (2 * tan * cam.aspect * .52), SH / (2 * tan * .66)) : SW / (2 * tan * cam.aspect * .94));
  let r_ = 0;
  function look(px, py, pz, lx, ly, lz, shift, roll = 0) { cam.position.set(px, py, pz); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(lx, ly, lz); const ox = wide ? -.205 * W * shift : 0, oy = wide ? 0 : (r_ < 0 ? .115 : .135) * H * shift; cam.setViewOffset(W, H, ox, oy, W, H); cam.updateProjectionMatrix(); }
  function env(bg, ink, acc, k, near = 14) { col.set(bg); scene.fog.color.copy(col); scene.background.copy(col); scene.fog.near = near; c2.copy(col).convertLinearToSRGB(); ascii.cu.bg.value.set(c2.r, c2.g, c2.b); c2.set(acc).convertLinearToSRGB(); ascii.cu.acc.value.set(c2.r, c2.g, c2.b); c2.set(ink).convertLinearToSRGB(); ascii.cu.ink.value.set(c2.r, c2.g, c2.b); key.color.set(k); }

  function draw(s, dt) { // s: position along the journey, in screens
    time += dt; ptr.sx += ((ptr.on ? ptr.x / W * 2 - 1 : Math.sin(time * .4) * .4) - ptr.sx) * Math.min(1, dt * 4); ptr.sy += ((ptr.on ? ptr.y / H * 2 - 1 : Math.sin(time * .53) * .25) - ptr.sy) * Math.min(1, dt * 4);
    let r = null; for (const q of list) if (s >= q.at && s < q.at + LEN.room) r = q;
    for (const q of list) { const near = s > q.at - 1.6 && s < q.at + LEN.room; if (near && !q.room) build(q); if (q.room) { q.room.g.visible = q === r; q.pic.visible = false; } }
    face.visible = s < LEN.face; end.visible = s >= starts; dust.visible = !r || r.name === 'tunnel'; let glitch = 0, shade = 0;
    if (face.visible) {
      r_ = -1; const d = ss(.35, 1, s / LEN.face), e = d * d * d, z0 = wide ? 13.5 : Math.max(10.6, 3.5 / (tan * cam.aspect)), ex = eye[0] + ptr.sx * .1, ey = eye[1] + 1.2 - ptr.sy * .05;
      const turn = 1 - ss(0, .3, d); sheet.rotation.set(ptr.sy * .07 * turn, ptr.sx * .3 * turn, 0);
      look(mix(ptr.sx * .9, ex, ss(0, .5, d)), mix(1 - ptr.sy * .4, ey, ss(0, .5, d)), mix(z0, .03, 1 - Math.pow(1 - d, 2.6)), mix(0, ex, ss(0, .4, d)), mix(1, ey, ss(0, .4, d)), -4 * (1 - d) - .5, wide ? 0 : 1 - ss(.1, .6, d)); r_ = 0;
      const ls = wide ? .19 : Math.min(.19, z0 * tan * cam.aspect * 2 * .8 / 57), fly = ss(.02, .55, d); for (let i = 0; i < vx.length; i++) { const [x, y, z] = vx[i], b = Math.max(0, 1 - Math.max(0, time * 1.1 - (x + 30) * .012 - y * .02)); lo.position.set(x * ls * (1 + fly * 2.6), (y - 6) * ls - 2.45 - fly * 3 + b * b * 9, z * ls + 1.4 + fly * (i % 7)); lo.rotation.set(b * 4 + fly * (i % 5), fly * (i % 3) * 2, 0); lo.scale.setScalar(ls); lo.updateMatrix(); lm.setMatrixAt(i, lo.matrix); } lm.instanceMatrix.needsUpdate = true; if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
      env('#15110f', '#fff4ec', '#ff8a5c', '#fff0e6'); hemi.intensity = 1.3; glitch = ss(.9, 1, d); shade = 0;
    } else if (r) {
      const p = (s - r.at) / LEN.room, m = r.room, d0 = hold(), arr = 1 - Math.pow(1 - clamp(p / .4), 2.4), out = ss(.84, 1, p), o = out * out, open = clamp((p - .1) / .34), dist = mix(mix(d0 + m.far, d0, arr), .55, o), sway = (1 - o), cur = 1 - arr;
      m.update(open, time); look(ptr.sx * .55 * sway + Math.sin(p * 9) * cur * 1.6, -ptr.sy * .3 * sway + cur * 2.2, dist, ptr.sx * -.1 * sway, 0, -1, ss(.02, .4, p) * (1 - o), Math.sin(p * 7) * cur * .07);
      env(m.bg, m.ink, m.acc, m.key, d0 + 10); hemi.intensity = 1.05; const dev = ss(.34, .45, p) * (1 - ss(.86, .93, p)); live(r);
      if (r.draw) { r.draw(time); r.raw.needsUpdate = r.lit.needsUpdate = true; }
      r.back.visible = open > .05; const u = r.pic.material.uniforms; r.pic.visible = dev > .001; u.dev.value = dev * 1.05; u.time.value = time; u.cell.value = ascii.cu.cell.value.x;
      const fresh = ptr.on && (ptr.held || time - ptr.last < 1.4); lens += ((fresh ? (wide ? 90 : 58) : 0) - lens) * Math.min(1, dt * 7); u.ptr.value.set(ptr.x * dpr, (H - ptr.y) * dpr, lens * dpr);
      glitch = Math.max(1 - ss(0, .09, p), ss(.93, 1, p)); shade = wide ? 0 : .12 * ss(.05, .3, p) * (1 - o);
    } else {
      const p = clamp((s - starts) / LEN.end); look(ptr.sx * (1 - p), -ptr.sy * (1 - p), mix(34, -9, ss(0, 1, p)), 0, 0, mix(34, -9, ss(0, 1, p)) - 10, 0, p * 1.4); end.rotation.set(Math.sin(time * .5) * .12, Math.sin(time * .4) * .16, time * .12); env('#15110f', '#fff4ec', '#ff8a5c', '#fff0e6', 10); glitch = 1 - ss(0, .12, p);
    }
    const want = r && s > r.at + LEN.room * .16 ? r : null; if (want !== playing) { if (playing && playing.video) playing.video.pause(); playing = want; } if (playing && playing.video && playing.video.paused) playing.video.play().catch(() => {});
    dust.rotation.z = time * .02; dust.position.z = (cam.position.z * .4) % 20;
    const cu = ascii.cu; cu.time.value = time; cu.glitch.value = glitch; cu.shade.value = shade; const tp = time - ptr.tap; cu.ptr.value.set(tp < 1.3 ? ptr.dx : ptr.x, tp < 1.3 ? ptr.dy : ptr.y, ptr.on ? .75 : 0, tp < 1.3 ? tp + .001 : 0);
    ascii.render(scene, cam); if (r && r.pic.visible) renderer.render(front, cam);
  }
  size(); new ResizeObserver(size).observe(canvas);
  api = { total, starts, list, draw, size, renderer, at: () => S };
  if (!still) requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop); const real = last ? now - last : 16; last = now; const b = canvas.getBoundingClientRect(); if (document.hidden || b.bottom < 0 || b.top > innerHeight || !W) { if (playing && playing.video) { playing.video.pause(); playing = null; } return; }
    const dt = Math.min(.05, real / 1000), to = api.target(); S = S < 0 || Math.abs(to - S) > 4 ? to : S + (to - S) * (1 - Math.exp(-dt * 9)); if (Math.abs(to - S) < .0004) S = to; draw(S, dt);
    // only step down when it is truly struggling; a phone in low power mode runs at 30 and must stay sharp
    slow = slow * .95 + Math.min(real, 200) * .05; if (++seen > 150 && slow > 48 && cap > 1.5) { cap -= .5; seen = 0; slow = 16; size(); }
  });
  return api;
}
