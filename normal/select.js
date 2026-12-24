// Choose your visitor: one photograph, two worlds. On one side it is a photograph; on the other the
// same picture is drawn live in characters. The seam between them follows the pointer.
import { gl2, program, texture, bind, SCENE } from './photo.js';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const RAMP = ' .:-=+*xo#%&@', EDGE = '|/_\\', G = RAMP + EDGE + '01<>{}[]$?', R = RAMP.length;
const FRAG = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform float asp,seam,slant,time,goneA,goneB,cell,arrive;uniform vec2 res;uniform sampler2D tG;uniform vec3 endA,endB;
${SCENE(0)}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lum(vec2 s){return dot(set0(s,asp),vec3(.3,.59,.11));}
void main(){vec2 px=u*res,s=vec2(u.x,1.-u.y);float side=(px.x-seam*res.x)-(px.y-.5*res.y)*slant;vec3 c;
  if(side<0.){vec2 cs=vec2(cell*.6,cell),ci=floor(px/cs),m=(ci+.5)*cs/res,q=vec2(m.x,1.-m.y),e=cs/res*.75;vec3 a=set0(q,asp);float L=dot(a,vec3(.3,.59,.11));
    float x0=lum(q-vec2(e.x,0.)),x1=lum(q+vec2(e.x,0.)),y0=lum(q-vec2(0.,e.y)),y1=lum(q+vec2(0.,e.y));vec2 d=vec2(x1-x0,y0-y1);float ml=length(d);
    vec2 sp=asp<1.?vec2(asp,1.):vec2(1.,1./asp);float far=smoothstep(.62,.7,texture(d0,mid0+(q-.5)*sp/look0.x).r);float K=mix(.36*smoothstep(.004,.05,L)+.64*smoothstep(.14,.8,L),smoothstep(.45,1.1,L)*.2,far);float t=fract(time*.12+h(ci)*.03);float g=floor(clamp(K*1.05+(h(ci+floor(time*2.))-.5)*.05,0.,.999)*${R}.);
    ml*=mix(1.+.9*smoothstep(.35,.05,L),.8,far);if(ml>.13){vec2 k=normalize(d/cs);float an=abs(k.x);g=${R}.+(an>.92?0.:an<.38?2.:(k.x*k.y>0.?3.:1.));}
    float near=smoothstep(cell*7.,0.,-side)*step(.55,h(ci+floor(time*9.)));if(near*(1.-goneA)>.4||h(ci+7.)>arrive)g=${R + EDGE.length}.+floor(h(ci+floor(time*11.))*10.);
    vec2 f=fract(px/cs);float gl=texture(tG,vec2((g+f.x)/${G.length}.,1.-f.y)).r;vec3 ink=mix(vec3(1.,.5,.3),vec3(1.,.93,.87),ml>.13?mix(1.,.45,far):smoothstep(.36,.8,K));
    c=mix(vec3(.066,.058,.054),ink,gl*(ml>.13?mix(1.,.6,far):.5+.5*K));float off=step(h(ci*.7+3.)*.7+(1.-m.y)*.3,goneA*1.05);c=mix(c,endA,off);}
  else{c=set0(s,asp);float v=length(s-.5);c*=1.-v*v*.3;c+=(h(px+time)-.5)*.034;c=mix(c,endB,goneB);}
  float w=max(2.,res.y*.0022)*(1.-max(goneA,goneB)),dd=abs(side)/sqrt(1.+slant*slant);c=mix(c,vec3(1.),smoothstep(w+1.,w,dd)*step(.01,w));c*=1.-.35*exp(-max(side,0.)/(res.y*.03))*step(0.,side)*(1.-goneB)*.6;
  o=vec4(c,1.);}`;

export function mount(box, { onPick, still }) {
  const css = document.createElement('style'), base = new URL('.', import.meta.url).href, photos = new URL('../photos/', import.meta.url).href;
  css.textContent = `@font-face{font-family:Hanken;src:url(${base}fonts/hanken.woff2) format('woff2');font-weight:100 900;font-display:swap}
.pick{position:fixed;inset:0;z-index:99;background:#110f0e;color:#fff;overflow:hidden;font-family:var(--mono);line-height:1.35;user-select:none;-webkit-user-select:none;touch-action:none;transition:opacity .35s}.pick *{box-sizing:border-box}
.pick canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.pick h2{position:absolute;top:max(4.5vh,env(safe-area-inset-top));left:4vw;right:4vw;margin:0;display:flex;justify-content:space-between;align-items:baseline;font-size:clamp(20px,3vw,52px);line-height:1;font-weight:700;letter-spacing:0;transition:opacity .3s;pointer-events:none}
.pick h2 span:first-child{color:#ffb595;letter-spacing:-.04em;background:#110f0e;padding:.2em .35em .26em}
.pick h2 span:last-child{font:500 1.18em/1 Hanken,sans-serif;letter-spacing:-.045em;color:#141a17;background:#f1f2ef;padding:.12em .35em .2em}
.pick .side{position:absolute;bottom:max(3.4vh,env(safe-area-inset-bottom));width:min(23rem,27vw);display:grid;gap:.85rem;padding:1.2rem;transition:opacity .3s,transform .5s cubic-bezier(.2,.8,.2,1)}
.pick .pn{left:3vw;background:#110f0e;color:#ffe9df;box-shadow:inset 0 0 0 1px #ff8b5e}.pick .pm{right:3vw;background:#f1f2efee;color:#141a17;font-family:Hanken,sans-serif;border-radius:.4rem}
.pick .side h3,.pick .side dt{color:inherit}.pick h3{margin:0;font-size:clamp(17px,2vw,30px);line-height:1;font-weight:700;letter-spacing:-.03em}.pick .pm h3{font-weight:500;letter-spacing:-.04em;font-size:clamp(18px,2.2vw,33px)}
.pick dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:.45rem 1rem;align-items:center;font-size:clamp(12px,1.02vw,16px)}
.pick dd{margin:0;display:grid;grid-template-columns:repeat(10,1fr);gap:2px;height:.8em;align-items:center}.pick dd i{height:100%;opacity:.2;transform:scaleY(.3);transition:opacity .2s,transform .4s;transition-delay:calc(var(--i)*45ms + 500ms)}
.pick .pn dd i{background:#ff8b5e}.pick .pm dd{gap:0;height:3px}.pick .pm dd i{background:#141a17;transform:none}.pick.in dd i.f{opacity:1;transform:none}
.pick button{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;min-height:3rem;display:grid;place-items:center;padding:.4rem .8rem;font-size:clamp(14px,1.15vw,18px);font-weight:700;transition:transform .15s,background .2s,color .2s}
.pick .pn button{border:1px solid #ff8b5e;color:#ffd9c7}.pick .pm button{border-radius:99px;background:#141a17;color:#f1f2ef;font-weight:600}.pick .pn.on button{background:#ff8b5e;color:#110f0e}.pick .pm.on button{background:#26392f}
.pick button:active{transform:scale(.97)}.pick button:focus-visible{outline:2px solid currentColor;outline-offset:4px}
.pick.done h2,.pick.done .side{opacity:0;pointer-events:none}.pick.done .pn{transform:translateX(-30px)}.pick.done .pm{transform:translateX(30px)}
@media(max-width:700px){.pick h2{font-size:6vw;top:max(3.4vh,env(safe-area-inset-top));justify-content:center;gap:0;left:0;right:0;align-items:stretch}
.pick .side{width:45vw;gap:.55rem;padding:.8rem}.pick .pn{left:3.5vw}.pick .pm{right:3.5vw}.pick h3{font-size:4.5vw;white-space:nowrap}.pick .pm h3{font-size:5vw}.pick dl{grid-template-columns:1fr;gap:.12rem;font-size:12px}.pick dd{height:8px;margin-bottom:.25rem}.pick .pm dd{margin:.2rem 0 .4rem}}
@media(max-height:560px) and (min-width:701px){.pick dl{display:none}}`;
  const g = document.createElement('div'); g.className = 'pick'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'Choose a version of this site');
  const bars = (rows) => '<dl>' + rows.map(([t, n]) => `<dt>${t}</dt><dd role="img" aria-label="${n} out of 10">${Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}"${i < n ? ' class="f"' : ''}></i>`).join('')}</dd>`).join('') + '</dl>';
  g.innerHTML = `<canvas aria-hidden="true"></canvas><h2 aria-label="Choose your visitor"><span aria-hidden="true">choose your</span><span aria-hidden="true">visitor</span></h2>
<div class="side pn"><h3>the_nerd</h3>${bars([['ascii tolerance', 10], ['terminal skill', 9], ['needs pictures', 1]])}<button type="button" aria-label="Play as the nerd: the ASCII terminal site">$ play nerd</button></div>
<div class="side pm"><h3>Normal person</h3>${bars([['ASCII tolerance', 2], ['Wants it clean', 9], ['Coffee needed', 7]])}<button type="button" aria-label="Play as the normal person: the site with pictures">Play normal</button></div>`;
  const canvas = g.querySelector('canvas'), gl = gl2(canvas), P = program(gl, FRAG); document.head.append(css); box.append(g);
  const f = photos + 'man', set = { tex: { a: texture(gl, f + '.webp', true), b: texture(gl, f + '-1.webp'), c: texture(gl, f + '-2.webp'), d: texture(gl, f + '-depth.png') } };
  { const c = document.createElement('canvas'); c.width = G.length * 48; c.height = 80; const x = c.getContext('2d'), mono = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, 80); x.fillStyle = '#fff'; x.font = `700 74px ${mono}`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...G].forEach((s, i) => { x.save(); x.beginPath(); x.rect(i * 48, 0, 48, 80); x.clip(); x.fillText(s, i * 48 + 24, 43); x.restore(); }); const t = texture(gl, c, true); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u('tG'), 9); }
  const hex = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#1f1e1d', n = parseInt(hex.slice(1), 16); gl.uniform3f(P.u('endA'), (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); gl.uniform3f(P.u('endB'), .110, .149, .129);
  let W = 0, H = 0, dpr = 1, tall = false; function size() { W = g.clientWidth; H = g.clientHeight; if (!W) return; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); tall = W < 701; } size(); addEventListener('resize', size);
  const sides = [g.querySelector('.pn'), g.querySelector('.pm')], btn = [...g.querySelectorAll('button')]; let want = .5, seam = .5, idle = 9, lx = 0, ly = 0, hx = 0, hy = 0, picked = -1, pt = 0, t = 0, last = 0, dead = false, sel = -1;
  const mark = (i) => { sel = i; sides.forEach((s, j) => s.classList.toggle('on', j === i)); }, lean = (i) => { mark(i); if (i >= 0) { want = i ? .3 : .7; idle = 0; } };
  g.addEventListener('pointermove', (e) => { if (picked >= 0) return; idle = 0; lx = e.clientX / W * 2 - 1; ly = e.clientY / H * 2 - 1; if (e.pointerType !== 'mouse') want = clamp(e.clientX / W, .08, .92); else if (!e.target.closest('.side')) { want = clamp(1 - e.clientX / W, .14, .86); const i = e.clientX < W / 2 ? 0 : 1; if (i !== sel) mark(i); } });
  btn.forEach((b, i) => { b.addEventListener('click', (e) => { e.stopPropagation(); play(i); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) lean(i); }); }); sides.forEach((s, i) => s.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && picked < 0) lean(i); }));
  canvas.addEventListener('click', (e) => { if (picked < 0 && matchMedia('(hover: hover)').matches) play(e.clientX / W < seam ? 0 : 1); });
  const keys = (e) => { if (picked >= 0) return; if (/^Arrow(Left|Up)$/.test(e.key)) { e.preventDefault(); lean(0); btn[0].focus(); } else if (/^Arrow(Right|Down)$/.test(e.key)) { e.preventDefault(); lean(1); btn[1].focus(); } else if (e.key === '1') play(0); else if (e.key === '2') play(1); }; addEventListener('keydown', keys);
  function play(i) { if (picked >= 0) return; picked = i; pt = 0; want = i ? -.3 : 1.3; g.classList.add('done'); }
  function draw(dt, real = dt) {
    t += dt; idle += dt; if (picked >= 0) pt += real; if (idle > 3 && picked < 0) { want = .5 + Math.sin(t * .7) * .1; lx = Math.sin(t * .5); ly = Math.sin(t * .37); if (sel >= 0 && !g.contains(document.activeElement)) mark(-1); }
    seam += (want - seam) * (1 - Math.exp(-dt * (picked >= 0 ? 3.6 : 5.5))); hx += (lx - hx) * Math.min(1, dt * 3); hy += (ly - hy) * Math.min(1, dt * 3); const day = .5 + .5 * Math.sin(t * .22), go = ss(.1, 1.7, pt);
    gl.uniform1f(P.u('asp'), W / H); gl.uniform1f(P.u('seam'), seam); gl.uniform1f(P.u('slant'), .13); gl.uniform1f(P.u('time'), t); gl.uniform2f(P.u('res'), canvas.width, canvas.height); gl.uniform1f(P.u('cell'), (tall ? 6.4 : 8.4) * dpr); gl.uniform1f(P.u('arrive'), clamp(t / 1.3)); gl.uniform1f(P.u('goneA'), picked === 0 ? ss(.95, 1.75, pt) : 0); gl.uniform1f(P.u('goneB'), picked === 1 ? ss(1.05, 1.75, pt) : 0);
    bind(gl, P, 0, set, 0, { zoom: (tall ? 1.1 : 1.04) + go * .5, x: hx * .012, y: hy * .007, l1: picked === 1 ? go : day * .8, l2: picked === 1 ? 0 : (1 - day) * .5, ev: 1, mx: .5, my: tall ? .49 : .405 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (picked >= 0 && pt > 1.85 && !dead) { dead = true; onPick(picked ? 'classic' : 'nerd'); if (!picked) { g.style.opacity = 0; setTimeout(kill, 380); } }
  }
  function kill() { removeEventListener('resize', size); removeEventListener('keydown', keys); g.remove(); css.remove(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); g.gone = true; }
  set.tex.a.wait.then(() => { requestAnimationFrame(() => g.classList.add('in')); if (!still) requestAnimationFrame(function loop(now) { if (g.gone) return; requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const real = Math.min(.4, (now - (last || now)) / 1000); last = now; draw(Math.min(.05, real), real); }); });
  return { draw, play, seam(v) { want = seam = v; idle = 0; }, el: g, set };
}
