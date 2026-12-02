// Premium cinematic engine: HDR render -> physical-ish DOF (half-res gather) -> bloom -> film grade.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const W = 1080, H = 1920, FPS = 30;
export { THREE };

// ---------- math helpers ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const easeInOut = k => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const easeOut = k => 1 - Math.pow(1 - clamp(k), 3);
export const easeIn = k => Math.pow(clamp(k), 3);
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
// steadicam drift: layered low-frequency sines, deterministic
export function drift(t, amp = 1, seed = 0) {
  const f = (a, b, c) => Math.sin(t * a + seed * 1.7 + b) * c;
  return v3(
    (f(.61, 0, .6) + f(1.37, 2, .3) + f(2.9, 1, .1)) * amp,
    (f(.53, 4, .5) + f(1.13, 1, .35) + f(3.3, 3, .1)) * amp,
    (f(.47, 2, .4) + f(1.7, 5, .2)) * amp);
}

// ---------- value noise for procedural textures ----------
export function makeNoise(seed = 1) {
  const R = rng(seed), P = new Uint8Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = R(); }
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const h = (x, y) => G[P[(P[x & 255] + y) & 511]];
  const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
  const fbm = (x, y, o = 5) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); a *= .5; f *= 2.03; } return s; };
  return { n2, fbm };
}
export function canvasTex(w, h, draw, { srgb = true, repeat = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; return t;
}
// pixel-level texture from a function (x,y)->[r,g,b]
export function fnTex(w, h, fn, opts) {
  return canvasTex(w, h, (ctx) => { const id = ctx.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x / w, y / h, x, y), i = (y * w + x) * 4; id.data[i] = c[0]; id.data[i + 1] = c[1]; id.data[i + 2] = c[2]; id.data[i + 3] = c[3] ?? 255; } ctx.putImageData(id, 0, 0); }, opts);
}

// ---------- sky dome + matching environment map ----------
export function skyDome({ top = '#1b2a44', horizon = '#ffb070', bottom = '#2a2018', sunDir = v3(0, .1, -1), sunColor = '#ffd6a0', sunPower = 30, sunSize = .9993, glow = 1.5, horizonPower = 1.2 }) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {
    top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, bot: { value: new THREE.Color(bottom) },
    sunDir: { value: sunDir.clone().normalize() }, sunCol: { value: new THREE.Color(sunColor) }, sunPow: { value: sunPower }, sunSize: { value: sunSize }, glow: { value: glow }, hp: { value: horizonPower } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 top,hor,bot,sunDir,sunCol; uniform float sunPow,sunSize,glow,hp; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = y > 0. ? mix(hor, top, pow(clamp(y,0.,1.), 1./ (hp*2.))) : mix(hor, bot, pow(clamp(-y*3.,0.,1.),.6));
        float s = dot(d, normalize(sunDir));
        c += sunCol * (smoothstep(sunSize, sunSize+.0004, s) * sunPow + pow(max(s,0.), 60.) * glow * 2. + pow(max(s,0.), 6.) * glow * .35);
        gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
export function envFrom(renderer, sky) {
  const s = new THREE.Scene(); const c = sky.clone(); c.material = sky.material.clone(); c.material.uniforms.sunPow.value = Math.min(sky.material.uniforms.sunPow.value, 8); s.add(c);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, 0.02, 1, 2000); pm.dispose(); return rt.texture;
}

// ---------- signature hero: dimpled ball geometry ----------
export function dimpledBall(detail = 110, count = 332, depth = .018, rad = .104) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const C = []; const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) { const y = 1 - (i + .5) / count * 2, r = Math.sqrt(1 - y * y), a = i * ga; C.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const p = g.attributes.position; const cr = Math.cos(rad);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let best = -2;
    for (const c of C) { const d = x * c[0] + y * c[1] + z * c[2]; if (d > best) best = d; }
    let k = 0; if (best > cr) { const ang = Math.acos(Math.min(1, best)) / rad; k = Math.cos(ang * Math.PI / 2); k = Math.pow(k, 1.2); }
    const s = 1 - depth * k; p.setXYZ(i, x * s, y * s, z * s);
  }
  g.computeVertexNormals(); return g;
}

// ---------- volumetric light beam (soft additive cone with noise) ----------
export function lightBeam({ length = 20, r0 = .5, r1 = 4, color = '#ffcf94', intensity = 1, seed = 0 }) {
  const g = new THREE.CylinderGeometry(r0, r1, length, 48, 24, true); g.translate(0, -length / 2, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { col: { value: new THREE.Color(color) }, inten: { value: intensity }, len: { value: length }, time: { value: 0 }, seed: { value: seed } },
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 col; uniform float inten,len,time,seed; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))+seed)*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ float along = clamp(-vP.y/len, 0., 1.);
        vec3 V = normalize(cameraPosition - vW); float edge = pow(abs(dot(normalize(vN), V)), 1.6);
        float a = atan(vP.x, vP.z);
        float streak = .55 + .45*n(vec2(a*6., along*3. - time*.15)) * n(vec2(a*13.+3., along*7.+time*.1));
        float fall = smoothstep(0., .08, along) * pow(1.-along, 1.6);
        gl_FragColor = vec4(col * inten * edge * fall * streak * .35, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5; return mesh;
}

// ---------- floating motes (become bokeh discs when defocused) ----------
export function motes({ n = 300, box = [10, 6, 10], center = v3(0, 2, 0), color = '#ffd9a8', power = 6, size = .03, seed = 3 }) {
  const R = rng(seed); const geo = new THREE.SphereGeometry(1, 8, 6);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: false, fog: false });
  const im = new THREE.InstancedMesh(geo, mat, n); const data = [];
  for (let i = 0; i < n; i++) data.push({ p: v3((R() - .5) * box[0], (R() - .5) * box[1], (R() - .5) * box[2]).add(center), ph: R() * 6.28, sp: .2 + R() * .5, s: size * (.4 + R() * 1.2) });
  const m4 = new THREE.Matrix4();
  im.update = (t) => { data.forEach((d, i) => { const p = d.p.clone().add(v3(Math.sin(t * d.sp + d.ph) * .25, Math.sin(t * d.sp * .7 + d.ph * 2) * .18 + t * .04, Math.cos(t * d.sp * .8 + d.ph) * .2)); const tw = .6 + .4 * Math.sin(t * 2.3 + d.ph * 3); m4.makeScale(d.s * tw, d.s * tw, d.s * tw).setPosition(p); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; };
  im.update(0); im.frustumCulled = false; return im;
}

// ---------- post pipeline ----------
const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const DOF_FS = `precision highp float; varying vec2 vUv;
uniform sampler2D tColor, tDepth; uniform float near, far, focus, K, maxR, DBGC; uniform vec2 texel;
float lin(float d){ float z = d*2.-1.; return 2.*near*far/(far+near - z*(far-near)); }
float coc(float z){ return clamp(K*(1./focus - 1./z), -maxR, maxR); }
const float GA = 2.39996323;
void main(){
  float zc = lin(texture2D(tDepth, vUv).x); float cc = abs(coc(zc));
  vec3 acc = min(texture2D(tColor, vUv).rgb, vec3(40.)); float tot = 1.; float r = 1.0;
  for (int i = 0; i < 230; i++) {
    if (r >= maxR) break;
    float ang = float(i) * GA; vec2 tc = vUv + vec2(cos(ang), sin(ang)) * texel * r;
    vec3 sc = min(texture2D(tColor, tc).rgb, vec3(40.)); float zs = lin(texture2D(tDepth, tc).x); float cs = abs(coc(zs));
    if (zs > zc) cs = min(cs, cc*2.);
    float m = smoothstep(r-.5, r+.5, cs);
    float lum = dot(sc, vec3(.3,.6,.1)); float hw = 1. + m*clamp(lum-1.,0.,6.)*.6; // bright highlights bloom into discs
    acc += mix(acc/tot, sc, m) * hw; tot += hw; r += 1.6/r;
  }
  gl_FragColor = vec4(acc/tot, cc); if (DBGC>0.5) gl_FragColor = vec4(vec3(cc/maxR), 1.);
}`;
const COMBINE_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tSharp, tBlur, tDepth; uniform float near, far, focus, K, ink; uniform vec2 texel; uniform vec3 inkCol;
float lin(float d){ float z = d*2.-1.; return 2.*near*far/(far+near - z*(far-near)); }
float L(vec2 o){ return lin(texture2D(tDepth, vUv + o*texel).x); }
void main(){ vec3 s = texture2D(tSharp, vUv).rgb; vec4 b = texture2D(tBlur, vUv);
  if (ink > 0.) { // ink outlines from depth discontinuities (silhouettes + overlaps), 2px wide
    float z = L(vec2(0.)); float e = 0.;
    for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 o = vec2(cos(a), sin(a)) * (i < 6 ? 1.5 : 2.8) ; float zn = L(o); e = max(e, (zn - z) / z); }
    float line = smoothstep(.025, .06, e) * ink; s = mix(s, inkCol, line); }
  float cc = abs(K*(1./focus - 1./lin(texture2D(tDepth, vUv).x)));
  float k = smoothstep(.35, 1.6, max(cc, b.a)); gl_FragColor = vec4(mix(s, b.rgb, k), 1.); }`;
const GRADE_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform float exposure, contrast, sat, vig, ca, fade, time, warmth, whip;
uniform vec3 lift, gamma, gain, shadowTint, highTint;
vec3 aces(vec3 x){ const mat3 i = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 o = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 v = i*x; vec3 a = v*(v+.0245786)-.000090537; vec3 b = v*(.983729*v+.4329510)+.238081; return clamp(o*(a/b), 0., 1.); }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
void main(){ vec2 d = vUv - .5; float r2 = dot(d*vec2(.5625,1.),d*vec2(.5625,1.))*4.;
  vec3 c; if (abs(whip) > .0005) { c = vec3(0.); for (int i = 0; i < 24; i++) { float o = (float(i)/23. - .5) * whip; c += texture2D(tIn, vUv + vec2(o, 0.)).rgb; } c /= 24.; } else { c.r = texture2D(tIn, vUv - d*ca*r2).r; c.g = texture2D(tIn, vUv).g; c.b = texture2D(tIn, vUv + d*ca*r2).b; }
  c *= exposure; c = aces(c);
  float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(c, c*shadowTint*1.0, (1.-smoothstep(0.,.5,l))*.6); c = mix(c, c*highTint, smoothstep(.45,1.,l)*.5);
  c = pow(max(gain*(c + lift*(1.-c)), 0.), 1./gamma);
  c = mix(vec3(.5), c, contrast); c = clamp(c,0.,1.); c = c*c*(3.-2.*c)*.2 + c*.8; // gentle film S
  l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, sat);
  c *= mix(1., smoothstep(1.25, .15, r2*.9), vig);
  c = toSRGB(clamp(c,0.,1.)); c = mix(c, vec3(0.), fade);
  // tiny ordered dither (prevents gradient banding; not visible as grain)
  float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453); c += (dn-.5)/255.;
  gl_FragColor = vec4(c, 1.); }`;

export function createPipeline(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H, false); renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const mk = (w, h, depth, samples = 0) => { const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); if (depth) { rt.depthTexture = new THREE.DepthTexture(w, h); rt.depthTexture.type = THREE.UnsignedIntType; } return rt; };
  const SS = 1; // scene buffer scale
  const rtScene = mk(W * SS, H * SS, true, +(new URLSearchParams(location.search).get("msaa") ?? 4)), rtHalf = mk(W / 2, H / 2), rtComb = mk(W, H);
  const dof = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: DOF_FS, uniforms: { tColor: { value: null }, tDepth: { value: null }, near: { value: .1 }, far: { value: 100 }, focus: { value: 5 }, K: { value: 10 }, maxR: { value: 22 }, DBGC: { value: 0 }, texel: { value: new THREE.Vector2(2 / W, 2 / H) } } }));
  const comb = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: COMBINE_FS, uniforms: { tSharp: { value: null }, tBlur: { value: null }, tDepth: { value: null }, near: { value: .1 }, far: { value: 100 }, focus: { value: 5 }, K: { value: 10 }, ink: { value: 0 }, inkCol: { value: new THREE.Color('#221c22') }, texel: { value: new THREE.Vector2(1 / W, 1 / H) } } }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), .6, .55, .9);
  const grade = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: GRADE_FS, uniforms: {
    tIn: { value: null }, exposure: { value: 1 }, contrast: { value: 1.05 }, sat: { value: 1 }, vig: { value: .55 }, ca: { value: .004 }, fade: { value: 0 }, whip: { value: 0 }, time: { value: 0 }, warmth: { value: 0 },
    lift: { value: new THREE.Vector3(0, 0, 0) }, gamma: { value: new THREE.Vector3(1, 1, 1) }, gain: { value: new THREE.Vector3(1, 1, 1) },
    shadowTint: { value: new THREE.Vector3(1, 1, 1) }, highTint: { value: new THREE.Vector3(1, 1, 1) } } }));
  const vec = a => new THREE.Vector3(...a);
  function render(scene, camera, look) {
    // look: { focus, K (blur strength in half-res px), exposure, bloom:{strength,radius,threshold}, grade:{...}, fade }
    renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(scene, camera);
    const U = dof.material.uniforms; U.tColor.value = rtScene.texture; U.tDepth.value = rtScene.depthTexture; U.near.value = camera.near; U.far.value = camera.far; U.focus.value = look.focus; U.K.value = look.K; U.maxR.value = look.maxR ?? 26; U.DBGC.value = window.DBG==3?1:0;
    renderer.setRenderTarget(rtHalf); dof.render(renderer);
    const C = comb.material.uniforms; C.tSharp.value = rtScene.texture; C.tBlur.value = rtHalf.texture; C.tDepth.value = rtScene.depthTexture; C.near.value = camera.near; C.far.value = camera.far; C.focus.value = look.focus; C.K.value = look.K; C.ink.value = look.ink ?? 0;
    renderer.setRenderTarget(rtComb); comb.render(renderer);
    const b = look.bloom || {}; bloom.strength = b.strength ?? .6; bloom.radius = b.radius ?? .6; bloom.threshold = b.threshold ?? .95;
    bloom.render(renderer, null, rtComb, 0, false);
    const G = grade.material.uniforms, g = look.grade || {}; G.tIn.value = window.DBG==1 ? rtHalf.texture : window.DBG==2 ? rtScene.depthTexture : rtComb.texture;
    G.exposure.value = look.exposure ?? 1; G.contrast.value = g.contrast ?? 1.05; G.sat.value = g.sat ?? 1; G.vig.value = g.vig ?? .55; G.ca.value = g.ca ?? .004; G.fade.value = look.fade ?? 0; G.whip.value = look.whip ?? 0;
    G.lift.value.copy(vec(g.lift ?? [0, 0, 0])); G.gamma.value.copy(vec(g.gamma ?? [1, 1, 1])); G.gain.value.copy(vec(g.gain ?? [1, 1, 1]));
    G.shadowTint.value.copy(vec(g.shadow ?? [1, 1, 1])); G.highTint.value.copy(vec(g.high ?? [1, 1, 1]));
    renderer.setRenderTarget(null); grade.render(renderer);
  }
  return { renderer, render };
}
