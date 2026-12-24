// The normal version: a run of photographed sets, turned like the pages of a magazine.
import { gl2, program, texture, flat, bind, SCENE } from './photo.js';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const FRAG = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform float asp,turn,time;uniform vec2 res;
${SCENE(0)}${SCENE(1)}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 s=vec2(u.x,1.-u.y);float e=1.-turn;vec3 c;
  if(turn<=0.||s.y<e){c=set0(vec2(s.x,s.y+turn*.42),asp)*(1.-turn*.45);}
  else{c=set1(vec2(s.x,s.y-(1.-turn)*.34),asp);c*=mix(1.,smoothstep(0.,.05,s.y-e+.012),1.-turn)*.25+.75;}
  float v=length((s-.5)*vec2(.9,1.));c*=1.-v*v*.32;c+=(h(gl_FragCoord.xy+time)-.5)*.018;o=vec4(c,1.);}`;

export function startWalk(canvas, sets, { still } = {}) {
  const gl = gl2(canvas), P = program(gl, FRAG); let W = 0, H = 0, dpr = 1, time = 0, S = -1, last = 0, playing = null; const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  for (const s of sets) s.H = s.corners ? flat(s.corners) : null;
  const load = (s) => { if (s.tex) return; const f = `photos/${s.name}`; s.tex = { a: texture(gl, f + '.webp', true), b: texture(gl, f + '-1.webp'), c: texture(gl, f + '-2.webp'), d: texture(gl, f + '-depth.png'), v: null }; if (s.H) { s.tex.v = texture(gl, s.canvas || (s.video && s.video.poster) || null); if (s.video) { s.video.preload = 'auto'; s.video.load(); } } };
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; for (const s of sets) if (s.wide) { const n = w < h ? s.wide[0] : s.wide[1]; if (n !== s.name) { s.name = n; s.tex = null; } } dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); }
  // the light and the slow push-in run on their own clock, so a picture is alive without any scrolling
  const view = (s) => {
    const tall = W / H < 1, t = s.seen || 0, k = ss(0, 9, t), day = .5 - .5 * Math.cos(Math.max(0, t - 5) * .32); return { zoom: 1.004 + (tall ? .022 : .07) * k + (s.zoom || 0), x: (mix(-.011, .011, k) + ptr.sx * .006) * (tall ? 1 : 1.35), y: ptr.sy * .004 + mix(.004, -.004, k), l1: 1 - ss(.2, 4.5, t), l2: day * .85, ev: 1, mx: tall ? s.mx || .5 : .5, my: tall ? .5 : s.my || .475 };
  };
  function draw(p, dt) {
    time += dt; ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dt * 3); ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dt * 3); const i = Math.min(sets.length - 1, Math.floor(p)), f = p - i, A = sets[i], B = sets[i + 1]; load(A); if (B) load(B); if (sets[i + 2] && f > .3) load(sets[i + 2]);
    const t = B ? ss(.03, .97, f) : 0, show = t > .5 ? B : A; for (const s of sets) { if (s === A || (s === B && t > .25)) s.seen = (s.seen || 0) + dt; else if (s !== B) s.seen = 0; } for (const s of [A, B]) if (s && s.draw) { s.draw(time); s.tex.v.put(s.canvas); }
    if (show !== playing) { if (playing && playing.video) playing.video.pause(); playing = show; } if (playing && playing.video && playing.video.paused) playing.video.play().catch(() => {}); for (const s of [A, B]) if (s && s.video && s.tex.v && s.video.readyState >= 2 && !s.video.paused && s.video.currentTime > 0) s.tex.v.put(s.video);
    gl.uniform1f(P.u('asp'), W / H); gl.uniform1f(P.u('turn'), t); gl.uniform1f(P.u('time'), (time * 7) % 10); gl.uniform2f(P.u('res'), canvas.width, canvas.height); bind(gl, P, 0, A, 0, view(A)); bind(gl, P, 1, B || A, 5, view(B || A)); gl.drawArrays(gl.TRIANGLES, 0, 3); api.at = i + (t > .5 ? 1 : 0);
  }
  addEventListener('pointermove', (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const api = { draw, size, sets, load, at: 0 }; size(); new ResizeObserver(size).observe(canvas);
  if (!still) requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const b = canvas.getBoundingClientRect(); if (document.hidden || b.bottom < 0 || b.top > innerHeight || !W) { if (playing && playing.video) { playing.video.pause(); playing = null; } return; } if (matchMedia('(hover: none)').matches) { ptr.x = Math.sin(time * .35) * .7; ptr.y = Math.sin(time * .27) * .5; } const to = api.target(); S = S < 0 || Math.abs(to - S) > 2.5 ? to : S + (to - S) * (1 - Math.exp(-dt * 13)); if (Math.abs(to - S) < .0003) S = to; draw(S, dt); });
  return api;
}
