// The character renderer for the ASCII world. The 3D scene is drawn at a few pixels per character,
// each character picks its glyph from brightness and edges, and real pictures can be laid on top.
import { WebGLRenderTarget, HalfFloatType, NearestFilter, LinearFilter, NoColorSpace, ShaderMaterial, OrthographicCamera, PlaneGeometry, Mesh, Scene, CanvasTexture, DepthTexture, UnsignedIntType, Vector2, Vector3, Vector4 } from './three.js';
const RAMP = " .,:;-=+*xo%#&@", EDGE = '|/_\\-', ALPHA = '01<>{}[]$#%&?!=+', G = RAMP + EDGE + ALPHA, R = RAMP.length, E0 = R, S0 = R + EDGE.length;
const VERT = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
const CELL = `precision highp float;
uniform sampler2D tS,tD;uniform vec2 grid,view,nf,cell;uniform float time,glitch,light;uniform vec3 bg,acc,ink;uniform vec4 ptr;uniform float shade;
const vec3 LW=vec3(.3,.59,.11);
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 S(vec2 u){vec3 c=texture2D(tS,u).rgb;c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.75)*.55);c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031,c));}
float Z(vec2 u){float d=texture2D(tD,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
void main(){
  vec2 id=floor(gl_FragCoord.xy),u=(id+.5)/grid,e=.25/grid,o=.75/grid;
  vec3 c=(S(u-e)+S(u+e)+S(u+vec2(e.x,-e.y))+S(u+vec2(-e.x,e.y)))*.25;
  float L=dot(c,LW),z=Z(u);
  vec2 zg=vec2(Z(u+vec2(o.x,0.))-Z(u-vec2(o.x,0.)),Z(u+vec2(0.,o.y))-Z(u-vec2(0.,o.y)))/z;
  vec2 lg=vec2(dot(S(u+vec2(o.x,0.))-S(u-vec2(o.x,0.)),LW),dot(S(u+vec2(0.,o.y))-S(u-vec2(0.,o.y)),LW));
  float mz=length(zg),ml=length(lg),g;vec3 col=c;
  float lift=max(0.,length(c-bg)-.06);float v=clamp(pow(L,.8)*1.12*smoothstep(0.,.16,lift),0.,.999);g=floor(v*${R}.);
  bool ez=mz>.16&&z<nf.y*.6,el=ml>.2;
  if(ez||el){vec2 k=normalize((ez?zg:lg)/cell),a=abs(k);g=${E0}.+(a.x>.92?0.:a.x<.38?(k.y>0.?4.:2.):(k.x*k.y>0.?3.:1.));col=c*1.25+.06;}
  // code drifts through the dark
  vec2 px=vec2(u.x*view.x,(1.-u.y)*view.y);
  float hue=max(c.r,max(c.g,c.b));vec3 pure=c/max(hue,.02);
  col=mix(bg,mix(col,pure*min(1.,hue*1.25+.1),.55),ez||el?1.:smoothstep(0.,.12,lift));
  // a touch throws sparks of code outwards
  float d=length(px-ptr.xy),w=ptr.w>0.?exp(-pow((d-ptr.w*620.)/42.,2.))*max(0.,1.-ptr.w/1.3):0.;w=max(w,ptr.z*exp(-d*d/2600.));
  float n=hash(id+floor(time*14.));
  if(w>.18+.5*hash(id)){g=${S0}.+floor(n*${ALPHA.length}.);col=mix(col,acc,.85);}
  float gl=glitch*1.5-hash(id*vec2(.03,1.7)+floor(time*9.))*.5;
  if(gl>hash(id+3.)){g=${S0}.+floor(n*${ALPHA.length}.);col=mix(mix(acc,ink,hash(id)),col,.25);}
  float f=mix(1.,smoothstep(shade,shade+.22,u.y),step(.001,shade));col=mix(bg,col,.16+.84*f);if(f<.12)g=min(g,4.);
  gl_FragColor=vec4(clamp(col,0.,1.),g/255.);
}`;
const DRAW = `precision highp float;
uniform sampler2D tC,tG;uniform vec2 res,grid;uniform vec3 bg;uniform float fill;
void main(){vec2 q=gl_FragCoord.xy/res*grid,ci=floor(q),k=fract(q);vec4 c=texture2D(tC,(ci+.5)/grid);float g=floor(c.a*255.+.5);
  float a=texture2D(tG,vec2((g+k.x)/${G.length}.,k.y)).r;
  vec3 back=mix(bg,c.rgb,fill);gl_FragColor=vec4(mix(back,min(c.rgb*1.22+.03,1.),a),1.);}`;

export function glyphs(renderer, mono) {
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new PlaneGeometry(2, 2);
  const sceneRT = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), cellRT = new WebGLRenderTarget(4, 4, { minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  sceneRT.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
  const U = (v) => ({ value: v }), grid = U(new Vector2()), bg = U(new Vector3());
  const cu = { tS: U(sceneRT.texture), tD: U(sceneRT.depthTexture), grid, view: U(new Vector2()), nf: U(new Vector2(.1, 100)), cell: U(new Vector2()), time: U(0), glitch: U(0), light: U(0), shade: U(0), bg, acc: U(new Vector3(1, .5, .3)), ink: U(new Vector3(1, 1, 1)), ptr: U(new Vector4()) };
  const du = { tC: U(cellRT.texture), tG: U(null), res: U(new Vector2()), grid, bg, fill: U(.3) };
  const mk = (f, u) => { const s = new Scene(), m = new Mesh(geo, new ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); return s; };
  const cs = mk(CELL, cu), ds = mk(DRAW, du);
  function size(W, H, dpr) {
    const cw = Math.max(5, Math.round((W < 701 ? 4 : W > 1700 ? 6.4 : 5.4) * dpr)), ch = Math.round(cw * 1.6), w = Math.floor(W * dpr), h = Math.floor(H * dpr), cols = Math.ceil(w / cw), rows = Math.ceil(h / ch);
    grid.value.set(cols, rows); cu.view.value.set(W, H); cu.cell.value.set(cw, ch); du.res.value.set(cols * cw, rows * ch); cellRT.setSize(cols, rows); sceneRT.setSize(cols * 4, rows * 5);
    const c = document.createElement('canvas'); c.width = cw * G.length; c.height = ch; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, ch); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = `700 ${cw * 1.62}px ${mono}`;
    [...G].forEach((s, i) => { x.save(); x.beginPath(); x.rect(i * cw, 0, cw, ch); x.clip(); x.fillText(s, (i + .5) * cw, ch * .54); x.restore(); });
    if (du.tG.value) du.tG.value.dispose(); const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; du.tG.value = t;
  }
  function render(scene, c3) { cu.nf.value.set(c3.near, c3.far); renderer.setRenderTarget(sceneRT); renderer.clear(); renderer.render(scene, c3); renderer.setRenderTarget(cellRT); renderer.render(cs, cam); renderer.setRenderTarget(null); renderer.clear(); renderer.render(ds, cam); }
  return { size, render, cu, du };
}
