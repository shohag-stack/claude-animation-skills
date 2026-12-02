// Ship-bottoms test reel: dry dock, paint tin, underwater hull, fouling macro, fuel gauge.
import { THREE, v3, rng, makeNoise, fnTex, canvasTex, skyDome, envFrom, lightBeam, motes, drift, easeInOut, easeOut, easeIn, smooth, seg, lerp, lerpV, clamp } from './engine.js';

const HL = 70, HB = 14, HD = 16, WL = 7.0; // hull length, beam, depth, waterline height
const backOut = k => { k = clamp(k); const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

function hullTex(N, R, { fresh = .70 } = {}) {
  // u = along hull (stern 0 -> bow 1), v = height (keel 0 -> deck 1). One canvas holds paint, plates, seams, streaks.
  const w = 4096, h = 1024; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const Y = y => h - y / HD * h; // world height above keel -> canvas y
  // base bands
  const band = (y0, y1, col) => { x.fillStyle = col; x.fillRect(0, Y(y1), w, Y(y0) - Y(y1)); };
  band(WL + .7, HD, '#1f3352'); band(WL, WL + .7, '#141414');
  // red: faded/chalky toward the stern, fresh glossy toward the bow, ragged roller edge between
  const edge = fresh * w;
  band(0, WL, '#c4664f');
  x.fillStyle = '#b01c14'; x.beginPath(); x.moveTo(w, Y(0)); x.lineTo(w, Y(WL));
  for (let yy = WL; yy >= 0; yy -= .25) x.lineTo(edge + Math.sin(yy * 3.1) * 18 + (R() - .5) * 40, Y(yy)); x.closePath(); x.fill();
  // roller streaks on the fresh paint, rust runs on the faded paint
  for (let i = 0; i < 500; i++) { const u = edge + R() * (w - edge), y1 = WL * (.2 + R() * .8), len = (.2 + R() * .5) * WL; x.fillStyle = `rgba(${R() < .5 ? '90,5,5' : '200,50,40'},${.025 + R() * .04})`; x.fillRect(u, Y(y1), 10 + R() * 30, Y(y1 - len) - Y(y1)); }
  for (let i = 0; i < 260; i++) { const u = R() * edge, y0 = R() * WL; const g = x.createLinearGradient(0, Y(y0), 0, Y(y0) + 60 + R() * 160); g.addColorStop(0, 'rgba(110,45,20,.55)'); g.addColorStop(1, 'rgba(110,45,20,0)'); x.fillStyle = g; x.fillRect(u, Y(y0), 3 + R() * 6, 220); }
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(240,200,190,${R() * .12})`; x.beginPath(); x.arc(R() * edge, Y(R() * WL), 4 + R() * 30, 0, 7); x.fill(); }
  // navy weathering streaks
  for (let i = 0; i < 300; i++) { const u = R() * w; x.fillStyle = `rgba(${R() < .5 ? '10,18,32' : '60,80,110'},${R() * .12})`; x.fillRect(u, Y(HD), 4 + R() * 10, Y(WL + .7) - Y(HD)); }
  // fresh drips at the bottom of the new paint
  for (let i = 0; i < 70; i++) { const u = edge + R() * (w - edge); x.fillStyle = 'rgba(150,10,8,.8)'; x.fillRect(u, Y(.9 + R() * 1.2), 3, 20 + R() * 50); }
  // bilge falls into shadow toward the keel, a soft sheen just under the boot top
  { const g = x.createLinearGradient(0, Y(WL), 0, Y(0)); g.addColorStop(0, 'rgba(255,190,170,.10)'); g.addColorStop(.45, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,0,0,.55)'); x.fillStyle = g; x.fillRect(0, Y(WL), w, Y(0) - Y(WL)); }
  // welded plates: vertical seams every ~3.5 units, horizontal seams at fixed heights
  const seam = (x0, y0, x1, y1) => { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0 + 2, y0 + 2); x.lineTo(x1 + 2, y1 + 2); x.stroke(); };
  for (let i = 1; i < 20; i++) { const u = i / 20 * w + (R() - .5) * 20; seam(u, 0, u, h); }
  [2.4, 4.8, 9.6, 12.6].forEach(y => seam(0, Y(y), w, Y(y)));
  // rivet-ish weld dots along seams near the bow
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  // bump: seams + streak texture in grayscale
  const b = document.createElement('canvas'); b.width = 2048; b.height = 512; const bx = b.getContext('2d'); bx.fillStyle = '#808080'; bx.fillRect(0, 0, 2048, 512);
  bx.strokeStyle = '#303030'; bx.lineWidth = 4; for (let i = 1; i < 20; i++) { const u = i / 20 * 2048; bx.beginPath(); bx.moveTo(u, 0); bx.lineTo(u, 512); bx.stroke(); }
  [2.4, 4.8, 9.6, 12.6].forEach(y => { const yy = 512 - y / HD * 512; bx.beginPath(); bx.moveTo(0, yy); bx.lineTo(2048, yy); bx.stroke(); });
  for (let i = 0; i < 3000; i++) { bx.fillStyle = `rgba(${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},.04)`; bx.fillRect(R() * 2048, R() * 512, 2 + R() * 8, 2 + R() * 30); }
  const bt = new THREE.CanvasTexture(b); return { map: t, bump: bt };
}
function hullMesh({ fresh = .70 } = {}) {
  const g = new THREE.BoxGeometry(HL, HD, HB, 160, 48, 36); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + HD / 2, z = p.getZ(i);
    const b = clamp(1 - y / 3.2); z *= 1 - .32 * b * b;
    const kb = clamp((x - (HL / 2 - 16)) / 16); z *= Math.pow(1 - kb * kb, .55);
    if (kb > 0) { x += y * .35 * kb; y = Math.max(y, kb * kb * 5); }
    const ks = clamp(((-HL / 2 + 9) - x) / 9); z *= 1 - .45 * ks; y = Math.max(y, ks * 4);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const { map, bump } = hullTex(makeNoise(7), rng(17), { fresh });
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2.5, roughness: .55, clearcoat: .3, clearcoatRoughness: .35 }));
  m.castShadow = m.receiveShadow = true; return m;
}
// things bolted to the hull side (+z face): sea-chest grilles, anodes, thruster tunnel
function hullFittings(y0) {
  const g = new THREE.Group(); const z = HB / 2;
  const frameM = new THREE.MeshPhysicalMaterial({ color: '#8f1510', roughness: .5, clearcoat: .3 }); const darkM = new THREE.MeshStandardMaterial({ color: '#1a0605', roughness: .8 });
  const grille = (x, y, w, h) => { const gg = new THREE.Group(); const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), darkM); gg.add(back);
    for (let i = 0; i <= 8; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, .07, .12), frameM); s.position.set(0, -h / 2 + i * h / 8, .06); gg.add(s); }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + .2, .14, .18), frameM); fr.position.set(0, h / 2, .08); gg.add(fr); const fb = fr.clone(); fb.position.y = -h / 2; gg.add(fb);
    gg.position.set(x, y0 + y, z + .02); gg.rotation.z = -.15; gg.traverse(o => o.castShadow = o.receiveShadow = true); g.add(gg); };
  grille(HL / 2 - 30, 4.2, 2.4, 1.6); grille(HL / 2 - 12, 5.0, 2.0, 1.3); grille(HL / 2 - 44, 3.8, 2.6, 1.7);
  const anM = new THREE.MeshStandardMaterial({ color: '#9ea4aa', metalness: .7, roughness: .45 });
  for (let i = 0; i < 12; i++) { const a = new THREE.Mesh(new THREE.BoxGeometry(.9, .35, .22), anM); a.position.set(HL / 2 - 52 + i * 3.6, y0 + 3.2 + (i % 2) * 1.6, z + .1); a.castShadow = true; g.add(a); }
  const tun = new THREE.Mesh(new THREE.TorusGeometry(1.1, .12, 12, 48), frameM); tun.position.set(HL / 2 - 7, y0 + 4.2, z * .55 + .2); tun.rotation.y = .5; g.add(tun);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.08, 40), darkM); hole.position.copy(tun.position); hole.rotation.y = .5; g.add(hole);
  return g;
}
function draftMarks() {
  const t = canvasTex(256, 1024, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f4f1ea'; c.font = 'bold 92px Poppins, sans-serif'; c.textAlign = 'center';
    for (let i = 0; i < 6; i++) { const y = h - 60 - i * 165; c.fillText(`${4 + i * 2}M`, w / 2, y); c.fillRect(w / 2 - 70, y + 16, 140, 10); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 6.0), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6 })); return m;
}
function worker(R) {
  const g = new THREE.Group(); const vest = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: .6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .75, 6, 12), vest); body.position.y = 1.05; g.add(body);
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .55, 4, 10), new THREE.MeshStandardMaterial({ color: '#253047' })); legs.position.y = .42; g.add(legs);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshStandardMaterial({ color: '#c99a78' })); head.position.y = 1.72; g.add(head);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(.24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f5f5f0', roughness: .4 })); hat.position.y = 1.78; g.add(hat);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 4.9, 8), new THREE.MeshStandardMaterial({ color: '#e8c547' })); pole.position.set(.35, 3.45, -1.37); pole.rotation.x = -.5; g.add(pole);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .6, 16), new THREE.MeshStandardMaterial({ color: '#b8251c' })); roller.rotation.z = Math.PI / 2; roller.position.set(.35, 5.6, -2.5); g.add(roller);
  // hi-vis stripes, arms reaching up to the pole, boots, gloves
  const refl = new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: .2, metalness: .5, emissive: '#5a6068', emissiveIntensity: .3 });
  [.92, 1.22].forEach(y => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.287, .287, .06, 24, 1, true), refl); b.position.y = y; g.add(b); });
  const armM = vest, glove = new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: .8 });
  [[-.3, 1.9], [.3, 2.5]].forEach(([sx, hy]) => { const sh = v3(sx, 1.42, 0), hand = v3(.35, hy, -.1 - (hy - 1.9) * .55 - .35);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(.085, sh.distanceTo(hand) - .1, 4, 8), armM); a.position.lerpVectors(sh, hand, .5); a.quaternion.setFromUnitVectors(v3(0, 1, 0), hand.clone().sub(sh).normalize()); g.add(a);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), glove); gl.position.copy(hand); g.add(gl); });
  [-.11, .11].forEach(bx => { const bt = new THREE.Mesh(new THREE.BoxGeometry(.16, .14, .3), new THREE.MeshStandardMaterial({ color: '#2b2018', roughness: .7 })); bt.position.set(bx, .07, .05); g.add(bt); });
  g.traverse(o => { o.castShadow = true; }); return g;
}
function paintTin() {
  const label = canvasTex(2048, 512, (c, w, h) => {
    c.fillStyle = '#ecebe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8251c'; c.fillRect(0, 0, w, 70); c.fillRect(0, h - 70, w, 70);
    c.fillStyle = '#16181c'; c.font = '800 64px Poppins, sans-serif'; c.textAlign = 'center'; c.fillText('ANTIFOULING', w * .5, 180);
    c.fillStyle = '#b8251c'; c.font = '800 108px Poppins, sans-serif'; c.fillText('COPPER', w * .5, 320);
    c.fillStyle = '#16181c'; c.font = '600 30px Poppins, sans-serif'; c.fillText('BELOW THE WATERLINE', w * .5, 400); });
  label.wrapS = THREE.ClampToEdgeWrapping; label.repeat.set(1, 1); label.offset.set(0, 0);
  const g = new THREE.Group();
  const side = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .62, 64, 1, true, -Math.PI, Math.PI * 2), new THREE.MeshPhysicalMaterial({ map: label, roughness: .35, clearcoat: .6 })); side.position.y = .31; g.add(side);
  const metal = new THREE.MeshStandardMaterial({ color: '#b9bcc2', metalness: 1, roughness: .3 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.42, .025, 10, 64), metal); rim.rotation.x = Math.PI / 2; rim.position.y = .62; g.add(rim);
  const top = new THREE.Mesh(new THREE.CircleGeometry(.41, 64), new THREE.MeshPhysicalMaterial({ color: '#a3170f', roughness: .15, clearcoat: 1 })); top.rotation.x = -Math.PI / 2; top.position.y = .615; g.add(top);
  const bot = new THREE.Mesh(new THREE.CircleGeometry(.42, 48), metal); bot.rotation.x = Math.PI / 2; bot.position.y = .002; g.add(bot);
  // paint dripping over the rim
  const drip = new THREE.MeshPhysicalMaterial({ color: '#a3170f', roughness: .12, clearcoat: 1 });
  [[1.45, .18], [2.2, .26], [-1.5, .12], [3.0, .2]].forEach(([a, l]) => { const d = new THREE.Mesh(new THREE.CapsuleGeometry(.035, l, 4, 8), drip); d.position.set(Math.sin(a) * .425, .62 - l / 2, Math.cos(a) * .425); g.add(d); });
  g.traverse(o => { o.castShadow = true; o.receiveShadow = true; }); return g;
}

// ---------------- dry dock (shots 1 + 2) ----------------
export function makeDock(renderer) {
  const scene = new THREE.Scene(); const N = makeNoise(5); const R = rng(3);
  const sunDir = v3(.85, .55, .32).normalize();
  const sky = skyDome({ top: '#2f6fc4', horizon: '#cfe1f2', bottom: '#8a8f96', sunDir, sunColor: '#fff2d8', sunPower: 30, glow: .8 });
  scene.add(sky); scene.environment = envFrom(renderer, sky); scene.environmentIntensity = .8;
  scene.fog = new THREE.Fog('#c9d8e6', 60, 260);
  // clouds: soft white puffs
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#dfe9f5', emissiveIntensity: .5 });
  for (let i = 0; i < 14; i++) { const cg = new THREE.Group(); for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(6 + R() * 6, 16, 12), cm); s.position.set(k * 7 + R() * 4, R() * 4, R() * 4); cg.add(s); } cg.position.set(-150 + R() * 300, 70 + R() * 40, -160 - R() * 80); scene.add(cg); }

  // dry-dock floor: worn slabs with joints, oil/water stains, rust and paint overspray
  const concrete = fnTex(1024, 1024, (u, v) => { const n = N.fbm(u * 22, v * 22), big = N.fbm(u * 3 + 7, v * 3);
    let k = .62 + .22 * n + .16 * big; const ju = Math.abs(((u * 12) % 1) - .5), jv = Math.abs(((v * 12) % 1) - .5); if (ju > .485 || jv > .485) k *= .55;
    const stain = Math.max(0, N.fbm(u * 6 + 3, v * 6 - 2) - .55) * 2.2; k *= 1 - .45 * Math.min(1, stain);
    const rust = Math.max(0, N.fbm(u * 9 - 5, v * 9 + 4) - .62) * 3; return [168 * k + 40 * rust, 160 * k + 12 * rust, 148 * k, 255]; }, { repeat: 6 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), new THREE.MeshStandardMaterial({ map: concrete, bumpMap: concrete, bumpScale: 1.2, roughness: .8 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: '#8d9097', roughness: .9 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(200, 14, 2), wallM); wall.position.set(0, 7, -24); wall.receiveShadow = true; scene.add(wall);
  // red paint spatter on the floor
  const spat = new THREE.MeshStandardMaterial({ color: '#a8190f', roughness: .3 });
  for (let i = 0; i < 70; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.05 + R() * .18, 16), spat); d.rotation.x = -Math.PI / 2; d.position.set(HL / 2 - 30 + R() * 18, .01, HB / 2 + .5 + R() * 6); scene.add(d); }

  const hull = hullMesh(); hull.position.y = 1.6; scene.add(hull); scene.add(hullFittings(1.6));
  const marks = draftMarks(); marks.position.set(HL / 2 - 19, 1.6 + 3.4, HB / 2 + .03); scene.add(marks);
  const blockM = new THREE.MeshStandardMaterial({ color: '#6b5a44', roughness: .9 });
  for (let x = -HL / 2 + 6; x < HL / 2 - 8; x += 6) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 4), blockM); b.position.set(x, .8, 0); b.castShadow = b.receiveShadow = true; scene.add(b); }
  // scaffolding tower near the bow
  const sm = new THREE.MeshStandardMaterial({ color: '#9aa1ab', metalness: .6, roughness: .4 });
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 12, 8), sm); post.position.set(HL / 2 - 27 + i * 2.4, 6, HB / 2 + 1.2 + j * 2); post.castShadow = true; scene.add(post); }
  for (let h = 1; h < 12; h += 2.2) { const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, .1, 2.4), new THREE.MeshStandardMaterial({ color: '#c79a52' })); deck.position.set(HL / 2 - 25.8, h, HB / 2 + 2.2); deck.castShadow = true; scene.add(deck); }
  for (const sx of [HL / 2 - 34, HL / 2 - 15]) { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 13, 8), sm); post.position.set(sx + i * 2.4, 6.5, HB / 2 + 1.2 + j * 2); post.castShadow = true; scene.add(post); }
    for (let h = 1.2; h < 13; h += 2.4) { const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, .08, .08), sm); rail.position.set(sx + 1.2, h, HB / 2 + 1.2); rail.castShadow = true; scene.add(rail);
      const br = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.4, 6), sm); br.position.set(sx + 1.2, h + 1.2, HB / 2 + 3.2); br.rotation.z = .8; br.castShadow = true; scene.add(br); } }
  // gantry crane: tall legs + boom whose shadow rakes across the hull
  const cm2 = new THREE.MeshStandardMaterial({ color: '#e0b22a', roughness: .5, metalness: .3 });
  const leg = new THREE.Mesh(new THREE.BoxGeometry(1, 30, 1), cm2); leg.position.set(HL / 2 - 10, 15, HB / 2 + 12); leg.castShadow = true; scene.add(leg);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 34), cm2); boom.position.set(HL / 2 - 10, 29, HB / 2 - 3); boom.castShadow = true; scene.add(boom);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 20, 6), new THREE.MeshStandardMaterial({ color: '#222' })); cable.position.set(HL / 2 - 10, 19, HB / 2 - 1); cable.castShadow = true; scene.add(cable);
  // foreground: coiled hose, pallet of crates, more tins
  const hoseM = new THREE.MeshStandardMaterial({ color: '#1d1d1f', roughness: .6 });
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.9 - i * .12, .07, 10, 48), hoseM); r.rotation.x = Math.PI / 2; r.position.set(HL / 2 - 16.5, .07 + i * .02, HB / 2 + 7.2); r.castShadow = true; scene.add(r); }
  const hosePts = []; for (let k = 0; k <= 30; k++) hosePts.push(v3(HL / 2 - 16.5 - k * .5, .07, HB / 2 + 7.2 - Math.sin(k * .25) * 1.2 - k * .1));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hosePts), 120, .07, 8), hoseM));
  const crateM = new THREE.MeshStandardMaterial({ map: fnTex(256, 256, (u, v) => { const k = .7 + .3 * Math.sin(v * 60 + N.fbm(u * 4, v * 4) * 4) * .5; return [180 * k, 135 * k, 80 * k, 255]; }), roughness: .8 });
  const pal = new THREE.Mesh(new THREE.BoxGeometry(2.2, .25, 1.6), crateM); pal.position.set(HL / 2 - 25.5, .12, HB / 2 + 5.6); pal.castShadow = pal.receiveShadow = true; scene.add(pal);
  for (let i = 0; i < 3; i++) { const cr = new THREE.Mesh(new THREE.BoxGeometry(1, .8, .9), crateM); cr.position.set(HL / 2 - 26.1 + (i % 2) * 1.1, .65 + (i > 1 ? .8 : 0), HB / 2 + 5.6); cr.castShadow = cr.receiveShadow = true; scene.add(cr); }
  const w1 = worker(R); w1.position.set(HL / 2 - 21.2, 0, HB / 2 + 2.45); w1.rotation.y = 0; scene.add(w1);
  const w3 = worker(R); w3.position.set(HL / 2 + 9, 0, 13); w3.rotation.y = -2.2; scene.add(w3);
  const w2 = worker(R); w2.position.set(HL / 2 - 31, 0, HB / 2 + 3.2); w2.rotation.y = .15; scene.add(w2);
  const tin = paintTin(); tin.position.set(HL / 2 - 23.3, 0, HB / 2 + 4.1); tin.rotation.y = .45; scene.add(tin);
  const tin2 = paintTin(); tin2.position.set(HL / 2 - 24.4, 0, HB / 2 + 3.4); tin2.rotation.y = -.5; tin2.scale.setScalar(.95); scene.add(tin2);

  const sun = new THREE.DirectionalLight('#fff1d6', 4.2); sun.position.copy(sunDir.clone().multiplyScalar(60)); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 22, bottom: -14, near: 1, far: 160 }); sun.shadow.bias = -.0003; sun.shadow.intensity = .85; sun.target.position.set(HL / 2 - 22, 4, 4); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#bcd6f5', '#8a7a66', .7));
  const dust = motes({ n: 120, box: [16, 8, 10], center: v3(HL / 2 - 23, 3, HB / 2 + 6), color: '#fff4dc', power: 3, size: .02, seed: 4 }); scene.add(dust);

  const grade = { contrast: 1.06, sat: 1.12, vig: .45, shadow: [.92, .98, 1.06], high: [1.04, 1.0, .96], lift: [.02, .02, .03], gain: [1.02, 1, .98] };
  const cam1 = new THREE.PerspectiveCamera(42, 1080 / 1920, .1, 2000), cam2 = cam1.clone();
  const S1 = { scene, cam: cam1, update(t, T) { dust.update(T);
      // low worm's-eye at the bow, craning up and sliding along the hull to reveal the red belly
      const k = easeInOut(seg(t, 0, 3.9));
      cam1.position.copy(lerpV(v3(HL / 2 + 16, 1.0, HB / 2 + 24), v3(HL / 2 - 17.2, .75, HB / 2 + 9.6), k)).add(drift(T, .035, 1));
      cam1.lookAt(lerpV(v3(HL / 2 - 14, 8.5, 0), v3(HL / 2 - 21.8, 4.6, HB / 2 - 1), k));
      return { focus: cam1.position.distanceTo(v3(HL / 2 - 21.2, 1.6, HB / 2 + 2.45)), K: 26, exposure: 1.0, bloom: { strength: .35, radius: .5, threshold: 2 }, grade }; } };
  const S2 = { scene, cam: cam2, update(t, T) { dust.update(T);
      // medium on the tins; on "armor" a fast push-in that lands on the label
      const k = easeInOut(seg(t, 0, 1.4)), p = easeOut(seg(t, 1.42, 1.92));
      const tp = tin.position.clone().add(v3(0, .34, 0));
      const a = v3(HL / 2 - 20.2, 1.9, HB / 2 + 9.4), b = v3(HL / 2 - 20.8, 1.6, HB / 2 + 8.4), c = tp.clone().add(v3(.8, .1, 2.1));
      cam2.position.copy(lerpV(lerpV(a, b, k), c, p)).add(drift(T, .02, 2)); cam2.lookAt(lerpV(v3(HL / 2 - 23.6, 1.2, HB / 2 + 2.5), tp, p));
      return { focus: cam2.position.distanceTo(tp), K: lerp(30, 55, p), exposure: 1.0, bloom: { strength: .35, radius: .5, threshold: 2 }, grade }; } };
  return { S1, S2 };
}

// ---------------- underwater (shot 3) ----------------
export function makeUnder(renderer) {
  const scene = new THREE.Scene(); const R = rng(11); const N = makeNoise(13);
  scene.background = new THREE.Color('#0e7fae'); scene.fog = new THREE.FogExp2('#1590bd', .016);
  const env = skyDome({ top: '#7fd0f0', horizon: '#1f6f93', bottom: '#06202f', sunDir: v3(0, 1, 0), sunColor: '#ffffff', sunPower: 0, glow: 1 });
  scene.environment = envFrom(renderer, env); scene.environmentIntensity = 1.2;
  const hull = hullMesh(); hull.position.y = -WL; scene.add(hull); // waterline at y = 0
  const surfTex = fnTex(512, 512, (u, v) => { const k = Math.pow(N.fbm(u * 10, v * 10), 2) * 1.6; return [180 * k + 40, 230 * k + 60, 255 * k + 80, 255]; }, { repeat: 6 });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ map: surfTex, side: THREE.DoubleSide, fog: false, color: new THREE.Color(1.6, 1.8, 2.0) })); surface.rotation.x = Math.PI / 2; surface.position.y = .05; scene.add(surface);
  const beams = []; for (let i = 0; i < 7; i++) { const b = lightBeam({ length: 30, r0: 1.2, r1: 3.5, color: '#9fe3ff', intensity: .7, seed: i }); b.position.set(-20 + i * 7 + R() * 3, 0, 9 + R() * 10); b.rotation.z = .25; b.rotation.x = -.15; scene.add(b); beams.push(b); }
  const sun = new THREE.DirectionalLight('#bfefff', 2.2); sun.position.set(10, 30, 20); scene.add(sun);
  scene.add(new THREE.HemisphereLight('#8fd8f5', '#0b3a55', 2.0)); const side = new THREE.DirectionalLight('#fff0dc', 2.6); side.position.set(10, 4, 30); scene.add(side);
  const plankton = motes({ n: 500, box: [40, 14, 20], center: v3(10, -7, 12), color: '#cfefff', power: 2.2, size: .025, seed: 9 }); scene.add(plankton);
  // a small school of fish crossing
  const fishTex = canvasTex(256, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1d4fd8'); g.addColorStop(.45, '#ffd21f'); g.addColorStop(1, '#fff6d0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#0d1a3a'; for (let i = 0; i < 4; i++) c.fillRect(40 + i * 50, 0, 10, h * .55); });
  const fishM = new THREE.MeshStandardMaterial({ map: fishTex, metalness: .3, roughness: .35 }); const fg = new THREE.SphereGeometry(.22, 16, 10); fg.scale(2.4, .9, .5);
  const fish = []; for (let i = 0; i < 36; i++) { const f = new THREE.Mesh(fg, fishM); const d = { f, o: v3(R() * 6, R() * 3, R() * 4), ph: R() * 6 }; fish.push(d); scene.add(f); }
  // sandy seabed with rocks and swaying weed far below the keel
  const sand = fnTex(512, 512, (u, v) => { const k = .75 + .25 * N.fbm(u * 18, v * 18) + .1 * Math.sin(u * 60 + N.fbm(u * 3, v * 3) * 6); return [214 * k, 196 * k, 150 * k, 255]; }, { repeat: 8 });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: sand, roughness: .95 })); bed.rotation.x = -Math.PI / 2; bed.position.y = -24; scene.add(bed);
  const rockM = new THREE.MeshStandardMaterial({ color: '#6f6a5c', roughness: .9 }), weedM = new THREE.MeshStandardMaterial({ color: '#3fae4a', roughness: .6, side: THREE.DoubleSide });
  const weeds = []; for (let i = 0; i < 40; i++) { const x = -10 + R() * 50, z = -5 + R() * 35; if (R() < .4) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.8 + R() * 1.6, 1), rockM); r.position.set(x, -24, z); r.scale.y = .6; scene.add(r); }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(.35, 3 + R() * 4, 1, 6), weedM); w.geometry.translate(0, (w.geometry.parameters.height) / 2, 0); w.position.set(x + 1, -24, z); w.rotation.y = R() * 3; scene.add(w); weeds.push({ w, ph: R() * 6 }); }
  const cam = new THREE.PerspectiveCamera(46, 1080 / 1920, .1, 600);
  const grade = { contrast: 1.04, sat: 1.05, vig: .6, shadow: [.85, 1.0, 1.1], high: [.98, 1.02, 1.05], lift: [.01, .03, .045], gain: [.95, 1.02, 1.05] };
  return { scene, cam, update(t, T) {
    plankton.update(T); beams.forEach(b => b.material.uniforms.time.value = T); weeds.forEach(o => { o.w.rotation.z = Math.sin(T * 1.3 + o.ph) * .18; });
    fish.forEach((d, i) => { const x = 30 - T * 3.2 + d.o.x; d.f.position.set(x, -6 + d.o.y + Math.sin(T * 2 + d.ph) * .2, 18 + d.o.z); d.f.rotation.y = Math.PI + Math.sin(T * 6 + d.ph) * .15; });
    // drifting under the hull, looking up the red side to the bright surface
    const k = easeInOut(seg(t, -.2, 3.2));
    cam.position.copy(lerpV(v3(26, -5.5, 22), v3(16, -4.5, 19), k)).add(drift(T, .05, 3)); cam.lookAt(lerpV(v3(12, -3.0, 4), v3(4, -2.6, 4), k));
    return { focus: cam.position.distanceTo(v3(10, -3, HB / 2)), K: 18, exposure: 1.05, bloom: { strength: .5, radius: .7, threshold: 1.3 }, grade };
  } };
}

// ---------------- fouling macro (shot 4) ----------------
export function makeFouling(renderer) {
  const scene = new THREE.Scene(); const R = rng(21); const N = makeNoise(23);
  scene.background = new THREE.Color('#0f86b0'); scene.fog = new THREE.FogExp2('#1590bd', .035);
  const env = skyDome({ top: '#8fd8f5', horizon: '#1f6f93', bottom: '#06202f', sunDir: v3(0, 1, 0), sunColor: '#ffffff', sunPower: 0, glow: 1 });
  scene.environment = envFrom(renderer, env); scene.environmentIntensity = 1.1;
  // the red hull paint itself, scuffed, with green algae film and brown rust blooms
  const steel = fnTex(1024, 1024, (u, v) => { const k = .7 + .3 * N.fbm(u * 10, v * 10); const rust = Math.pow(clamp(N.fbm(u * 5 + 7, v * 5) * 1.6 - .75), 1.2); const alg = clamp(N.fbm(u * 4 - 3, v * 4 + 1) * 2 - .9);
    let r = 178 * k, g = 34 * k, b = 26 * k; r = lerp(r, 120, alg * .6); g = lerp(g, 140, alg * .6); b = lerp(b, 40, alg * .6); return [lerp(r, 150, rust), lerp(g, 78, rust), lerp(b, 36, rust), 255]; });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: steel, bumpMap: steel, bumpScale: 2, roughness: .5, metalness: .1 })); scene.add(plate); // plate in the xy plane, facing +z
  const seamM = new THREE.MeshStandardMaterial({ color: '#5c6166', roughness: .6, metalness: .5 });
  const seam = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 30, 10), seamM); seam.rotation.z = Math.PI / 2; seam.position.set(0, .6, .02); scene.add(seam);
  // barnacles (pop in), mussels, slime
  // barnacle: ridged volcano of six plates, cream with purple-brown stripes, dark slit with white beak plates
  const shellTex = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 36; i++) { c.fillStyle = `rgba(${120 + R() * 40},${70 + R() * 20},${90 + R() * 30},${.25 + R() * .35})`; c.fillRect(i / 36 * w, 0, 4 + R() * 8, h); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(90,70,50,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const shell = new THREE.MeshStandardMaterial({ map: shellTex, roughness: .7 }); const hole = new THREE.MeshStandardMaterial({ color: '#2b1e22', roughness: .5 });
  const bg = new THREE.CylinderGeometry(.1, .3, .32, 48, 6); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); const a = Math.atan2(z, x); const d = 1 + .13 * Math.pow(Math.abs(Math.sin(a * 3)), .6) + .05 * Math.sin(a * 17 + y * 20); p.setXYZ(i, x * d, y, z * d); } bg.computeVertexNormals(); }
  bg.rotateX(Math.PI / 2); bg.translate(0, 0, .16);
  const beakM = new THREE.MeshStandardMaterial({ color: '#f6f2ea', roughness: .4 }); const beakG = new THREE.SphereGeometry(.05, 10, 8); beakG.scale(1, .5, .35);
  const items = [];
  for (let i = 0; i < 70; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(bg, shell)); const h = new THREE.Mesh(new THREE.CircleGeometry(.08, 20), hole); h.position.z = .315; g.add(h); [-1, 1].forEach(sd => { const bk = new THREE.Mesh(beakG, beakM); bk.position.set(sd * .025, 0, .325); g.add(bk); });
    const s = .6 + R() * .9; g.position.set(-4 + R() * 8, -3.2 + R() * 7, 0); g.rotation.z = R() * 6; g.userData = { s, t0: .05 + R() * 2.4 }; g.scale.setScalar(0); scene.add(g); items.push(g); }
  const musTex = canvasTex(128, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a3a6a'); g.addColorStop(.6, '#1a2240'); g.addColorStop(1, '#5a4a2a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,180,230,.25)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(w / 2, h * .9, w * (.1 + i * .03), h * (.08 + i * .06), 0, Math.PI, 2 * Math.PI); c.stroke(); } });
  const musM = new THREE.MeshPhysicalMaterial({ map: musTex, roughness: .25, clearcoat: 1, iridescence: .6, iridescenceIOR: 1.6 }); const mg = new THREE.SphereGeometry(.25, 16, 10); mg.scale(1, 2.2, .7);
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(mg, musM); const cx = R() < .5 ? -1.8 : 1.6; m.position.set(cx + (R() - .5) * 1.6, -1.2 + (R() - .5) * 2.4, .14); m.rotation.z = R() * 6; m.userData = { s: .8 + R() * .5, t0: .55 + R() * .5 }; m.scale.setScalar(0); scene.add(m); items.push(m); }
  const slimeTex = canvasTex(256, 256, (c, w, h) => { const g = c.createRadialGradient(128, 128, 10, 128, 128, 126); g.addColorStop(0, 'rgba(120,160,50,.7)'); g.addColorStop(.7, 'rgba(100,140,40,.45)'); g.addColorStop(1, 'rgba(80,120,30,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const slimes = []; for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(.8, 32), new THREE.MeshStandardMaterial({ map: slimeTex, transparent: true, depthWrite: false, roughness: .3 }));
    s.position.set(-3.5 + R() * 7, -3 + R() * 6, .01); s.userData = { s: 1 + R() * 1.4, t0: 1.15 + R() * .6 }; s.scale.setScalar(0); scene.add(s); slimes.push(s); }
  const key = new THREE.DirectionalLight('#fff4e0', 3.4); key.position.set(-6, 10, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); key.shadow.bias = -.0005; key.shadow.intensity = .6; scene.add(key);
  plate.receiveShadow = true; scene.traverse(o => { if (o.isMesh && o !== plate) o.castShadow = true; });
  scene.add(new THREE.HemisphereLight('#9fe6ff', '#1a4a5a', 1.6));
  // seaweed strands waving off the plate
  const weedM = new THREE.MeshStandardMaterial({ color: '#78d64e', roughness: .5, side: THREE.DoubleSide }); const weeds = [];
  for (let i = 0; i < 0; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.12, 1.2 + R() * 1.4, 1, 8), weedM); w.geometry.translate(0, w.geometry.parameters.height / 2, 0); w.position.set(-4 + R() * 8, -3.5 + R() * 6.5, .05); w.rotation.x = 1.35; w.userData.ph = R() * 6; scene.add(w); weeds.push(w); }
  const plankton = motes({ n: 160, box: [10, 10, 6], center: v3(0, 0, 3), color: '#d8f2ff', power: 2, size: .02, seed: 33 }); scene.add(plankton);
  const cam = new THREE.PerspectiveCamera(40, 1080 / 1920, .05, 200);
  const grade = { contrast: 1.05, sat: 1.05, vig: .6, shadow: [.85, 1.0, 1.1], high: [.98, 1.02, 1.05], lift: [.012, .03, .045], gain: [.96, 1.02, 1.05] };
  return { scene, cam, update(t, T) {
    plankton.update(T); weeds.forEach(w => { w.rotation.z = Math.sin(T * 1.6 + w.userData.ph) * .3; w.scale.setScalar(easeOut(seg(t, .9, 1.8))); });
    items.forEach(o => { const k = backOut(seg(t, o.userData.t0, o.userData.t0 + .32)); o.scale.setScalar(o.userData.s * Math.max(0, k)); });
    slimes.forEach(o => { const k = easeOut(seg(t, o.userData.t0, o.userData.t0 + 1.2)); o.scale.setScalar(o.userData.s * k); });
    const k = easeInOut(seg(t, -.2, 3.4));
    cam.position.copy(lerpV(v3(3.2, -2.4, 7.2), v3(-1.2, -1.0, 5.6), k)).add(drift(T, .03, 4)); cam.lookAt(lerpV(v3(1.2, -.4, 0), v3(-.6, .2, 0), k));
    return { focus: cam.position.distanceTo(v3(lerp(1.2, -.6, k), 0, .2)), K: 30, exposure: 1.1, bloom: { strength: .4, radius: .6, threshold: 1.5 }, grade };
  } };
}

// ---------------- bridge fuel gauge (shot 5) ----------------
export function makeBridge(renderer) {
  const scene = new THREE.Scene(); const R = rng(41);
  const sky = skyDome({ top: '#3c86d8', horizon: '#d7ecfa', bottom: '#1c5d8a', sunDir: v3(-.4, .5, -1), sunColor: '#fff2d8', sunPower: 20, glow: 1 });
  scene.add(sky); scene.environment = envFrom(renderer, sky); scene.environmentIntensity = .9;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshPhysicalMaterial({ color: '#1b5f8e', roughness: .15, clearcoat: 1 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -20; scene.add(sea);
  const panelTex = canvasTex(1024, 576, (c, w, h) => { c.fillStyle = '#56667c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(20,28,38,.7)'; c.lineWidth = 4; [[20, 20, 984, 536], [40, 330, 300, 220], [684, 330, 300, 220], [40, 40, 300, 270], [684, 40, 300, 270]].forEach(r => c.strokeRect(...r));
    c.fillStyle = 'rgba(15,20,28,.8)'; for (const [x, y] of [[30, 30], [994, 30], [30, 546], [994, 546]]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    c.fillStyle = '#e6ebf0'; c.font = '700 26px Poppins, sans-serif'; c.fillText('ENGINE', 70, 380); c.fillText('NAV', 714, 380); c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(0, 0, w, h * .35); });
  const panelM = new THREE.MeshStandardMaterial({ map: panelTex, roughness: .45, metalness: .25 });
  const console_ = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 2), panelM); console_.position.set(0, -.5, 0); scene.add(console_);
  // window frame behind
  const frameM = new THREE.MeshStandardMaterial({ color: '#f2f4f6', roughness: .4 });
  // throttle levers, switches and a green radar screen on the console
  const lever = new THREE.MeshStandardMaterial({ color: '#d9342b', roughness: .3, metalness: .3 }), sw = new THREE.MeshStandardMaterial({ color: '#e8e8e8', metalness: .8, roughness: .25 });
  [-2.9, -2.5].forEach(x => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .7, 10), sw); l.position.set(x, -.85, 1.2); l.rotation.x = .5; scene.add(l); const kn = new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 12), lever); kn.position.set(x, -.55, 1.38); scene.add(kn); });
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.08, .2, .08), sw); s.position.set(2.35 + (i % 3) * .3, -1.0 - Math.floor(i / 3) * .35, 1.07); s.rotation.x = i % 2 ? .4 : -.4; scene.add(s); }
  const radar = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#04170c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2bff7a'; c.lineWidth = 3; for (let r = 60; r < 256; r += 60) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); } const g = c.createConicGradient ? c.createConicGradient(0, 256, 256) : null; if (g) { g.addColorStop(0, 'rgba(43,255,122,.7)'); g.addColorStop(.15, 'rgba(43,255,122,0)'); c.fillStyle = g; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); } c.fillStyle = '#9bffbf'; [[330, 180], [150, 300], [380, 360]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }); });
  const rad = new THREE.Mesh(new THREE.CircleGeometry(.6, 48), new THREE.MeshBasicMaterial({ map: radar, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) })); rad.position.set(2.7, .55, 1.02); scene.add(rad);
  const radRing = new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 12, 48), sw); radRing.position.copy(rad.position); scene.add(radRing);
  // bright sea horizon outside with a distant ship
  const far = new THREE.Mesh(new THREE.BoxGeometry(30, 4, 6), new THREE.MeshStandardMaterial({ color: '#c0392b' })); far.position.set(-60, -18, -400); scene.add(far);
  const farTop = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 5), new THREE.MeshStandardMaterial({ color: '#f2f2f2' })); farTop.position.set(-70, -13, -400); scene.add(farTop);
  const sunIn = new THREE.DirectionalLight('#ffe6c0', 3.2); sunIn.position.set(-4, 8, -10); sunIn.castShadow = true; sunIn.shadow.mapSize.set(2048, 2048); Object.assign(sunIn.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sunIn.shadow.intensity = .6; scene.add(sunIn);
  [-3.6, -1.2, 1.2, 3.6].forEach(x => { const f = new THREE.Mesh(new THREE.BoxGeometry(.25, 7, .25), frameM); f.position.set(x, 3.5, -4); scene.add(f); });
  const sill = new THREE.Mesh(new THREE.BoxGeometry(10, .3, .4), frameM); sill.position.set(0, 1.8, -4); scene.add(sill);
  // gauge
  const face = document.createElement('canvas'); face.width = face.height = 512; const fctx = face.getContext('2d'); const faceTex = new THREE.CanvasTexture(face); faceTex.colorSpace = THREE.SRGBColorSpace;
  const drawFace = () => { const c = fctx, w = 512; c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, w); c.lineWidth = 34; const cx = 256, cy = 280, r = 175;
    [['#2fa84f', -1.25, -.35], ['#f2c230', -.35, .35], ['#d9342b', .35, 1.25]].forEach(([col, a0, a1]) => { c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, r, a0 - Math.PI / 2, a1 - Math.PI / 2); c.stroke(); });
    c.fillStyle = '#1a1d22'; c.font = '800 64px Poppins, sans-serif'; c.textAlign = 'center'; c.fillText('FUEL', cx, 420); c.font = '600 30px Poppins, sans-serif'; c.fillText('BURN RATE', cx, 460); faceTex.needsUpdate = true; };
  drawFace();
  const gauge = new THREE.Group(); gauge.position.set(0, .45, 1.0); scene.add(gauge);
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, .2, 64), new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 1, roughness: .25 })); bezel.rotation.x = Math.PI / 2; gauge.add(bezel);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(.95, 64), new THREE.MeshStandardMaterial({ map: faceTex, roughness: .4 })); dial.position.z = .105; gauge.add(dial);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(.96, 64), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, transmission: 0, transparent: true, opacity: .12, clearcoat: 1 })); glass.position.z = .14; gauge.add(glass);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(.05, .72, .02), new THREE.MeshStandardMaterial({ color: '#d9342b', roughness: .3 })); needle.geometry.translate(0, .32, 0); const hub = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .05, 20), new THREE.MeshStandardMaterial({ color: '#222', metalness: .8, roughness: .3 })); hub.rotation.x = Math.PI / 2;
  const nGroup = new THREE.Group(); nGroup.position.set(0, -.08, .12); nGroup.add(needle, hub); gauge.add(nGroup);
  // digital readout
  const dc = document.createElement('canvas'); dc.width = 512; dc.height = 192; const dctx = dc.getContext('2d'); const dTex = new THREE.CanvasTexture(dc); dTex.colorSpace = THREE.SRGBColorSpace;
  const drawD = v => { dctx.fillStyle = '#0b0f0c'; dctx.fillRect(0, 0, 512, 192); dctx.fillStyle = v >= 35 ? '#ff4a3a' : '#ffb13a'; dctx.font = '800 120px Poppins, sans-serif'; dctx.textAlign = 'center'; dctx.fillText(`+${Math.round(v)}%`, 256, 140); dTex.needsUpdate = true; };
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .64), new THREE.MeshBasicMaterial({ map: dTex, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) })); disp.position.set(0, -1.25, 1.02); scene.add(disp);
  const dl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .25), new THREE.MeshBasicMaterial({ map: canvasTex(512, 76, (c) => { c.fillStyle = '#2a3442'; c.fillRect(0, 0, 512, 76); c.fillStyle = '#cfd6de'; c.font = '700 44px Poppins, sans-serif'; c.textAlign = 'center'; c.fillText('FUEL USE', 256, 54); }) })); dl.position.set(0, -.78, 1.02); scene.add(dl);
  // a few small indicator lights
  for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(.06, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(['#3cff6a', '#ffb13a', '#3cc8ff'][i % 3]).multiplyScalar(3), toneMapped: false })); l.position.set(-1.25 + i * .35, -1.8, 1.02); scene.add(l); }
  const key = new THREE.DirectionalLight('#fff2dc', 3.0); key.position.set(-3, 6, 8); key.castShadow = true; scene.add(key);
  scene.add(new THREE.HemisphereLight('#d8ecff', '#4a5a70', 1.4)); scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); sea.castShadow = false;
  const cam = new THREE.PerspectiveCamera(40, 1080 / 1920, .05, 3000);
  const grade = { contrast: 1.06, sat: 1.08, vig: .55, shadow: [.92, .98, 1.06], high: [1.04, 1.0, .96], lift: [.02, .02, .03], gain: [1.02, 1, .98] };
  return { scene, cam, update(t, T) {
    // needle climbs from green into red; readout counts up with "forty percent"
    const v = 40 * easeInOut(seg(t, 1.5, 2.6)); drawD(v);
    nGroup.rotation.z = -lerp(-1.0, .95, easeInOut(seg(t, .4, 2.6))) + Math.sin(T * 30) * .01 * seg(t, 2.4, 3);
    const k = easeInOut(seg(t, 0, 1.5)), p = easeOut(seg(t, 1.72, 2.2));
    const a = v3(.5, -1.0, 10.2), b = v3(.25, -1.2, 8.8), c = v3(.1, -1.3, 7.6);
    cam.position.copy(lerpV(lerpV(a, b, k), c, p)).add(drift(T, .02, 5)); cam.lookAt(lerpV(v3(0, -1.5, 1), v3(0, -1.4, 1), p));
    return { focus: cam.position.distanceTo(v3(0, 0, 1)), K: 40, exposure: 1.0, bloom: { strength: .45, radius: .5, threshold: 1.6 }, grade };
  } };
}
