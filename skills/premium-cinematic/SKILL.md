---
name: premium-cinematic
description: Makes a bright, detailed, cinematic 3D explainer Short (9:16) in raysa's own house style, in code with three.js. Real depth of field, word-timed camera moves, whip pans, in-world labels, saturated sunlit grade, 2-word caps captions. Use when raysa names a topic for a new reel, runs /premium-cinematic, or asks for "our style" / "the ship-bottoms pattern".
---

# /premium-cinematic

Our own signature look, built for raysa's English Shorts and Reels. The worked example in `engine/` is the 16 s test "Why are ship bottoms red?" (5 shots: dry dock, paint tin push-in, whip to underwater, barnacles building up, fuel gauge).

Never copy another channel's script, characters, art or exact scenes. We borrow only *camera grammar* (how shots move and cut) and write everything else ourselves.

## The rules (every shot, every time)

These came from raysa's own feedback on the samples. They are the point of this skill.

### 1. Bright and saturated, never murky
- Colours are **saturated and sunny**: clear blue sky, strong reds, turquoise water, warm sunlight. The global grade in `main.js` multiplies exposure by 1.12, saturation by 1.3 and softens the vignette by 30%. Keep it.
- **Shadows are readable, never crushed black.** Always add a fill or bounce light plus a hemisphere light. Grade lift around .02 to .03.
- Underwater means clear turquoise (`#0e7fae` background, fog about .016), not dark teal.

### 2. Every frame is detailed, nothing flat
Flat = uniform colours + no cast shadows + plain floors. Fix all three in every scene:
- **Surfaces get a painted canvas texture**: wear, fading, seams/panels, streaks, rust, stains, plus a bump map. A big surface also gets a gradient into shadow near the ground (ambient-occlusion feel).
- **Floors are never plain**: slabs with joints, stains, splatter, sand ripples, etc.
- **Cast shadows on everything**: a low, raking key light (sun) with `castShadow`, shadow intensity about .6 to .85, and tall props (scaffolds, cranes, poles) whose shadows fall across the hero surface.
- **Props in the foreground and midground** (hoses, crates, tins, rocks, weed) for depth layers.
- **Characters are always our stick character** (`web/stick3d.js`, the 3D port of `/stick-figure`): big white head with an ink outline and a drawn face, bean torso in a bold palette colour (`PAL`), thin ink limbs, ink hands and feet. `makeStick({cols, hat, face})` is 1 unit tall (scale it about 1.9 next to props). `api.arms({L: {target, pole}, R: {...}})` uses IK so hands grab tools, `api.face({eyes, mouth, look, browAng, blush})` changes the expression, `api.legs(stride)` walks. Turn the character about 0.4 to 0.7 rad toward camera so the face reads, and keep the face above the caption.
- **Small objects get real shape**: ridged geometry, stripes, gloss/clearcoat (for example, barnacles are ridged six-plate cones with a dark slit and white beak plates, and mussels are glossy with growth rings).

- **Ink outlines** on everything (`look.ink = 1`, the default in `main.js`): a depth-edge pass in `engine.js` draws dark lines around silhouettes, like a hand-inked cartoon, while lighting, shadows and DOF stay cinematic.

### 3. Clarity: every shot reads like the hook
- One bright hero subject per shot, simple background, story readable **without** the caption.
- **In-world labels explain the story** (ANTIFOULING COPPER tin, FUEL USE +40% readout, draft marks). Keep them inside the safe area and **never under the caption** (caption sits at y=1300 of 1920; frame labels above it).

### 4. Camera: never static
- New framing every **1.5 to 3 s**, cut on the spoken word.
- Moves: slow push-in (`easeInOut` lerp of position + lookAt), low hero angle near the subject with the big object looming overhead, crane/reveal, tracking, a fast push-in that lands on a label on the key word, and a **whip pan** (`tr: 'whip'` in `plan.js`: motion blur + yaw) between worlds.
- Add `drift(T, amp, seed)` handheld float to every camera.
- Depth of field on every shot: `focus` = distance to the hero, `K` = 18 to 70 (bigger for macro). Rack focus = animate `focus`.
- **Signature move: one continuous camera through two worlds.** Example `harbor.js` (opening shot): start under the water on the red bottom, rise through the waterline (fog, background, light shafts and grade switch the moment the lens crosses y=0, plus a splash SFX), climb the hull past portholes and rivets, and finish on a high 3/4 bow reveal of the whole ship. Build the path as `CatmullRomCurve3` for position and lookAt, eased with `easeInOut`.
- **Show the full world in the reveal**: a hero object built with real parts (ship: hull, portholes, rivets, rails, deckhouse, bridge, funnel with smoke, masts, yards, rigging, lifeboats on davits, hatches, crates, lifebuoys, anchor, stick crew waving), a background world (quay, houses with orange roofs, lighthouse, clouds, gulls) and low warm sun casting long shadows of masts and rigging.
- End frame should loop back toward the opening shot.

### 5. Captions and sound
- 2 words at a time, ALL CAPS Poppins Bold, heavy black stroke, **key words in yellow** (`KEY` set in `main.js`). No on-screen handle, ever.
- Voice: Kokoro `am_michael`, speed 1.12 (`tts.py`). Word timings are estimated by character weight per line (`words.js`).
- Mix (`audio/mix.py`): music bed ducked under the voice, whoosh on whips, hit on the push-in word, scene sound (underwater rumble + bubbles, pops, ticks), loudnorm -14 LUFS, TP -1.5.
- **Before delivering, check the mp4 has an audio stream** (`ffprobe`).

## Engine
| File | What |
|---|---|
| `web/engine.js` | Pipeline: HDR MSAA render with depth, half-res bokeh DOF, bloom, ACES grade (split tone, lift/gamma/gain, vignette, slight CA, dither, `whip` motion blur). Helpers: `skyDome`, `envFrom`, `fnTex`, `canvasTex`, `lightBeam`, `motes`, `drift`, easings. No film grain. |
| `web/<topic>.js` | The shots (example: `ship.js`). Each shot returns `{scene, cam, update(tLocal, T)}`; `update` returns the look `{focus, K, exposure, bloom, grade}`. |
| `web/plan.js` | `PLAN` (`{id, start, end, tr: 'cut' | 'whip'}`) and `DUR`. Cut points come from the word timings. |
| `web/main.js` | Shot switching, whip/cut transitions, global grade boost, captions. |
| `render.mjs` | Headless Chromium frame-by-frame to H.264. `node render.mjs out.mp4 FROM TO` or `--still s_%d.jpg F1 F2`. |
| `tts.py`, `script.json`, `audio/mix.py` | Voice, script lines, sound mix. |

## Workflow
1. Script: 4 to 6 short lines, hook question first, "not X, it's Y" twist, a hard number payoff.
2. Voice with `tts.py`, then word timings, then `plan.js` cut points on the key words.
3. Build each shot following the rules above. Render stills at the middle of each shot (`--still`) and check them against rules 1 to 3 before the full render.
4. `npm i` in `engine/`, serve the folder (`python3 -m http.server 8766`), render in 2 parallel halves, concat, add `mix.wav`, check audio, deliver.
5. Full package: mp4, script, thumbnail, titles, description, tags, pinned comment, each in its own subfolder of `~/Documents/instagram-video/<reel>/`.

Rendering: about 1 to 2 s a frame on SwiftShader (no GPU), much faster on a Mac GPU.
