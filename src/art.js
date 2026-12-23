// Loads the pictures and draws single sprites. Everything is anchored at the feet.
import { ANIM, TILE } from './frames.js';
export { ANIM, TILE };

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export let tiles, torch, flame, white, wizardSheet, whiteWizard, coldTorch, coldFlame;
const copy = (img, paint) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); paint(g, c); return c; };
/** The same picture in one colour only, or with its fire turned to that colour */
const filled = (img, colour) => copy(img, (g, c) => { g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); });
const hued = (img, colour) => copy(img, (g, c) => { g.globalCompositeOperation = 'hue'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0); });
export async function loadArt() {
  [tiles, torch, flame, wizardSheet] = await Promise.all(['tiles', 'torch', 'flame', 'wizard'].map(n => load(`assets/${n}.png`)));
  // A white copy of the sheet, for the flash of a hit
  white = filled(tiles, '#fff'); whiteWizard = filled(wizardSheet, '#fff'); coldTorch = hued(torch, '#9a4dff'); coldFlame = hued(flame, '#9a4dff');
}
export const frame = (name, time, fps = 8) => { const f = ANIM[name]; return f[Math.floor(time * fps) % f.length]; };
export const put = (g, s, x, y, from = tiles) => g.drawImage(from, s[0], s[1], s[2], s[3], x, y, s[2], s[3]);

/** o: face, squash, tilt, alpha, white, lift */
export function stand(g, s, x, y, o = {}) {
  const q = o.squash || 0, w = s[2] * (1 + q), h = s[3] * (1 - q);
  g.save(); g.translate(x, y - (o.lift || 0)); if (o.face < 0) g.scale(-1, 1); if (o.tilt) g.rotate(o.tilt); if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  g.drawImage(o.white ? white : tiles, s[0], s[1], s[2], s[3], -w / 2, -h, w, h); g.restore();
}
/** Something held in a hand. The sprite points up; angle is where it should point. */
export function hold(g, s, x, y, angle, grip = 4) { g.save(); g.translate(x, y); g.rotate(angle + Math.PI / 2); put(g, s, -s[2] / 2, -s[3] + grip); g.restore(); }

// Two sprites the tileset does not have, drawn pixel by pixel
const RUNE = ['...ooooo...', '..ohhhhmo..', '.ohmmmmmdo.', '.ohmmgmmdo.', 'ohmmgggmmdo', 'ohmgmgmgmdo', 'ohmmmgmmmdo', 'ohmmmgmmmdo', '.omggggmdo.', '.ommmmmddo.', '..omddddo..', '...ooooo...'];
const LANTERN = ['..o..', '.o.o.', 'ooooo', 'oglgo', 'ollgo', 'oglgo', 'ooooo'];
function pixels(g, rows, colours, x, y) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { g.fillStyle = colours[r[i]]; g.fillRect(x + i, y + j, 1.03, 1.03); } }); }
export const drawRune = (g, x, y, glow = 1) => pixels(g, RUNE, { o: '#1c1512', h: '#b7a58c', m: '#85745f', d: '#5c4d40', g: glow > .5 ? '#d9ff8a' : '#8fcf4a' }, x - 5.5, y - 6);
/** Only the flame of a torch, for everything that burns. size 1 is as big as on the torch. */
export const drawFlame = (g, x, y, i, size = 1, from = flame) => g.drawImage(from, (Math.floor(i) % 8 + 8) % 8 * 8, 0, 8, 12, x - 4 * size, y - 11 * size, 8 * size, 12 * size);
const MIRROR = ['...oooooo...', '..oggggggo..', '.oggbbbbggo.', 'oggbwwbbbggo', 'ogbwwbbbbbgo', 'ogbwbbbbbbgo', 'ogbbbbbbwbgo', 'oggbbbbwwggo', '.oggbbbbggo.', '..oggggggo..', '...oommoo...', '....ommo....', '....ommo....', '....oooo....'];
const HAND = ['...oo.oo....', '..ossossoo..', '..ossossoso.', '..ossossoso.', 'oo.ossssssso', 'osoossssssso', 'ossosssssso.', '.osssssssso.', '..osssssso..', '...ommmmo...', '...ogmmgo...', '...oooooo...'];
const pic = { o: '#1c1512', b: '#6fb7d6', w: '#eafcff', d: '#3d7594', s: '#f0b98d', m: '#8a4b2a', g: '#ffc95e' };
/** A 24x24 picture of a power or a fusion */
export function drawIcon(g, id, t = 0) {
  g.imageSmoothingEnabled = false; const glow = (c, r = 11) => { const q = g.createRadialGradient(12, 12, 0, 12, 12, r); q.addColorStop(0, c); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, 24, 24); };
  const arcs = (c, x = 12, y = 13) => { g.strokeStyle = c; g.lineWidth = 1.5; for (const r of [8, 11]) for (const a of [0, Math.PI]) { g.beginPath(); g.arc(x, y, r, a - .55, a + .55); g.stroke(); } };
  const big = (fn, k, x = 12, y = 12) => { g.save(); g.translate(x, y); g.scale(k, k); fn(); g.restore(); };
  const elf = (x, o) => { const s = ANIM.elf_m_run[1]; g.save(); g.globalAlpha = o.alpha ?? 1; g.drawImage(o.white ? white : tiles, s[0], s[1] + 8, 16, 20, x, 2, 16, 20); g.restore(); };
  const heart = (x, y) => put(g, TILE.ui_heart_full, x, y), chest = (n, k, y = 5) => put(g, ANIM[n][k], 4, y);
  switch (id) {
    case 'trail': glow('#ff9d3b55'); drawFlame(g, 5, 21, 1, .8); drawFlame(g, 11, 21, 4, 1.1); drawFlame(g, 18, 22, 3, 1.5); break;
    case 'twin': g.save(); g.translate(1, 3); g.scale(.85, .85); elf(-1, { white: true, alpha: .25 }); elf(4, { white: true, alpha: .5 }); elf(10, {}); g.restore(); break;
    case 'mirror': glow('#6fb7d666'); big(() => pixels(g, MIRROR, pic, -6, -7), 1.5); break;
    case 'shock': put(g, TILE.crate, 4, 0); arcs('#ffd76a'); break;
    case 'lamp': g.fillStyle = '#6b4426'; g.beginPath(); g.arc(12, 12, 11, 0, 7); g.fill(); glow('#ffb14acc', 11); big(() => drawLantern(g, 0, -3.5, 1, 0), 2.4); break;
    case 'hands': big(() => pixels(g, HAND, pic, -6, -6), 1.6); break;
    case 'echo': glow('#8fcf4a66'); big(() => drawRune(g, 0, 0, 1), 1.4, 10, 13); g.fillStyle = '#d9ff8a'; for (const [x, y] of [[19, 5], [21, 3], [17, 3], [21, 7]]) g.fillRect(x, y, 2, 2); break;
    case 'heart': big(() => heart(-6.5, -6), 1.5); break;
    case 'storm': glow('#ff7a2e77', 12); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 - 1.2; drawFlame(g, 12 + Math.cos(a) * 8, 16 + Math.sin(a) * 6.5, i, .75); } big(() => elfHead(g), .75, 12, 14); break;
    case 'blast': glow('#ff7a2e88', 12); chest('chest_full_open', 2, 7); drawFlame(g, 7, 13, 1, .9); drawFlame(g, 17, 13, 5, .9); drawFlame(g, 12, 12, 3, 1.1); break;
    case 'edge': glow('#6fb7d666'); big(() => pixels(g, MIRROR, pic, -6, -7), 1.2, 9, 13); g.save(); g.translate(16, 8); g.rotate(.8); put(g, TILE.weapon_arrow, -3.5, -10); g.restore(); break;
    case 'flash': g.fillStyle = '#fff3c4'; for (let i = 0; i < 8; i++) { g.save(); g.translate(12, 12); g.rotate(i * Math.PI / 4); g.fillRect(8, -.75, i % 2 ? 2.5 : 4, 1.5); g.restore(); } big(() => drawLantern(g, 0, -3.5, 1, 0), 1.7); break;
    case 'sense': glow('#d8434e66'); chest('chest_mimic_open', 1); g.fillStyle = '#ff6a5e'; g.fillRect(7, 9, 3, 2); g.fillRect(14, 9, 3, 2); break;
    case 'phoenix': glow('#ff9d3b88', 12); drawFlame(g, 6, 14, 1, 1.1); drawFlame(g, 18, 14, 5, 1.1); drawFlame(g, 12, 11, 3, 1); heart(5.5, 10); break;
  }
}
const LEAF = ['........oooo', '......oolllo', '....oolllglo', '...ollllglo.', '..olllgllo..', '.ollglglllo.', '.olllglllo..', 'ollglgllo...', 'olllglloo...', 'ollglloo....', 'ogoooo......', 'oo..........'];
const SWIRL = ['...oooooo...', '..owwwwwwo..', '.owwoooowwo.', '.owo....owwo', '..o...oo.owo', 'oooooowwoowo', 'owwwwwwwwwo.', 'oooooooooo..', '.owwwwwwwo..', '..ooooooowo.', '....owwowwo.', '.....ooooo..'];
const DROP = ['.....oo.....', '....obbo....', '....obbo....', '...obbbbo...', '...owbbbo...', '..obwbbbbo..', '.obwwbbbbbo.', '.obwbbbbbbo.', '.obwbbbbbdo.', '.obbbbbbddo.', '..obbbdddo..', '...oooooo...'];
/** A 24x24 picture of a hall on the map */
export function drawHallIcon(g, kind) {
  g.imageSmoothingEnabled = false; const big = (rows, c) => { g.save(); g.translate(12, 12); g.scale(1.6, 1.6); pixels(g, rows, c, -6, -6); g.restore(); };
  if (kind === 'earth') big(LEAF, { o: '#1c2a14', l: '#6fae45', g: '#a9dc74' }); if (kind === 'air') big(SWIRL, { o: '#2b3560', w: '#dfe8ff' });
  if (kind === 'water') big(DROP, { o: '#123a4a', b: '#46a9c9', w: '#e2fbff', d: '#2b7c9e' }); if (kind === 'fire') { drawFlame(g, 7, 22, 2, 1.25); drawFlame(g, 17, 22, 5, 1.25); drawFlame(g, 12, 23, 3, 1.95); }
  if (kind === 'wizard') g.drawImage(wizardSheet, 0, 15, 32, 41, 1, 0, 19, 24.3);
  if (kind === 'crowd') { g.save(); g.translate(12, 13); g.scale(2.4, 2.4); put(g, TILE.skull, -8, -9); g.restore(); } if (kind === 'spring') { g.save(); g.translate(12, 12); g.scale(1.5, 1.5); put(g, TILE.ui_heart_full, -6.5, -6); g.restore(); }
}
const elfHead = g => { const s = ANIM.elf_m_idle[0]; g.drawImage(tiles, s[0], s[1] + 8, 16, 20, -8, -10, 16, 20); };
export function drawLantern(g, x, y, heat, swing) {
  const mix = (a, b) => Math.round(a + (b - a) * heat); g.save(); g.translate(x, y); g.rotate(swing);
  pixels(g, LANTERN, { o: '#2a1a14', g: `rgb(${mix(90, 255)},${mix(140, 150)},${mix(255, 40)})`, l: `rgb(${mix(200, 255)},${mix(225, 240)},${mix(255, 170)})` }, -2.5, 0); g.restore();
}
