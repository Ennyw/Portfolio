// Photographs you can lean into. Each set was rendered three times under different light, with a depth
// map; this blends the light, shifts by depth, and plays the real app on the screen in the picture.
export const VERT = `#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
export const SCENE = (k) => `
uniform sampler2D a${k},b${k},c${k},d${k},v${k};uniform vec4 look${k};uniform vec4 lit${k};uniform mat3 H${k};uniform vec2 mid${k};
vec3 set${k}(vec2 s,float asp){ // s: 0..1 on screen, y down. look: zoom, panx, pany, has video
  vec2 span=asp<1.?vec2(asp,1.):vec2(1.,1./asp);vec2 q=mid${k}+(s-.5)*span/look${k}.x;vec2 lean=look${k}.yz,w=q;
  for(int i=0;i<4;i++)w=q-lean*(texture(d${k},w).r*2.-1.);w=clamp(w,.002,.998);
  vec3 A=texture(a${k},w).rgb,L=textureLod(a${k},w,1.2).rgb,c=A+(texture(b${k},w).rgb-L)*lit${k}.x+(texture(c${k},w).rgb-L)*lit${k}.y;
  if(look${k}.w>.0){vec3 h=H${k}*vec3(w,1.);vec2 t=h.xy/h.z,e=fwidth(t)+1e-5;vec2 i=smoothstep(vec2(0.)-e*.5,vec2(0.)+e*.5,t)*smoothstep(vec2(1.)+e*.5,vec2(1.)-e*.5,t);float m=i.x*i.y;if(m>0.)c=mix(c,texture(v${k},vec2(t.x,t.y)).rgb*lit${k}.w,m*look${k}.w);}
  return max(c,0.)*lit${k}.z;}`;
export function gl2(canvas) { return canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); }
export function program(gl, frag) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.useProgram(p);
  const U = {}; return { p, u: (n) => (n in U ? U[n] : (U[n] = gl.getUniformLocation(p, n))) };
}
export function texture(gl, source, mip) { // a 1x1 grey stands in until the picture arrives
  const t = gl.createTexture(); t.ready = false; gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  t.put = (s) => { gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } t.ready = true; };
  if (typeof source === 'string') { const i = new Image(); i.decoding = 'async'; i.src = source; t.wait = i.decode().then(() => t.put(i)).catch(() => {}); } else if (source) t.put(source);
  return t;
}
/** maps a point in the photo to 0..1 across the screen that was photographed (column-major, for GLSL) */
export function flat(c) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = c, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / D, h = (dx1 * sy - sx * dy1) / D;
  const m = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1], [a, b, C, d, e, f, G, I, k] = m, A = e * k - f * I, B = -(d * k - f * G), E = d * I - e * G, det = a * A + b * B + C * E;
  return new Float32Array([A, B, E, -(b * k - C * I), a * k - C * G, -(a * I - b * G), b * f - C * e, -(a * f - C * d), a * e - b * d].map((v) => v / det));
}
export function bind(gl, P, k, s, base, view) {
  const T = [s.tex.a, s.tex.b, s.tex.c, s.tex.d, s.tex.v || s.tex.a]; ['a', 'b', 'c', 'd', 'v'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + base + i); gl.bindTexture(gl.TEXTURE_2D, T[i]); gl.uniform1i(P.u(n + k), base + i); });
  gl.uniform4f(P.u('look' + k), view.zoom, view.x, view.y, s.tex.v && s.tex.v.ready ? 1 : 0); gl.uniform4f(P.u('lit' + k), s.tex.b.ready ? view.l1 : 0, s.tex.c.ready ? view.l2 : 0, view.ev, view.gain == null ? .94 : view.gain); gl.uniform2f(P.u('mid' + k), view.mx, view.my); if (s.H) gl.uniformMatrix3fv(P.u('H' + k), false, s.H);
}
