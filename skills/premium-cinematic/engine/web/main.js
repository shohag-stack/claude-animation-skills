import { W, H, FPS, createPipeline, clamp, smooth, seg, easeOut, easeIn } from './engine.js';
import { makeDock, makeUnder, makeFouling, makeBridge } from './ship.js';
import { makeRise } from './harbor.js';

const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const out = document.getElementById('c'); out.width = W; out.height = H; const ctx = out.getContext('2d');
const P = createPipeline(glc);
let dock = null; const D = r => (dock ||= makeDock(r));
const makers = { S1: makeRise, S2: r => D(r).S2, S3: makeUnder, S4: makeFouling, S5: makeBridge };
const shots = window.PLAN.map(s => ({ ...s, ...makers[s.id](P.renderer) }));
const DUR = window.DUR, WORDS = window.WORDS;

// captions: two words at a time, bold caps, key words in yellow, heavy black outline
const KEY = new Set(['giant', 'red', 'bottom', 'style', 'armor', 'waterline', 'ocean', 'move', 'barnacles', 'mussels', 'slime', 'glue', 'hull', 'dirty', '40%', 'fuel']);
const CHUNKS = (() => { const ch = []; let cur = null;
  WORDS.forEach((w, i) => { const prev = WORDS[i - 1];
    const brk = !cur || cur.words.length >= 2 || /[.,?!]$/.test(prev ? prev.w : '') || (prev && prev.line !== w.line);
    if (brk) { cur = { words: [w], s: w.s, e: w.e }; ch.push(cur); } else { cur.words.push(w); cur.e = w.e; } });
  ch.forEach((c, i) => { const n = ch[i + 1]; c.e = n && n.s - c.e < .5 ? n.s : c.e + .3; }); return ch; })();
const clean = s => s.replace(/[^\p{L}\p{N}%']/gu, '').toUpperCase();
function drawCaption(t) {
  const c = CHUNKS.find(c => t >= c.s && t < c.e); if (!c) return;
  const k = easeOut(clamp((t - c.s) / .12)); const sc = .86 + .14 * k;
  ctx.save(); ctx.translate(W / 2, 1300); ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 1.5);
  ctx.font = '700 84px Poppins'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const words = c.words.map(w => clean(w.w)); const sp = 22; const ws = words.map(w => ctx.measureText(w).width); let x = -(ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1)) / 2;
  words.forEach((w, i) => { const key = KEY.has(w.toLowerCase());
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8; ctx.lineWidth = 16; ctx.strokeStyle = '#0d0d0d'; ctx.strokeText(w, x, 0);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = key ? '#ffd21f' : '#ffffff'; ctx.fillText(w, x, 0); x += ws[i] + sp; });
  ctx.restore();
}

const WT = .2; // whip half-length
function lookFor(i, t) {
  const s = shots[i]; const look = s.update(t - s.start, t); let yaw = 0;
  if (s.tr === 'whip' && t > s.end - WT) { const p = easeIn(seg(t, s.end - WT, s.end)); look.whip = -p * .22; yaw = p * .5; }
  const prev = shots[i - 1]; if (prev && prev.tr === 'whip' && t < s.start + WT) { const p = 1 - easeOut(seg(t, s.start, s.start + WT)); look.whip = -p * .22; yaw = -p * .5; }
  if (s.tr === 'cut' && t > s.end - .12) look.K *= 1 + 3 * seg(t, s.end - .12, s.end);
  if (yaw) s.cam.rotateY(yaw);
  // v3: brighter, more saturated everywhere (raysa)
  look.ink = look.ink ?? 1; look.exposure = (look.exposure ?? 1) * 1.12; if (look.grade) { look.grade = { ...look.grade, sat: (look.grade.sat ?? 1) * 1.3, vig: (look.grade.vig ?? .55) * .7 }; }
  look.fade = Math.max(look.fade || 0, smooth(seg(t, DUR - .5, DUR)), 1 - smooth(seg(t, 0, .15)));
  return look;
}
function renderFrame(f) {
  const t = f / FPS; let i = shots.findIndex(s => t >= s.start && t < s.end); if (i < 0) i = shots.length - 1;
  const look = lookFor(i, t); P.render(shots[i].scene, shots[i].cam, look);
  ctx.drawImage(glc, 0, 0); drawCaption(t);
}
window.SHOTS = shots; window.renderFrame = renderFrame; window.TOTAL_FRAMES = Math.round(DUR * FPS);
window.grab = (q = .95) => out.toDataURL('image/jpeg', q);
await document.fonts.load('700 84px Poppins'); window.READY = true;
