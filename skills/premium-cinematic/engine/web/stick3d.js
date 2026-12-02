// Our stick character in 3D: big white head with an ink outline and a drawn face, bean torso in a bold colour,
// thin ink limbs, ink hands and feet. Same proportions and palette as the 2D stick-figure skill (height 1 = feet to head top).
import { THREE, v3 } from './engine.js';

export const INK = '#221c22', HEAD = '#f6f2ea';
export const PAL = { red: ['#e0392f', '#f6f1e8'], blue: ['#2f63c9', '#f6f1e8'], yellow: ['#f2b52a', '#f2b52a'], green: ['#3fa35b', '#3fa35b'], navy: ['#2a3f8f', '#f6f1e8'], orange: ['#ff7a1a', '#ff7a1a'] };
const inkM = new THREE.MeshStandardMaterial({ color: INK, roughness: .6 });
const outlineM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const outline = (mesh, w = .012) => { const o = new THREE.Mesh(mesh.geometry, outlineM); o.scale.setScalar(1 + w / .1); mesh.add(o); return o; };

// face drawn on a canvas, wrapped on the front of the head
function faceCanvas() { const c = document.createElement('canvas'); c.width = 512; c.height = 256; return c; }
function drawFace(c, f = {}) {
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 512, 256); x.translate(256, 128); x.scale(1.7, 1.7); x.translate(-256, -112); x.strokeStyle = INK; x.fillStyle = INK; x.lineCap = 'round';
  // the front of the head spans u .25..75 on this canvas: centre (256,128)
  const ex = 34, ey = 112, er = f.eyeR || 22, look = f.look || [0, 0], blink = f.blink || 0;
  for (const s of [-1, 1]) { const cx = 256 + s * ex;
    if (f.eyes === 'happy') { x.lineWidth = 7; x.beginPath(); x.arc(cx, ey + 8, 16, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); continue; }
    const r = f.eyes === 'wide' ? er * 1.3 : er; x.beginPath(); x.ellipse(cx, ey, r * .8, r * (1 - blink * .92), 0, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 6; x.stroke();
    const pr = f.eyes === 'wide' ? r * .3 : r * .45; x.save(); x.clip(); x.fillStyle = INK; x.beginPath(); x.arc(cx + look[0] * r * .4, ey + look[1] * r * .4, pr, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + look[0] * r * .4 - pr * .35, ey + look[1] * r * .4 - pr * .35, pr * .3, 0, 7); x.fill(); x.restore(); }
  // brows
  x.lineWidth = 6; const by = ey - 36 - (f.browUp || 0) * 12;
  for (const s of [-1, 1]) { x.save(); x.translate(256 + s * ex, by); x.rotate(s * (f.browAng || 0)); x.beginPath(); x.moveTo(-15, 3); x.quadraticCurveTo(0, -5, 15, 3); x.stroke(); x.restore(); }
  // mouth
  const mx = 256, my = ey + 44, m = f.mouth || 'smile'; x.lineWidth = 7;
  if (m === 'smile') { x.beginPath(); x.arc(mx, my - 20, 22, .5, Math.PI - .5); x.stroke(); }
  else if (m === 'flat') { x.beginPath(); x.moveTo(mx - 14, my); x.lineTo(mx + 14, my); x.stroke(); }
  else if (m === 'frown') { x.beginPath(); x.arc(mx, my + 20, 20, Math.PI + .6, -.6); x.stroke(); }
  else if (m === 'o') { x.beginPath(); x.ellipse(mx, my, 10, 13, 0, 0, 7); x.fillStyle = '#5a1e24'; x.fill(); x.lineWidth = 5; x.stroke(); }
  else if (m === 'grin') { x.beginPath(); x.moveTo(mx - 28, my - 8); x.quadraticCurveTo(mx, my - 2, mx + 28, my - 8); x.quadraticCurveTo(mx + 22, my + 30, mx, my + 26); x.quadraticCurveTo(mx - 22, my + 30, mx - 28, my - 8); x.closePath(); x.fillStyle = '#7a2630'; x.fill(); x.lineWidth = 5; x.stroke(); }
  if (f.blush) { x.fillStyle = 'rgba(240,120,120,.35)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 52, my - 8, 16, 9, 0, 0, 7); x.fill(); } }
}

// 2-bone IK in the arm's plane: returns elbow position
function ik(sh, target, l1, l2, pole) {
  const d = target.clone().sub(sh); const L = Math.min(d.length(), l1 + l2 - 1e-4); d.setLength(L);
  const a = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); const h = Math.sqrt(Math.max(0, l1 * l1 - (a * l1) ** 2));
  const dir = d.clone().normalize(); const side = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  return sh.clone().add(dir.multiplyScalar(a * l1)).add(side.multiplyScalar(h));
}
function limb(r = .016) { const g = new THREE.CylinderGeometry(r, r, 1, 10); g.translate(0, .5, 0); return g; }
function setBone(m, a, b) { m.position.copy(a); const d = b.clone().sub(a); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize()); }

/** makeStick({cols, hat:'hardhat'|'none', hatCol, vest, face}) -> Group (height 1; scale it). API: setArms({L:{target,pole}, R:{...}}), setFace(f), setLegs(stride 0..1) */
export function makeStick({ cols = PAL.orange, hat = 'hardhat', hatCol = '#f2b52a', vest = true, face = {} } = {}) {
  const g = new THREE.Group();
  // torso bean
  const tg = new THREE.CapsuleGeometry(.11, .14, 8, 20); tg.scale(1, 1, .8);
  const tc = document.createElement('canvas'); tc.width = 64; tc.height = 256; const tx = tc.getContext('2d'); tx.fillStyle = cols[0]; tx.fillRect(0, 0, 64, 256);
  if (cols[1] !== cols[0]) { tx.fillStyle = cols[1]; for (let i = 0; i < 6; i++) tx.fillRect(0, 50 + i * 26, 64, 13); }
  if (vest) { tx.fillStyle = '#e8eef2'; tx.fillRect(0, 150, 64, 12); tx.fillRect(0, 190, 64, 12); }
  const ttex = new THREE.CanvasTexture(tc); ttex.colorSpace = THREE.SRGBColorSpace;
  const torso = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: ttex, roughness: .55 })); torso.position.y = .445; g.add(torso); outline(torso, .01);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(.112, .112, .03, 24), new THREE.MeshStandardMaterial({ color: '#4a2c1c', roughness: .7 })); belt.scale.z = .8; belt.position.y = .34; g.add(belt);
  // head
  const head = new THREE.Group(); head.position.y = .765; g.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(.19, 40, 28), new THREE.MeshStandardMaterial({ color: HEAD, roughness: .55 })); head.add(hm); outline(hm, .01);
  const fc = faceCanvas(); drawFace(fc, face); const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace;
  const fm = new THREE.Mesh(new THREE.SphereGeometry(.1915, 48, 24, 0, Math.PI, Math.PI * .25, Math.PI * .5), new THREE.MeshStandardMaterial({ map: ftex, transparent: true, roughness: .5, depthWrite: false }));
  head.add(fm);
  if (hat === 'hardhat') { const hh = new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 16, 0, Math.PI * 2, 0, Math.PI * .45), new THREE.MeshStandardMaterial({ color: hatCol, roughness: .35 })); hh.position.y = .03; head.add(hh); outline(hh, .008);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.235, .235, .018, 36), hh.material); brim.position.set(0, .04, .02); head.add(brim);
    const ridge = new THREE.Mesh(new THREE.TorusGeometry(.2, .012, 8, 36, Math.PI), hh.material); ridge.rotation.y = Math.PI / 2; ridge.position.y = .03; head.add(ridge); }
  // limbs
  const legs = {}, arms = {};
  for (const s of [-1, 1]) { const k = s < 0 ? 'L' : 'R';
    legs[k] = { up: new THREE.Mesh(limb(.016), inkM), lo: new THREE.Mesh(limb(.016), inkM), foot: new THREE.Mesh(new THREE.SphereGeometry(.03, 14, 10), inkM) }; legs[k].foot.scale.set(.9, .55, 1.5);
    arms[k] = { up: new THREE.Mesh(limb(.015), inkM), lo: new THREE.Mesh(limb(.015), inkM), hand: new THREE.Mesh(new THREE.SphereGeometry(.028, 14, 10), inkM) };
    Object.values(legs[k]).concat(Object.values(arms[k])).forEach(m => g.add(m)); }
  const api = {
    head, face: (f) => { drawFace(fc, f); ftex.needsUpdate = true; },
    arms(spec = {}) { for (const s of [-1, 1]) { const k = s < 0 ? 'L' : 'R'; const sh = v3(s * .1, .535, 0); const sp = spec[k] || {};
      const tgt = sp.target ? sp.target.clone() : v3(s * .2, .27, .02); const pole = sp.pole || v3(s * .5, -.6, -.3);
      const el = ik(sh, tgt, .14, .13, pole.clone().normalize()); const hand = sh.clone().add(el.clone().sub(sh)).add(tgt.clone().sub(el).setLength(.13));
      setBone(arms[k].up, sh, el); setBone(arms[k].lo, el, hand); arms[k].hand.position.copy(hand); } },
    legs(stride = 0) { for (const s of [-1, 1]) { const k = s < 0 ? 'L' : 'R'; const hip = v3(s * .055, .3, 0); const sw = Math.sin(stride * Math.PI * 2) * s * .07;
      const foot = v3(s * .07, .02, sw); const kn = ik(hip, foot, .155, .155, v3(0, 0, 1)); setBone(legs[k].up, hip, kn); setBone(legs[k].lo, kn, foot); legs[k].foot.position.copy(foot).add(v3(0, 0, .02)); } },
  };
  api.arms(); api.legs(0);
  // soft contact shadow blob
  const sh = new THREE.Mesh(new THREE.CircleGeometry(.2, 32), new THREE.MeshBasicMaterial({ color: '#28141e', transparent: true, opacity: .22, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .004; sh.scale.y = .45; g.add(sh);
  g.traverse(o => { if (o.isMesh && o.material !== outlineM && o !== sh) o.castShadow = true; });
  g.userData.stick = api; return g;
}
