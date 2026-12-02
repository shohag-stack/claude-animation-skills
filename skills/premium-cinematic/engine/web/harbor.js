// Opening shot: the camera starts under the water on the red bottom, rises through the waterline and climbs
// to the deck to reveal the whole ship in a sunny harbour (portholes, rivets, rails, funnel, masts, rigging, lifeboats, crew).
import { THREE, v3, rng, makeNoise, fnTex, canvasTex, skyDome, envFrom, lightBeam, motes, drift, easeInOut, easeOut, smooth, seg, lerp, lerpV, clamp } from './engine.js';
import { HL, HB, HD, WL, hullMesh, hullFittings } from './ship.js';
import { makeStick, PAL } from './stick3d.js';

const RIDE = 2.2; // ship rides high so the red bottom shows above the water
const DECK = HD - WL; // deck height above the waterline (world y)
// deck outline of the hull (matches hullMesh's shaping at the top edge)
const deckPt = x0 => { const kb = clamp((x0 - (HL / 2 - 16)) / 16), ks = clamp(((-HL / 2 + 9) - x0) / 9);
  return { x: x0 + HD * .35 * kb, z: HB / 2 * Math.pow(1 - kb * kb, .55) * (1 - .45 * ks) }; };

export function makeRise(renderer) {
  const scene = new THREE.Scene(); const R = rng(51); const N = makeNoise(53);
  const sunDir = v3(.75, .42, .55).normalize();
  const sky = skyDome({ top: '#3d8fe0', horizon: '#ffe2b8', bottom: '#5aa0c8', sunDir, sunColor: '#fff0d0', sunPower: 26, glow: 1.0 });
  scene.add(sky); scene.environment = envFrom(renderer, sky); scene.environmentIntensity = .9;
  const fogAir = new THREE.Fog('#f3dcc0', 120, 520), fogSea = new THREE.FogExp2('#138bb8', .03); scene.fog = fogAir;

  // ---- ship ----
  const ship = new THREE.Group(); scene.add(ship);
  const hull = hullMesh({ fresh: 0 }); hull.position.y = -WL; ship.add(hull); ship.add(hullFittings(-WL));
  const white = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: .5 }), navy = new THREE.MeshStandardMaterial({ color: '#22324f', roughness: .5 });
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa1ab', metalness: .6, roughness: .35 }), ink = new THREE.MeshStandardMaterial({ color: '#221c22', roughness: .6 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d8a54a', metalness: .9, roughness: .3 });
  // deck: planked wood inside the hull outline
  const outline = []; for (let i = 0; i <= 120; i++) { const p = deckPt(-HL / 2 + i / 120 * HL); outline.push(new THREE.Vector2(p.x, p.z)); }
  for (let i = 120; i >= 0; i--) { const p = deckPt(-HL / 2 + i / 120 * HL); outline.push(new THREE.Vector2(p.x, -p.z)); }
  const plank = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 16; i++) { const k = .85 + R() * .2; c.fillStyle = `rgb(${196 * k},${150 * k},${98 * k})`; c.fillRect(0, i * 32, w, 32); c.fillStyle = 'rgba(60,35,20,.55)'; c.fillRect(0, i * 32, w, 3); for (let j = 0; j < 3; j++) c.fillRect(((i * 97 + j * 170) % 512), i * 32, 3, 32); } });
  plank.wrapS = plank.wrapT = THREE.RepeatWrapping; plank.repeat.set(1 / 12, 1 / 12);
  const deckG = new THREE.ShapeGeometry(new THREE.Shape(outline)); deckG.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckG, new THREE.MeshStandardMaterial({ map: plank, roughness: .7 })); deck.position.y = DECK - .05; deck.receiveShadow = true; ship.add(deck);
  // rails: posts + two rails, both sides
  for (const sd of [-1, 1]) { const top = [], mid = [];
    for (let i = 0; i <= 90; i++) { const x0 = -HL / 2 + 1 + i / 90 * (HL - 2); const p = deckPt(x0); top.push(v3(p.x, DECK + 1.0, sd * (p.z - .1))); mid.push(v3(p.x, DECK + .5, sd * (p.z - .1)));
      if (i % 2 === 0) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 6), white); post.position.set(p.x, DECK + .5, sd * (p.z - .1)); ship.add(post); } }
    ship.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), 200, .07, 6), white), new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mid), 200, .04, 6), white)); }
  // portholes and rivets on the +z side (the side we rise along)
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0e2236', roughness: .05, metalness: .2, clearcoat: 1, envMapIntensity: 2 });
  for (let x = -24; x <= 18; x += 3) { const pz = HB / 2 + .02; const ring = new THREE.Mesh(new THREE.TorusGeometry(.42, .1, 10, 28), brass); ring.position.set(x, DECK - 2.2, pz); ship.add(ring);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(.4, 24), glass); gl.position.set(x, DECK - 2.2, pz - .01); ship.add(gl); }
  const rivG = new THREE.SphereGeometry(.06, 6, 4); const rivets = new THREE.InstancedMesh(rivG, new THREE.MeshStandardMaterial({ color: '#2b3a58', roughness: .4, metalness: .3 }), 600); let ri = 0; const m4 = new THREE.Matrix4();
  for (const y of [DECK - .5, DECK - 3.6, 2.5, -.6]) for (let x = -25; x <= 19 && ri < 600; x += .45) { m4.makeTranslation(x, y, HB / 2 + .02); rivets.setMatrixAt(ri++, m4); }
  for (let x = -24.5; x <= 19 && ri < 600; x += 3.5) for (let y = -.6; y < DECK - .5 && ri < 600; y += .45) { m4.makeTranslation(x, y, HB / 2 + .02); rivets.setMatrixAt(ri++, m4); }
  rivets.count = ri; ship.add(rivets);
  // white boot-top line just above the waterline + name board
  const name = canvasTex(1024, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f4f1ea'; c.font = '800 112px Poppins, sans-serif'; c.textAlign = 'center'; c.fillText('NORTHWIND', w / 2, 120); });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.1), new THREE.MeshBasicMaterial({ map: name, transparent: true })); nm.position.set(26.5, DECK - 2.0, 5.2); nm.rotation.y = .28; ship.add(nm);
  // aft deckhouse with bridge, windows, wings
  const winTex = (cols, light) => canvasTex(1024, 256, (c, w, h) => { c.fillStyle = light; c.fillRect(0, 0, w, h); for (let i = 0; i < cols; i++) { c.fillStyle = '#16324f'; const x = 30 + i * (w - 60) / cols; c.fillRect(x, 90, (w - 60) / cols - 26, 90); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 8, 96, 18, 60); } c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, h - 18, w, 18); });
  const house = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 10), [new THREE.MeshStandardMaterial({ map: winTex(4, '#f4f1ea') }), new THREE.MeshStandardMaterial({ map: winTex(4, '#f4f1ea') }), white, white, new THREE.MeshStandardMaterial({ map: winTex(8, '#f4f1ea') }), new THREE.MeshStandardMaterial({ map: winTex(8, '#f4f1ea') })]);
  house.position.set(-HL / 2 + 18, DECK + 2.1, 0); ship.add(house);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 12.5), [white, new THREE.MeshStandardMaterial({ map: winTex(6, '#f4f1ea') }), navy, white, new THREE.MeshStandardMaterial({ map: winTex(5, '#f4f1ea') }), new THREE.MeshStandardMaterial({ map: winTex(5, '#f4f1ea') })]);
  bridge.position.set(-HL / 2 + 20, DECK + 5.7, 0); ship.add(bridge);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(8.6, .3, 13), navy); roof.position.set(-HL / 2 + 20, DECK + 7.35, 0); ship.add(roof);
  const mastR = new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, 4, 8), steel); mastR.position.set(-HL / 2 + 20, DECK + 9.4, 0); ship.add(mastR);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(2.4, .2, .3), white); radar.position.set(-HL / 2 + 20, DECK + 10.5, 0); ship.add(radar);
  // funnel: ochre with a navy top and a red band
  const fun = new THREE.Group(); fun.position.set(-HL / 2 + 13, DECK + 4.2, 0); ship.add(fun);
  const fb = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 7, 32), new THREE.MeshStandardMaterial({ color: '#e8a33a', roughness: .45 })); fb.position.y = 3.5; fb.scale.x = 1.3; fun.add(fb);
  const ft = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.72, 1.2, 32), navy); ft.position.y = 6.6; ft.scale.x = 1.3; fun.add(ft);
  const fr = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.76, .6, 32), new THREE.MeshStandardMaterial({ color: '#c8281f', roughness: .45 })); fr.position.y = 4.8; fr.scale.x = 1.3; fun.add(fr);
  const smoke = motes({ n: 40, box: [3, 6, 3], center: v3(-HL / 2 + 10, DECK + 14, 0), color: '#ffffff', power: 1.2, size: .5, seed: 6 }); scene.add(smoke);
  // masts with yards and rigging
  const rig = new THREE.MeshStandardMaterial({ color: '#2a2224', roughness: .7 });
  const line = (a, b, r = .03) => { const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), rig); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize()); ship.add(m); };
  for (const mx of [2, 22]) { const h = mx > 10 ? 15 : 17; const mast = new THREE.Mesh(new THREE.CylinderGeometry(.22, .32, h, 12), new THREE.MeshStandardMaterial({ color: '#e8a33a', roughness: .5 })); mast.position.set(mx, DECK + h / 2, 0); ship.add(mast);
    for (const [yy, w] of [[h * .62, 9], [h * .88, 6]]) { const yd = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, w, 8), steel); yd.rotation.x = Math.PI / 2; yd.position.set(mx, DECK + yy, 0); ship.add(yd); line(v3(mx, DECK + yy, w / 2), v3(mx, DECK + h, 0), .02); line(v3(mx, DECK + yy, -w / 2), v3(mx, DECK + h, 0), .02); }
    for (const sd of [-1, 1]) for (let k = -2; k <= 2; k++) { const p = deckPt(mx + k * .9); line(v3(mx, DECK + h * .9, 0), v3(mx + k * .9, DECK + .9, sd * (p.z - .15))); }
    const crow = new THREE.Mesh(new THREE.CylinderGeometry(.7, .55, .6, 16), white); crow.position.set(mx, DECK + h * .62 + .5, 0); ship.add(crow); }
  line(v3(22, DECK + 15, 0), v3(HL / 2 + 4, DECK + .8, 0)); line(v3(2, DECK + 17, 0), v3(22, DECK + 15, 0)); line(v3(2, DECK + 17, 0), v3(-HL / 2 + 20, DECK + 11, 0));
  // cargo hatches, crates, bollards, lifebuoys
  const tarp = new THREE.MeshStandardMaterial({ color: '#3a7d5c', roughness: .8 });
  for (const hx of [8, 15, -5]) { const hb = new THREE.Mesh(new THREE.BoxGeometry(4.5, .8, 6), navy); hb.position.set(hx, DECK + .4, 0); ship.add(hb); const tp = new THREE.Mesh(new THREE.BoxGeometry(4.3, .3, 5.8), tarp); tp.position.set(hx, DECK + .9, 0); tp.scale.y = 1; ship.add(tp); }
  const crateM = new THREE.MeshStandardMaterial({ color: '#b88552', roughness: .8 });
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), crateM); c.position.set(-9 + (i % 3) * 1.3, DECK + .5 + Math.floor(i / 3), 3.6); c.rotation.y = R() * .2; ship.add(c); }
  for (const bx of [-28, -12, 6, 20, 28]) { const p = deckPt(bx); const bo = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, .6, 12), ink); bo.position.set(bx, DECK + .3, p.z - .7); ship.add(bo); }
  const buoyTex = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4f1ea' : '#ff5a1f'; c.fillRect(i * 32, 0, 32, h); } });
  for (const bx of [-6, 12]) { const p = deckPt(bx); const bu = new THREE.Mesh(new THREE.TorusGeometry(.45, .14, 12, 32), new THREE.MeshStandardMaterial({ map: buoyTex, roughness: .5 })); bu.position.set(bx, DECK + .75, p.z + .05); ship.add(bu); }
  // lifeboats on davits beside the deckhouse
  for (const sd of [-1, 1]) for (const lx of [-HL / 2 + 13, -HL / 2 + 23]) { const lb = new THREE.Group(); lb.position.set(lx, DECK + 4.6, sd * 5.6); ship.add(lb);
    const bh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white); bh.scale.set(2.6, .8, .75); lb.add(bh);
    const cov = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: .5 })); cov.scale.set(2.5, .45, .7); lb.add(cov);
    for (const dx of [-1.8, 1.8]) { const pts = [v3(lx + dx, DECK, sd * 4.8), v3(lx + dx, DECK + 4, sd * 5.0), v3(lx + dx, DECK + 5.6, sd * 5.6)]; ship.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .09, 6), steel)); } }
  // anchor + chain at the bow
  const anc = new THREE.Group(); anc.position.set(HL / 2 - 4, DECK - 3, 2.6); anc.rotation.y = .5; ship.add(anc);
  const shank = new THREE.Mesh(new THREE.BoxGeometry(.2, 2, .2), ink); anc.add(shank); const arm = new THREE.Mesh(new THREE.TorusGeometry(.7, .1, 8, 20, Math.PI), ink); arm.rotation.z = Math.PI; arm.position.y = -.6; anc.add(arm);
  // crew: our stick characters on deck, one waving at the camera
  const c1 = makeStick({ cols: PAL.navy, hat: 'none', face: { mouth: 'grin', eyes: 'happy', blush: true } }); c1.scale.setScalar(1.9); c1.position.set(4.5, DECK, 4.6); c1.rotation.y = .3; ship.add(c1);
  const c2 = makeStick({ cols: PAL.red, hatCol: '#f4f1ea', face: { mouth: 'smile', look: [-.5, 0] } }); c2.scale.setScalar(1.9); c2.position.set(-1, DECK, 5.2); c2.rotation.y = .9; ship.add(c2);
  c2.userData.stick.arms({ L: { target: v3(-.15, .42, .25) }, R: { target: v3(.2, .42, .25) } });
  ship.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---- sea: waves you can see from above and below ----
  const foamTex = canvasTex(1024, 1024, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); c.fillStyle = '#1f86c0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${R() < .5 ? '40,170,200' : '20,90,170'},${.25 + R() * .3})`; c.beginPath(); c.ellipse(R() * w, R() * h, 20 + R() * 70, 6 + R() * 16, 0, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineCap = 'round'; for (let i = 0; i < 90; i++) { c.lineWidth = 2 + R() * 4; const x = R() * w, y = R() * h, l = 20 + R() * 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 6, x + l, y); c.stroke(); } }, { repeat: 1 });
  foamTex.wrapS = foamTex.wrapT = THREE.RepeatWrapping; foamTex.repeat.set(14, 14);
  const seaG = new THREE.PlaneGeometry(700, 700, 220, 220); seaG.rotateX(-Math.PI / 2); const sp = seaG.attributes.position; const base = Float32Array.from(sp.array);
  const sea = new THREE.Mesh(seaG, new THREE.MeshPhysicalMaterial({ map: foamTex, roughness: .22, clearcoat: .8, clearcoatRoughness: .2, side: THREE.DoubleSide, transparent: true, opacity: .9, envMapIntensity: .8 })); sea.receiveShadow = true; scene.add(sea);
  // foam collar hugging the hull at the waterline
  const col = []; for (let i = 0; i <= 160; i++) { const a = i / 160; const x0 = -HL / 2 + a * HL; const kb = clamp((x0 - (HL / 2 - 16)) / 16); const zz = HB / 2 * Math.pow(1 - kb * kb, .55) * (1 - .45 * clamp(((-HL / 2 + 9) - x0) / 9)); col.push(v3(x0 + (WL - RIDE) * .35 * kb, .05, zz + .15)); }
  for (let i = 160; i >= 0; i--) { const p = col[i]; col.push(v3(p.x, .05, -p.z)); }
  const foam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(col, true), 400, .22, 6, true), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6, emissive: '#cfe8ff', emissiveIntensity: .25 })); foam.scale.y = .35; scene.add(foam);
  // under the water: sand, rocks, light shafts, plankton
  const sand = fnTex(512, 512, (u, v) => { const k = .75 + .25 * N.fbm(u * 18, v * 18) + .1 * Math.sin(u * 60 + N.fbm(u * 3, v * 3) * 6); return [214 * k, 196 * k, 150 * k, 255]; }, { repeat: 10 });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: sand, roughness: .95 })); bed.rotation.x = -Math.PI / 2; bed.position.y = -24; scene.add(bed);
  const beams = []; for (let i = 0; i < 6; i++) { const b = lightBeam({ length: 26, r0: 1.2, r1: 4, color: '#9fe3ff', intensity: .6, seed: i + 20 }); b.position.set(-14 + i * 7, 0, 14 + R() * 8); b.rotation.z = .3; b.visible = false; scene.add(b); beams.push(b); }
  const plankton = motes({ n: 300, box: [40, 18, 20], center: v3(0, -10, 16), color: '#cfefff', power: 2, size: .03, seed: 12 }); scene.add(plankton);
  // ---- harbour behind: quay, houses with orange roofs, lighthouse, gulls, clouds ----
  const roofM = new THREE.MeshStandardMaterial({ color: '#e0632e', roughness: .7 }), wallCols = ['#f2e6cf', '#f6d9b0', '#dfe8ef', '#f4c9a6', '#e9eef2'];
  const quay = new THREE.Mesh(new THREE.BoxGeometry(400, 3, 30), new THREE.MeshStandardMaterial({ color: '#b9ad98', roughness: .9 })); quay.position.set(0, 1.5, -70); scene.add(quay);
  for (let i = 0; i < 22; i++) { const w = 8 + R() * 6, h = 8 + R() * 8, d = 8; const hx = -120 + i * 11 + R() * 2; const wt = canvasTex(256, 256, (c, W2, H2) => { c.fillStyle = wallCols[i % 5]; c.fillRect(0, 0, W2, H2); for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { c.fillStyle = '#2b4f7a'; c.fillRect(30 + k * 75, 40 + r * 70, 40, 44); c.fillStyle = '#f4f1ea'; c.fillRect(28 + k * 75, 84 + r * 70, 44, 6); } });
    const hs = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: wt, roughness: .8 })); hs.position.set(hx, 3 + h / 2, -72 - R() * 6); scene.add(hs);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(.01, w * .62, 4, 4, 1), roofM); rf.rotation.y = Math.PI / 4; rf.scale.z = d / w; rf.position.set(hx, 3 + h + 2, hs.position.z); scene.add(rf); }
  const lh = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.6, 26, 24), new THREE.MeshStandardMaterial({ map: canvasTex(64, 256, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#f4f1ea' : '#d9342b'; c.fillRect(0, i * h / 6, w, h / 6); } }) })); lh.position.set(95, 16, -60); scene.add(lh);
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffe9d6', emissiveIntensity: .55 });
  for (let i = 0; i < 12; i++) { const cg = new THREE.Group(); for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(6 + R() * 6, 16, 12), cm); s.position.set(k * 7 + R() * 4, R() * 4, R() * 4); cg.add(s); } cg.position.set(-180 + R() * 360, 70 + R() * 40, -220 - R() * 80); scene.add(cg); }
  const gullM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6, side: THREE.DoubleSide }); const gulls = [];
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .35), gullM); w.geometry.translate(s * .7, 0, 0); w.userData.s = s; g.add(w); } g.position.set(-30 + R() * 60, 22 + R() * 10, -10 + R() * 25); g.userData.ph = R() * 6; scene.add(g); gulls.push(g); }

  // ---- light: warm low sun with long shadows, sky fill ----
  const sun = new THREE.DirectionalLight('#ffe8c8', 4.0); sun.position.copy(sunDir.clone().multiplyScalar(80)); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 40, bottom: -30, near: 1, far: 220 }); sun.shadow.bias = -.0003; sun.shadow.intensity = .8; sun.target.position.set(0, 6, 0); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#cfe4ff', '#7a6a58', 1.0); scene.add(hemi);
  const under = new THREE.DirectionalLight('#9fe3ff', 0); under.position.set(5, 30, 20); scene.add(under);

  const cam = new THREE.PerspectiveCamera(44, 1080 / 1920, .1, 2500);
  const gradeAir = { contrast: 1.06, sat: 1.12, vig: .4, shadow: [.94, .98, 1.06], high: [1.05, 1.0, .94], lift: [.025, .022, .03], gain: [1.03, 1, .97] };
  const gradeSea = { contrast: 1.04, sat: 1.05, vig: .55, shadow: [.85, 1.0, 1.1], high: [.98, 1.02, 1.05], lift: [.01, .03, .045], gain: [.95, 1.02, 1.05] };
  // camera path: under the red bottom -> through the surface -> up the side -> over the rail to the full-ship reveal
  const P = [v3(14, -9, 16), v3(10, -3.5, 15.5), v3(8, -.6, 15.8), v3(7, 1.2, 17), v3(12, 6.5, 24), v3(36, 14, 40), v3(78, 22, 44)];
  const L = [v3(6, -2, 4), v3(5, 0, 5), v3(4, 1.5, 6), v3(3, 3.5, 6), v3(6, 7, 3), v3(16, 8, 0), v3(24, 6, 0)];
  const pc = new THREE.CatmullRomCurve3(P), lc = new THREE.CatmullRomCurve3(L);
  return { scene, cam, update(t, T) {
    // waves
    for (let i = 0; i < sp.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; sp.setY(i, .22 * Math.sin(x * .25 + T * 1.6) + .16 * Math.sin(z * .31 - T * 1.3 + x * .07) + .06 * Math.sin((x + z) * .9 + T * 3)); }
    sp.needsUpdate = true; seaG.computeVertexNormals(); foamTex.offset.set(T * .004, T * .002);
    ship.rotation.z = Math.sin(T * .7) * .006; ship.rotation.x = Math.sin(T * .55) * .008; ship.position.y = RIDE + Math.sin(T * .8) * .06;
    gulls.forEach(g => { g.position.x += .05; g.children.forEach(w => { w.rotation.y = 0; w.rotation.z = w.userData.s * Math.sin(T * 7 + g.userData.ph) * .5; }); });
    c1.userData.stick.arms({ R: { target: v3(.28, .9 + Math.sin(T * 9) * .04, .05 + Math.sin(T * 9) * .08), pole: v3(1, -.4, -.4) } });
    smoke.update(T); plankton.update(T); beams.forEach(b => b.material.uniforms.time.value = T);
    // camera: slow start under water, quicker through the surface, eases into the reveal
    const u = easeInOut(seg(t, -.15, 3.75)); const k = clamp(u);
    cam.position.copy(pc.getPointAt(k)).add(drift(T, .04, 7)); cam.lookAt(lc.getPointAt(k));
    const under_ = cam.position.y < .05; const w = smooth(seg(cam.position.y, -.6, .4)); // 0 under, 1 above
    scene.fog = under_ ? fogSea : fogAir; scene.background = under_ ? new THREE.Color('#0f86b2') : null; sky.visible = !under_;
    beams.forEach(b => b.visible = under_); plankton.visible = under_; under.intensity = under_ ? 2 : 0; hemi.intensity = under_ ? 1.8 : 1.0;
    const g = {}; for (const key in gradeAir) g[key] = Array.isArray(gradeAir[key]) ? gradeAir[key].map((a, i) => lerp(gradeSea[key][i], a, w)) : lerp(gradeSea[key], gradeAir[key], w);
    const tgt = lc.getPointAt(k);
    return { focus: cam.position.distanceTo(tgt), K: lerp(14, 22, w), exposure: lerp(1.05, 1.0, w), ink: 1, bloom: { strength: lerp(.5, .3, w), radius: .6, threshold: lerp(1.3, 2, w) }, grade: g };
  } };
}
