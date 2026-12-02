// usage: node render.mjs out.mp4 [from] [to] [port]   — or: node render.mjs --still frame.jpg F
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright'); import { spawn } from 'child_process'; import fs from 'fs';
const args = process.argv.slice(2); const port = process.env.PORT || 8765;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('[page]', m.text().slice(0, 300)); });
page.on('pageerror', e => console.error('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/web/index.html`); await page.waitForFunction('window.READY === true', null, { timeout: 600000 });
await page.evaluate(() => document.fonts.ready);
const grab = async f => { const d = await page.evaluate(f => { window.renderFrame(f); return window.grab(); }, f); return Buffer.from(d.split(',')[1], 'base64'); };
if (args[0] === '--still') { for (const f of args.slice(2)) { const t0 = Date.now(); const b = await grab(+f); fs.writeFileSync(args[1].replace('%d', f), b); console.log('frame', f, Date.now() - t0, 'ms'); } await browser.close(); process.exit(0); }
const total = await page.evaluate('window.TOTAL_FRAMES'); const from = +(args[1] ?? 0), to = Math.min(+(args[2] ?? total), total);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', args[0]], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now();
for (let f = from; f < to; f++) { const b = await grab(f); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 15 === 0) console.log(args[0], f, ((Date.now() - t0) / (f - from + 1) / 1000).toFixed(2) + 's/f'); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await browser.close();
