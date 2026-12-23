// Paints the world. The canvas is four times finer than the pixel art, so light and movement stay smooth.
import { T, makeRandom } from './hall.js';
import { TIMES, BLAST } from './world.js';
import { ANIM, TILE, frame, put, stand, hold, drawRune, drawLantern, drawFlame, torch, coldTorch } from './art.js';
import { BOSS } from './drawboss.js';
import { tr } from './text.js';
import { Light, throwsShadow } from './light.js';

/** The size of the picture in game pixels. On a phone it takes the shape of the screen, see fit(). */
export let VW = 288, VH = 192; export const SCALE = 4;
// Where the hall starts on the canvas: LEFT and TOP on its own picture, OX and OY on the screen once the camera has moved
const LEFT = 24, TOP = 46; let OX = LEFT, OY = TOP;
const COLD = [105, 150, 255], WARM = [255, 146, 70];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, rnd = (a, b) => a + Math.random() * (b - a);
const ART = { hero: 'elf_m', knight: 'knight_m', archer: 'masked_orc', imp: 'chort', bomber: 'goblin', ogre: 'ogre', shaman: 'orc_shaman' };

/** Stone, light and cloth of each hall. stone: colour laid over the grey tiles and how strongly. */
const LOOK = {
  earth: { banner: 'green', stone: null, dark: [33, 27, 42], torch: [255, 176, 96] },
  air: { banner: 'yellow', stone: ['#a9b4d6', .5, '#cfd8f2', .16], dark: [50, 52, 70], torch: [255, 206, 140] },
  water: { banner: 'blue', stone: ['#2f9aa0', .62, '#0f4a5a', .18], dark: [22, 38, 52], torch: [255, 184, 112] },
  wizard: { banner: 'blue', stone: ['#5a47a0', .62, '#140a2a', .26], dark: [44, 34, 66], torch: [196, 140, 255], cold: true },
  fire: { banner: 'red', stone: ['#a83a22', .6, '#200808', .3], dark: [52, 24, 24], torch: [255, 140, 66] },
};

export class Painter {
  constructor(canvas, calm) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.calm = calm; this.fit();
    this.back = document.createElement('canvas');  this.front = document.createElement('canvas'); this.cam = null;
    this.clock = 0; this.reset(); this.motes = Array.from({ length: 34 }, () => ({ x: rnd(0, VW), y: rnd(20, VH), s: rnd(2, 7), p: rnd(0, 6) }));
  }
  /** Without a size: the usual picture. With the size of a phone on its side: the hall fills the height and rock fills the sides. */
  fit(w = 0, h = 0) {
    VW = 288; VH = 192; this.flat = w > h; if (this.flat) { VW = Math.max(288, Math.round(172 * w / h)); VH = Math.round(VW * h / w); }
    this.canvas.width = VW * SCALE; this.canvas.height = VH * SCALE; this.light = new Light(VW, VH); this.cam = null; if (this.hall) this.paintRock(this.hall);
  }
  reset() { this.cam = null; this.gusts = []; this.bits = []; this.words = []; this.fallen = []; this.rays = null; this.rings = []; this.falls = []; this.shake = 0; this.flash = 0; this.beat = 9; this.pingHeat = 0; this.age = 0; this.doorAge = 0; this.hurl = null; this.clang = 0; }

  // ---------- the hall that does not move ----------
  paintHall(hall) {
    const { W, H, doorX, kind } = hall, look = this.look = LOOK[kind], r = makeRandom(hall.seed), w = W * T + LEFT * 2, h = H * T + 64;
    for (const c of [this.back, this.front]) { c.width = w; c.height = h; } this.stone = look.stone ? this.tinted(...look.stone) : this.sheet;
    const g = this.back.getContext('2d'), f = this.front.getContext('2d'), stone = this.stone, lay = (c, t, x, y) => put(c, t, x, y, stone);
    g.fillStyle = '#0b0709'; g.fillRect(0, 0, w, h); g.save(); g.translate(LEFT, TOP); f.save(); f.translate(LEFT, TOP);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) lay(g, TILE['floor_' + (r.next() < .72 ? 1 : r.int(2, 8))], x * T, y * T);
    for (let x = 0; x < W; x++) { lay(g, TILE.wall_top_mid, x * T, -32); lay(g, TILE[r.next() < .1 ? 'wall_hole_' + r.int(1, 2) : 'wall_mid'], x * T, -16); }
    for (let x = doorX - 3; x > 0; x -= 4) for (const at of [x, W - 1 - x]) if (at !== hall.fountain.x && at !== hall.goo) put(g, TILE['wall_banner_' + look.banner], at * T, -16);
    if (kind === 'earth') { put(g, TILE.wall_goo, hall.goo * T, -16); put(g, TILE.wall_goo_base, hall.goo * T, 0); }
    // Outer frame: the light strip along both sides and the wall at the bottom
    for (let y = -20; y < H * T + 20; y += 16) { const h = 16, l = TILE.wall_outer_mid_left, q = TILE.wall_outer_mid_right; for (const [s, x] of [[l, -16], [q, W * T]]) g.drawImage(stone, s[0], s[1], 16, h, x, y, 16, h); }
    for (let x = 0; x < W; x++) { lay(f, TILE.wall_top_mid, x * T, H * T - 12); lay(f, TILE.wall_mid, x * T, H * T + 4); }
    // Soft contact shadow under the walls
    const s = g.createLinearGradient(0, 0, 0, 11); s.addColorStop(0, '#000000b0'); s.addColorStop(1, '#00000000'); g.fillStyle = s; g.fillRect(0, 0, W * T, 11);
    for (const [x, d] of [[0, 1], [W * T, -1]]) { const k = g.createLinearGradient(x, 0, x + d * 8, 0); k.addColorStop(0, '#00000080'); k.addColorStop(1, '#00000000'); g.fillStyle = k; g.fillRect(d > 0 ? x : x - 8, 0, 8, H * T); }
    // Moss creeps in from the walls and around the pillars, algae under water, ash where it burns
    const colours = { earth: ['#33502b', '#3f6a30', '#54883a', '#2a4127'], air: ['#8b98c9', '#a9b6e4', '#6d79a8'], water: ['#1f5f5c', '#2f8a7c', '#174a4c'], fire: ['#241313', '#38201c', '#150b0c'], wizard: ['#33245a', '#46327a', '#20143c'] }[kind], bright = { earth: '#7fb84e', air: '#e6ecff', water: '#6fd0b4', fire: '#5a3027', wizard: '#8a63d0' }[kind];
    const moss = (x, y, n, spread) => { for (let i = 0; i < n; i++) { const u = Math.round(x + r.between(-spread, spread)), v = Math.round(y + r.between(-spread, spread) * .55); if (u < 1 || v < 1 || u > W * T - 2 || v > H * T - 3) continue; g.fillStyle = r.pick(colours); g.fillRect(u, v, r.int(1, 2), 1); if (r.next() < .16) { g.fillStyle = bright; g.fillRect(u, v - 1, 1, 1); } } };
    for (const p of hall.pillars) moss(p.x * T + 8, p.y * T + 14, 34, 11);
    for (let i = 0; i < (kind === 'air' ? 4 : 9); i++) { const side = r.int(0, 3), along = r.next(); moss(side === 0 ? 2 : side === 1 ? W * T - 3 : along * W * T, side < 2 ? along * H * T : side === 2 ? 3 : H * T - 5, 46, 13); }
    if (kind === 'earth') moss(hall.goo * T + 8, 15, 60, 14); if (kind === 'wizard') this.paintSigil(g);
    // Fire shows through thin cracks: single pixels that wander, with a few side branches
    this.cracks = []; const walk = (x, y, a, n) => { for (let i = 0; i < n; i++) { a += r.between(-.7, .7); x += Math.cos(a); y += Math.sin(a) * .8; if (x < 3 || y < 5 || x > W * T - 4 || y > H * T - 7) return; const u = Math.round(x), v = Math.round(y); if (hall.solid[v >> 4]?.[u >> 4]) return; g.fillStyle = '#120707'; g.fillRect(u - 1, v - 1, 3, 3); this.cracks.push([u, v, r.next()]); if (n > 14 && r.next() < .06) walk(x, y, a + r.pick([-1, 1]), 8); } };
    if (kind === 'fire') for (let i = 0; i < 11; i++) walk(r.between(10, W * T - 10), r.between(12, H * T - 14), r.between(0, 6.3), r.int(20, 42));
    for (const v of hall.vents) { const x = v.x * T, y = v.y * T; g.fillStyle = '#0c0506'; g.fillRect(x + 1, y + 1, 14, 14); g.fillStyle = '#4a2a26'; for (let i = 0; i < 4; i++) g.fillRect(x + 2 + i * 3.4, y + 2, 1.8, 12); g.fillRect(x + 1, y + 7, 14, 1.6); g.strokeStyle = '#6b3b32'; g.lineWidth = 1; g.strokeRect(x + 1.5, y + 1.5, 13, 13); }
    g.restore(); f.restore(); this.hall = hall; this.paintRock(hall);
  }
  /** The rock around the hall, for screens that are wider than the hall */
  paintRock({ W, H, seed }) {
    this.rock = null; if (!this.flat) return; const c = this.rock = document.createElement('canvas'), r = makeRandom(seed), x0 = -Math.ceil(Math.max(32, (VW - W * T) / 2 + 16) / T) * T, y0 = -5 * T, w = c.width = W * T - 2 * x0, h = c.height = H * T + 9 * T, g = c.getContext('2d'); this.rockAt = [x0, y0];
    for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) put(g, TILE[r.next() < .07 ? 'wall_hole_' + r.int(1, 2) : 'wall_mid'], x, y, this.stone);
    g.fillStyle = '#0b07092e'; g.fillRect(0, 0, w, h); g.translate(-x0, -y0); for (const [x, d] of [[-5, -1], [W * T + 5, 1]]) { const k = g.createLinearGradient(x, 0, x + d * 14, 0); k.addColorStop(0, '#000000b0'); k.addColorStop(1, '#00000000'); g.fillStyle = k; g.fillRect(d > 0 ? x : x - 14, y0, 14, h); }
    g.clearRect(-5, -22, W * T + 10, H * T + 41);
  }
  /** A copy of the tiles in the colour of a hall */
  tinted(colour, strength, veil, thick) {
    const c = document.createElement('canvas'); c.width = this.sheet.width; c.height = this.sheet.height; const g = c.getContext('2d'); g.drawImage(this.sheet, 0, 0);
    g.globalCompositeOperation = 'color'; g.globalAlpha = strength; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; g.globalAlpha = thick; g.fillStyle = veil; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(this.sheet, 0, 0); return c;
  }

  // ---------- effects ----------
  burst(x, y, colours, n, speed = 60, up = 20) { for (let i = 0; i < n; i++) { const a = rnd(0, 7), v = rnd(.2, 1) * speed; this.bits.push({ x, y, z: rnd(2, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, vz: rnd(.4, 1) * up * 3, life: rnd(.4, .9), s: rnd(.8, 2), c: colours[i % colours.length] }); } }
  say(x, y, text, c = '#f1e6d2', t = 1.3) { this.words.push({ x, y: y - 24, text: tr(text), c, t }); }
  /** Turns what happened in the world into something to look at */
  react(e, w) {
    this.reactBoss(e, w);
    const wood = ['#8a4b2a', '#b5683a', '#5b2f1f'], bone = ['#e8dcc4', '#b7a58c'], glass = ['#dff4f5', '#7fc8d8', '#c8463c'], gold = ['#ffd76a', '#fff3c4', '#ff9d3b'], blood = ['#d8434e', '#8c2338'], dust = ['#8c7a70', '#5e4f4b'];
    switch (e.type) {
      case 'step': if (e.wet) { this.burst(e.x, e.y, ['#9fe6ee', '#dffcff'], 4, 22, 8); break; } this.bits.push({ x: e.x, y: e.y, z: 0, vx: rnd(-6, 6), vy: 0, vz: 8, life: .3, s: 1.4, c: '#6b5a55' }); break;
      case 'dash': this.burst(e.x, e.y, dust, 9, 34, 7); break;
      case 'ping': this.beat = 0; this.pingHeat = e.heat; break;
      case 'open': this.burst(e.x, e.y + 3, { crate: wood, skull: bone, flask: glass, chest: ['#ffc95e', '#8c7a70'], pillar: ['#8c7a70', '#5e4f4b', '#b8a596'] }[e.thing.kind], e.thing.kind === 'chest' ? 6 : 20, 55, 26); break;
      case 'empty': this.say(e.x, e.y, e.light ? 'Boş, ışık azaldı' : 'Boş', '#c3aaa8'); break;
      case 'heal': this.say(e.x, e.y, '+1 can', '#ff9aa2'); break;
      case 'mimic': this.say(e.x, e.y, 'Sandık ısırdı!', '#ff9aa2'); this.shake = 4; break;
      case 'rune': this.rays = { x: e.x, y: e.y, t: 0 }; this.burst(e.x, e.y, ['#d9ff8a', '#8fcf4a', '#fff3c4'], 36, 80, 30); this.shake = 3; break;
      case 'alarm': this.shake = 4; this.say(w.hero.x, w.hero.y - 24, 'Kapı açılıyor, dayan!', '#ffd76a', 2.2); break;
      case 'lift': break;
      case 'fall': this.falls.push({ s: ANIM.elf_m_hit[0], x: e.x, y: e.y, face: e.face, t: 0 }); this.shake = 4; break;
      case 'foeFall': { const f = e.foe, n = f.kind === 'mimic' ? ANIM.chest_mimic_open : ANIM[ART[f.kind] + '_idle']; this.falls.push({ s: n[0], x: e.x, y: e.y, face: f.face, t: 0 }); this.say(e.x, e.y, 'Düştü!', '#b9c6ff', 1); break; }
      case 'drop': this.falls.push({ s: ANIM.bomb[0], x: e.x, y: e.y + 4, face: 1, t: 0 }); break;
      case 'douse': this.burst(e.x, e.y, ['#9fe6ee', '#dffcff', '#5a6a70'], 14, 40, 18); this.say(e.x, e.y + 8, 'Söndü', '#9fe6ee', .9); break;
      case 'drink': this.burst(e.x, e.y + 8, ['#ff9aa2', '#ffd9dc', '#9fe6ee'], 26, 60, 26); this.say(e.x, e.y + 18, '+2 can', '#ff9aa2', 1.6); break;
      case 'tideWarn': this.say(w.hero.x, w.hero.y, 'Su yükseliyor', '#9fe6ee', 1.4); break;
      case 'vent': this.shake = Math.max(this.shake, 1.2); break;
      case 'land': this.burst(e.x, e.y, dust, 5, 20, 5); break;
      case 'kick': this.burst(e.x, e.y, gold, 8, 60, 10); this.shake = Math.max(this.shake, 2); this.say(e.x, e.y, 'Geri al!', '#ffd76a', .8); break;
      case 'boom': this.rings.push({ x: e.x, y: e.y, t: 0, r: BLAST, c: [255, 190, 90], boom: true }); this.burst(e.x, e.y, ['#fff3c4', '#ffb14a', '#e0562a', '#5e4f4b'], 34, 120, 26); this.shake = 7; this.soot(e.x, e.y); break;
      case 'charge': this.burst(e.x, e.y, dust, 12, 50, 9); break;
      case 'crash': this.burst(e.x, e.y - 6, dust, 22, 90, 18); this.shake = 7; break;
      case 'stun': break;
      case 'fizzle': this.burst(e.x, e.y + 5, ['#d9ff8a', '#8fcf4a', '#54883a'], 10, 40, 8); break;
      case 'reflect': this.rings.push({ x: e.x, y: e.y, t: 0, r: 16, c: [160, 230, 255] }); this.burst(e.x, e.y + 6, ['#eafcff', '#9fe3ff'], 10, 60, 8); break;
      case 'shock': this.rings.push({ x: e.x, y: e.y, t: 0, r: 60, c: [255, 215, 106] }); this.shake = Math.max(this.shake, 3); break;
      case 'blast': this.rings.push({ x: e.x, y: e.y, t: 0, r: 60, c: [255, 130, 60], boom: true }); this.burst(e.x, e.y, ['#fff3c4', '#ffb14a', '#e0562a'], 24, 110, 22); this.shake = 5; break;
      case 'storm': this.rings.push({ x: e.x, y: e.y, t: 0, r: 24, c: [255, 150, 70] }); break;
      case 'flash': this.rings.push({ x: e.x, y: e.y - 6, t: 0, r: 72, c: [255, 245, 205] }); break;
      case 'phoenix': this.rings.push({ x: e.x, y: e.y, t: 0, r: 70, c: [255, 150, 70], boom: true }); this.burst(e.x, e.y, gold, 40, 110, 34); this.shake = 6; this.say(e.x, e.y, 'Küllerinden doğdun', '#ffd76a', 2); break;
      case 'door': this.doorAge = 0; this.shake = 3; for (let i = 0; i < 14; i++) this.burst(w.hall.doorX * T + rnd(-6, 22), 3, dust, 1, 18, 5); this.say(w.hero.x, w.hero.y - 24, 'Kapı açıldı', '#d9ff8a', 2); break;
      case 'dark': this.say(w.hero.x, w.hero.y, 'Meşaleler söndü', '#9fb4ff', 2.2); break;
      case 'arrowHit': this.burst(e.x, e.y + 6, ['#c79a5b', '#e8eef2'], 5, 30, 8); break;
      case 'foeHurt': this.burst(e.x, e.y - 4, gold, 9, 70, 14); this.shake = Math.max(this.shake, 2.5); break;
      case 'die': this.fallen.push({ foe: { ...e.foe }, dx: e.dx, dy: e.dy, t: 0 }); this.burst(e.x, e.y - 4, e.foe.kind === 'mimic' ? wood : blood, 14, 75, 18); this.shake = Math.max(this.shake, 3.5); break;
      case 'heroHurt': this.burst(e.x, e.y - 4, blood, 16, 80, 20); this.shake = 6; this.flash = .3; break;
      case 'appear': this.burst(e.x, e.y, ['#b06bff', '#6c3fb0'], 10, 30, 16); break;
    }
  }
  /** Bombs leave a black mark on the floor */
  soot(x, y) { const g = this.back.getContext('2d'); for (let i = 0; i < 90; i++) { const a = rnd(0, 7), d = Math.abs(rnd(-1, 1) + rnd(-1, 1)) * 9; const u = Math.round(x + Math.cos(a) * d), v = Math.round(y + Math.sin(a) * d * .7); if (u < 0 || v < 1 || u > this.back.width - LEFT * 2 - 2 || v > this.back.height - 66) continue; g.fillStyle = `rgba(12,8,9,${.55 - d * .02})`; g.fillRect(LEFT + u, TOP + v, 2, 1); } }
  update(dt) {
    this.updateBoss(dt);
    for (const f of this.falls) f.t += dt; this.falls = this.falls.filter(f => f.t < .6);
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < .45);
    this.clock += dt; this.age += dt; this.doorAge += dt; this.beat += dt; this.shake = Math.max(0, this.shake - dt * 18); this.flash -= dt; if (this.rays) this.rays.t += dt;
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 190 * dt; if (b.z < 0) { b.z = 0; b.vz *= -.35; b.vx *= .5; b.vy *= .5; } b.life -= dt; } this.bits = this.bits.filter(b => b.life > 0);
    for (const s of this.words) { s.t -= dt; s.y -= dt * 6; } this.words = this.words.filter(s => s.t > 0);
    for (const f of this.fallen) f.t += dt; this.fallen = this.fallen.filter(f => f.t < .8);
  }

  // ---------- one picture ----------
  draw(w) {
    const { g, clock } = this, { hall, hero } = w, { W, H, doorX } = hall, j = this.calm ? 0 : this.shake; this.aimCamera(hall, hero, w.boss?.me); let vents = [];
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#0b0709'; g.fillRect(0, 0, VW, VH);
    g.translate(rnd(-j, j) * .5, rnd(-j, j) * .5); g.drawImage(this.back, OX - LEFT, OY - TOP); if (this.rock) g.drawImage(this.rock, OX + this.rockAt[0], OY + this.rockAt[1]); this.drawDoor(w);
    g.save(); g.translate(OX, OY); if (w.boss) this.drawBossFloor(w); if (hall.kind === 'air' || w.boss?.act === 2) this.drawPits(hall); if (w.elements.has('water')) this.drawWater(w); if (hall.kind === 'fire') for (const [x, y, k] of this.cracks) { g.fillStyle = Math.sin(clock * 2 + k * 6) > .2 ? '#ffc76a' : '#ff8a3a'; g.fillRect(x, y, 1, 1); } if (hall.kind === 'fire') this.drawVents(w, list => vents = list);
    for (const s of w.spawns) { const k = 1 - s.t / TIMES.spawn; g.strokeStyle = '#b06bff'; g.lineWidth = 1; for (const n of [1, .6]) { g.beginPath(); g.ellipse(s.x, s.y - 1, 9 * k * n, 4.5 * k * n, 0, 0, 7); g.stroke(); } }
    for (const f of this.falls) { const k = 1 - f.t / .6; g.save(); g.translate(f.x, f.y - 4 + (1 - k) * 9); g.rotate((1 - k) * 2.2 * f.face); g.scale(k, k); g.globalAlpha = Math.min(1, k * 2); g.drawImage(this.sheet, ...f.s, -f.s[2] / 2, -f.s[3] * .7, f.s[2], f.s[3]); g.restore(); }
    const list = [...hall.things, ...hall.pillars, ...hall.torches, hall.fountain].map(t => [t.kind === 'basin' ? 0 : (t.y + 1) * T - 2, () => this.drawThing(w, t)]); list.push(...vents); if (w.boss) list.push(...this.bossFlames(w));
    for (const a of w.fires) list.push([a.y, () => drawFlame(g, a.x, a.y, clock * 11 + a.x, clamp(a.t * 2.5, 0, 1) * 1.15)]); for (const b of w.bombs) list.push([b.y, () => this.drawBomb(b)]);
    for (const f of w.foes) list.push([f.y, () => f.floats ? this.drawFigure(w, f) : this.drawFoe(w, f)]); for (const f of this.fallen) list.push([f.foe.y - 1, () => this.drawFallen(f)]);
    list.push([hero.y, () => this.drawHero(w)]); if (w.elements.has('water')) for (const e of [hero, ...w.foes]) if (!e.floats && w.wet(e.x, e.y) && !(e.dash > 0)) list.push([e.y + .1, () => this.drawRipple(e)]); list.sort((a, b) => a[0] - b[0]); for (const [, paint] of list) paint();
    for (const b of this.bits) { g.globalAlpha = clamp(b.life * 3, 0, 1); g.fillStyle = b.c; g.fillRect(b.x - b.s / 2, b.y - b.z - b.s / 2, b.s, b.s); } g.globalAlpha = 1;
    g.restore(); g.drawImage(this.front, OX - LEFT, OY - TOP);
    this.drawLight(w);
    g.save(); g.translate(OX, OY); this.drawSigns(w); g.restore();
    if (this.flash > 0) { g.fillStyle = `rgba(216,67,78,${this.flash})`; g.fillRect(-9, -9, VW + 18, VH + 18); }
    const dark = Math.max(1 - this.age / .7, 0); if (dark) { g.fillStyle = `rgba(11,7,9,${dark})`; g.fillRect(-9, -9, VW + 18, VH + 18); }
  }
  /** Follows the hero through halls that are bigger than the screen, a little ahead of the way they go */
  aimCamera(hall, hero, boss = null) { // The wizard pulls the picture a little towards himself
    if (boss && boss.state !== 'gone') hero = { x: hero.x + (boss.x - hero.x) * .28, y: hero.y + (boss.y - 20 - hero.y) * .4, face: 0 };
    const w = this.back.width - VW, h = this.back.height - VH, x = w < 0 ? w / 2 : clamp(LEFT + hero.x + hero.face * 10 - VW / 2, 0, w), y = h < 0 ? h / 2 : clamp(TOP + hero.y - 8 - VH * .56, 0, h);
    if (!this.cam) this.cam = { x, y, at: this.clock }; const k = 1 - Math.exp(-5 * clamp(this.clock - this.cam.at, 0, .1)); this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k; this.cam.at = this.clock;
    OX = LEFT - Math.round(this.cam.x * SCALE) / SCALE; OY = TOP - Math.round(this.cam.y * SCALE) / SCALE;
  }
  /** Holes through the floor with the night sky and clouds below */
  drawPits(hall) {
    const { g, clock } = this, { W, H, pit } = hall, is = (x, y) => !!pit[y]?.[x]; g.save(); g.beginPath(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (is(x, y)) g.rect(x * T, y * T, T, T); g.clip();
    const sky = g.createLinearGradient(0, 0, 0, H * T); sky.addColorStop(0, '#2c4a8c'); sky.addColorStop(1, '#6f9ad8'); g.fillStyle = sky; g.fillRect(0, 0, W * T, H * T);
    for (const [n, speed, c] of [[11, 5, '#8fb2ea70'], [13, 11, '#c6dbffb0'], [10, 19, '#ffffffd0']]) { g.fillStyle = c; for (let i = 0; i < n; i++) { const x = (i * 71 + clock * speed) % (W * T + 60) - 30, y = (i * 47 + n * 13) % (H * T); for (const [a, b, l] of [[0, 0, 26], [4, -2, 15], [9, -4, 7], [-5, 2, 34]]) g.fillRect(Math.round(x + a), Math.round(y + b), l, 2); } }
    g.restore();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (is(x, y)) { const u = x * T, v = y * T;
      if (!is(x, y - 1)) { g.drawImage(this.stone, TILE.wall_mid[0], TILE.wall_mid[1] + 2, 16, 7, u, v, 16, 7); const q = g.createLinearGradient(0, v, 0, v + 12); q.addColorStop(0, '#0a0c1e60'); q.addColorStop(.58, '#0a0c1ed0'); q.addColorStop(1, '#0a0c1e00'); g.fillStyle = q; g.fillRect(u, v, 16, 12); }
      g.fillStyle = '#0a0c1ea0'; if (!is(x - 1, y)) g.fillRect(u, v, 2, 16); if (!is(x + 1, y)) g.fillRect(u + 14, v, 2, 16); g.fillStyle = '#c6d2ff90'; if (!is(x, y - 1)) g.fillRect(u, v - 1, 16, 1); if (!is(x, y + 1)) g.fillRect(u, v + 16, 16, 1); if (!is(x - 1, y)) g.fillRect(u - 1, v, 1, 16); if (!is(x + 1, y)) g.fillRect(u + 16, v, 1, 16); }
  }
  drawWater(w) {
    const { g, clock } = this, { W, H, pool } = w.hall, warn = w.tideIs === 'warn', level = (x, y) => { const p = pool[y]?.[x]; return p === 2 ? 1 : p === 1 ? w.tide : 0; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pool[y][x]) {
      const a = level(x, y), u = x * T, v = y * T; if (warn && pool[y][x] === 1) { g.fillStyle = `rgba(120,225,235,${.12 + .1 * Math.sin(clock * 12)})`; g.fillRect(u, v, 16, 16); } if (a < .03) continue;
      // Corners that touch no water on either side are cut, so pools look round
      const n = level(x, y - 1) > .5, s = level(x, y + 1) > .5, l = level(x - 1, y) > .5, e = level(x + 1, y) > .5, c = (p, q) => p || q ? 0 : 7; g.fillStyle = `rgba(28,112,138,${.78 * a})`; g.beginPath(); g.roundRect(u, v, 16, 16, [c(n, l), c(n, e), c(s, e), c(s, l)]); g.fill();
      g.fillStyle = `rgba(190,248,250,${.55 * a})`; const foam = 1 + Math.sin(clock * 2 + x + y) * .4; if (!n) g.fillRect(u + c(n, l), v, 16 - c(n, l) - c(n, e), foam); if (!s) g.fillRect(u + c(s, l), v + 16 - foam, 16 - c(s, l) - c(s, e), foam); if (!l) g.fillRect(u, v + c(n, l), foam, 16 - c(n, l) - c(s, l)); if (!e) g.fillRect(u + 16 - foam, v + c(n, e), foam, 16 - c(n, e) - c(s, e));
      g.fillStyle = `rgba(150,232,240,${.38 * a})`; for (let i = 0; i < 2; i++) { const k = (clock * .35 + (x * 7 + y * 13 + i * 5) % 9 / 9) % 1; g.fillRect(u + 2 + (x * 5 + i * 7 + y * 3) % 8 + k * 3, v + 3 + i * 7 + Math.sin(clock * 2 + x) * .8, 5 * Math.sin(k * Math.PI), 1); }
    }
  }
  drawRipple(e) { const { g, clock } = this, k = (clock * 1.6) % 1; g.fillStyle = 'rgba(40,128,150,.55)'; g.fillRect(e.x - 7, e.y - 3, 14, 3); g.strokeStyle = `rgba(200,250,255,${.8 * (1 - k)})`; g.lineWidth = .8; g.beginPath(); g.ellipse(e.x, e.y - 1, 6 + k * 6, 2.5 + k * 2.5, 0, 0, 7); g.stroke(); }
  /** The grates glow, then burn. Flames are sorted among the figures. */
  drawVents(w, give) {
    const { g, clock } = this, list = []; for (const v of w.hall.vents) { const is = w.vent(v.group), x = v.x * T, y = v.y * T; if (is === 'idle') { g.fillStyle = `rgba(255,96,40,${.1 + .05 * Math.sin(clock * 3 + v.group)})`; g.fillRect(x + 2, y + 2, 12, 12); continue; }
      g.fillStyle = is === 'warn' ? `rgba(255,140,50,${.45 + .3 * Math.sin(clock * 22)})` : 'rgba(255,200,90,.85)'; g.fillRect(x + 2, y + 2, 12, 12); if (is === 'warn' && !this.calm && Math.random() < .12) this.bits.push({ x: x + rnd(3, 13), y: y + 10, z: 0, vx: 0, vy: 0, vz: 46, life: .5, s: 1.2, c: '#ffb14a' });
      if (is === 'burn') list.push([y + 13, () => { const h = 1.9 + .25 * Math.sin(clock * 20 + v.x * 2); drawFlame(g, x + 4, y + 12, clock * 14 + v.x, h * .8); drawFlame(g, x + 12, y + 12, clock * 14 + v.x + 3, h * .8); drawFlame(g, x + 8, y + 15, clock * 14 + v.y + 5, h); }]); } give(list);
  }
  drawDoor(w) {
    const { g } = this, x = OX + w.hall.doorX * T + 8, ajar = w.opening ? (1 - w.opening / TIMES.open) * .4 : 0, open = w.open ? Math.max(.4, ease(this.doorAge / .5)) : ajar && ajar + Math.sin(this.clock * 45) * .008;
    g.fillStyle = '#050304'; g.fillRect(x - 15, OY - 30, 30, 30);
    if (open) { // Stairs up to daylight: every step is narrower and brighter
      g.globalAlpha = Math.min(1, open * 2); g.fillStyle = '#f6ffd8'; g.fillRect(x - 14, OY - 30, 28, 30);
      ['#e4f3b4', '#c3d98d', '#9db56d', '#768d52', '#556a40'].forEach((c, i) => { const y = OY - 21 + i * 4.2, half = 7 + i * 1.75; g.fillStyle = '#2c3324'; g.fillRect(x - 15, y, 30, 4.4); g.fillStyle = c; g.fillRect(x - half, y, half * 2, 4.4); g.fillStyle = '#ffffff50'; g.fillRect(x - half, y, half * 2, 1); }); g.globalAlpha = 1; }
    // The leaf swings on its left hinge
    if (open < 1) { const s = TILE.doors_leaf_closed; g.drawImage(this.sheet, s[0], s[1], 32, 32, x - 16, OY - 32, 32 * (1 - open * .85), 32); } else put(g, TILE.doors_leaf_open, x - 16, OY - 32);
    put(g, TILE.doors_frame_top, x - 16, OY - 48, this.stone); put(g, TILE.doors_frame_left, x - 32, OY - 32, this.stone); put(g, TILE.doors_frame_right, x + 16, OY - 32, this.stone);
  }
  shade(x, y, r = 6) { const { g } = this; g.fillStyle = '#0007'; g.beginPath(); g.ellipse(x, y - 1, r, r * .38, 0, 0, 7); g.fill(); }
  drawThing(w, t) {
    const { g, clock } = this, x = t.x * T + 8, y = (t.y + 1) * T - 1, busy = w.hero.target === t && w.hero.search > 0, shiver = t.mimic && (w.time + t.shiver) % 3.4 < .35, dx = busy ? Math.sin(clock * 50) * .7 : shiver ? Math.sin(clock * 60) * .8 : 0;
    switch (t.kind) {
      case 'torch': { const lit = w.light > .02; g.drawImage(this.look.cold ? coldTorch : torch, lit ? Math.floor(clock * 9 + t.x * 3 + t.y) % 8 * 8 : 64, 0, 8, 21, x - 4, y - 21, 8, 21); return; }
      case 'basin': { const c = w.hall.kind === 'fire' ? 'red' : 'blue'; put(g, TILE['wall_fountain_top_2'], t.x * T, -32, this.stone); put(g, frame('wall_fountain_mid_' + c, clock, 7), t.x * T, -16); put(g, frame('wall_fountain_basin_' + c, clock, 7), t.x * T, 0);
        if (w.hall.spring && !t.opened) for (let i = 0; i < 5; i++) { const k = (clock * .7 + i / 5) % 1; g.globalAlpha = 1 - k; g.fillStyle = i % 2 ? '#ff9aa2' : '#fff0f1'; g.fillRect(x - 6 + (i * 7) % 13 + Math.sin(clock * 3 + i) * 1.5, 8 - k * 26, 1.6, 1.6); } g.globalAlpha = 1; } return;
      // The foot ends 12 px above the bottom of the picture, so the picture hangs lower to stand inside its tile
      case 'pillar': this.shade(x, y - 1, 9); put(g, TILE.column, t.x * T + dx, y - 37, this.stone);
        // A loose stone is gone from a pillar that has been searched
        if (t.opened) { g.fillStyle = '#5e4f4b'; g.fillRect(x - 4, y - 18, 8, 9); g.fillStyle = '#0c0608'; g.fillRect(x - 3, y - 17, 6, 7); if (t === w.hall.rune) { g.fillStyle = '#8fcf4a'; g.fillRect(x - 2, y - 13, 4, 3); } } return;
      case 'crate': this.shade(x, y, 8); stand(g, TILE.crate, x + dx, y); return;
      case 'skull': stand(g, TILE.skull, x + dx, y); return;
      case 'flask': this.shade(x, y - 2, 4); stand(g, TILE['flask_big_' + ['red', 'blue', 'green', 'yellow'][t.look]], x + dx, y); return;
      case 'chest': { this.shade(x, y, 8); const k = t.opened ? Math.min(2, Math.floor((w.time - t.openedAt) * 12)) : 0; stand(g, ANIM[t === w.hall.rune ? 'chest_full_open' : 'chest_empty_open'][k], x + dx, y); }
    }
  }
  drawHero(w) {
    const { g } = this, h = w.hero, dashing = h.dash > 0; if (w.state === 'dead') { this.drawFallen({ foe: { ...h, kind: 'hero' }, dx: -h.face, dy: 0, t: Math.min(.79, (this.deadAge ?? 0) * .6) }); return; }
    const s = h.hurt > 0 ? ANIM.elf_m_hit[0] : h.moving || dashing ? ANIM.elf_m_run[Math.floor(h.walk / 5.5) % 4] : frame('elf_m_idle', w.time, 6);
    if (dashing) for (let i = 3; i > 0; i--) stand(g, s, h.x - h.dx * i * 7, h.y - h.dy * i * 7, { face: h.face, alpha: .34 - i * .08, white: true });
    this.shade(h.x, h.y); const blink = h.safe > 0 && h.hurt <= 0 && Math.floor(w.time * 14) % 2, searching = h.search > 0;
    if (!blink) stand(g, s, h.x, h.y, { face: h.face, tilt: dashing ? .22 : searching ? .1 : 0, squash: dashing ? .08 : 0, white: h.hurt > .25 });
    const lift = searching ? 7 : 0; drawLantern(g, h.x + h.face * 7, h.y - 11 - lift, w.hall.rune.opened && !w.boss ? 1 : w.heat, Math.sin(h.walk * .3) * .35 - h.face * (dashing ? -.8 : 0));
  }
  drawFoe(w, f) {
    const { g, clock } = this, x = f.x, y = f.y, flash = f.hurt > .12, dir = Math.atan2(f.dy, f.dx);
    if (f.kind === 'ogre') { this.drawOgre(f, flash); return; }
    this.shade(x, y);
    if (f.kind === 'mimic') { const hop = f.moving ? Math.abs(Math.sin(f.walk * .35)) * 5 : 0, k = f.state === 'lunge' ? 2 : f.state === 'wind' ? 1 : f.moving ? Math.floor(clock * 9) % 3 : 1; stand(g, ANIM.chest_mimic_open[k], x, y, { face: f.face, lift: hop, squash: f.state === 'wind' ? .16 + Math.sin(clock * 40) * .04 : -hop * .02, white: flash }); return; }
    const art = ART[f.kind], s = f.hurt > 0 && ANIM[art + '_hit'] ? ANIM[art + '_hit'][0] : f.moving || f.state === 'lunge' ? ANIM[art + '_run'][Math.floor(f.walk / 4.5) % 4] : frame(art + '_idle', clock + f.speed, 6);
    const body = () => stand(g, s, x, y, { face: f.face, white: flash, tilt: f.state === 'wind' ? -.12 : f.state === 'lunge' ? .2 : 0, squash: f.state === 'wind' ? .06 : 0 });
    if (f.kind === 'archer') { body(); this.drawBow(f); return; }
    if (f.kind === 'bomber') { body(); if (f.state === 'aim') put(g, ANIM.bomb[1 + Math.floor(clock * 12) % 2], x - 7, y - 27 + 4 * (f.t / TIMES.lift)); else put(g, ANIM.bomb[0], x - f.face * 6 - 8, y - 14); return; }
    if (f.kind === 'shaman') { const up = f.state === 'aim' ? 5 : 0; hold(g, TILE.weapon_green_magic_staff, x + f.face * 7, y - 4 - up, -Math.PI / 2 + f.face * (up ? .05 : .25), 9); body(); if (up) { const k = 1 - f.t / TIMES.cast; g.fillStyle = '#d9ff8a'; for (let i = 0; i < 5; i++) { const a = clock * 7 + i * 1.257, d = 11 * (1 - k) + 2; g.fillRect(x + f.face * 8 + Math.cos(a) * d - .75, y - 34 + Math.sin(a) * d * .7 - .75, 1.5, 1.5); } } return; }
    if (f.kind === 'imp') { body(); return; }
    // The sword goes back while the knight winds up, then sweeps through the lunge
    let angle = -Math.PI / 2 + f.face * .5; const back = dir - f.face * 2.1, end = dir + f.face * 1.3;
    if (f.state === 'wind') angle = angle + (back - angle) * ease(1 - f.t / TIMES.wind); else if (f.state === 'lunge') angle = back + (end - back) * ease(1 - f.t / TIMES.lunge); else if (f.state === 'rest') angle = end + (angle - end) * ease(1 - f.t / 1.4) ** 3;
    const hx = x + f.face * 5, hy = y - 7, sword = () => hold(g, TILE.weapon_regular_sword, hx, hy, angle);
    if (f.state === 'wind') { sword(); body(); } else { body(); if (f.state === 'lunge') { const k = ease(1 - f.t / TIMES.lunge); g.save(); g.globalAlpha = .75 * (1 - k * .5); g.fillStyle = '#f4fbff'; g.beginPath(); g.arc(hx, hy, 21, angle, angle - f.face * 1.5 * Math.min(1, k * 2), f.face > 0); g.arc(hx, hy, 12, angle - f.face * 1.1 * Math.min(1, k * 2), angle, f.face < 0); g.fill(); g.restore(); } sword(); }
  }
  drawOgre(f, flash) {
    const { g, clock } = this, { x, y } = f, run = f.state === 'charge', wind = f.state === 'wind', k = wind ? 1 - f.t / TIMES.heave : 0, s = f.moving ? ANIM.ogre_run[Math.floor(f.walk / (run ? 11 : 6)) % 4] : frame('ogre_idle', clock, 5);
    this.shade(x, y, 12); if (run) for (let i = 2; i > 0; i--) stand(g, s, x - f.dx * i * 9, y - f.dy * i * 9, { face: f.face, alpha: .2, tilt: .2 });
    stand(g, s, x - (wind ? f.dx * k * 5 + Math.sin(clock * 55) * .6 * k : 0), y - (wind ? f.dy * k * 4 : 0), { face: f.face, white: flash, tilt: run ? .2 : wind ? -.14 * k : f.state === 'stun' ? Math.sin(clock * 5) * .08 : 0, squash: wind ? .1 * k : 0 });
    if (wind && !this.calm && Math.random() < .3) this.bits.push({ x: x - f.dx * 8 + rnd(-5, 5), y: y + rnd(-2, 2), z: 1, vx: -f.dx * 40, vy: -f.dy * 30, vz: 26, life: .4, s: 1.6, c: '#8c7a70' });
  }
  drawBomb(b) {
    const { g, clock } = this, up = b.fly > 0 ? Math.sin((1 - b.fly / TIMES.fly) * Math.PI) * 30 + 12 * b.fly / TIMES.fly : 0, late = b.fly <= 0 && b.fuse < .45, blink = late && Math.floor(clock * 18) % 2, k = 1 + (late ? (.45 - b.fuse) * .5 : 0);
    this.shade(b.x, b.y, 5); const s = ANIM.bomb[1 + Math.floor(clock * 14) % 2]; g.save(); g.translate(b.x, b.y - 5 - up); if (b.fly > 0 || b.kicked) g.rotate(clock * 9 * (b.kicked ? Math.sign(b.vx || 1) * Math.min(1, Math.hypot(b.vx, b.vy) / 90) : 1)); g.scale(k, k); g.drawImage(blink ? this.whiteSheet : this.sheet, s[0], s[1], 16, 16, -9, -9, 16, 16); g.restore();
  }
  drawBow(f) {
    const { g } = this, aim = f.state === 'aim', a = aim ? f.a : f.face > 0 ? .35 : Math.PI - .35, pull = aim ? ease(1 - f.t / (TIMES.aim * .7)) * 3 : 0;
    g.save(); g.translate(f.x + Math.cos(a) * 6, f.y - 7 + Math.sin(a) * 6); g.rotate(a); put(g, TILE[aim ? 'weapon_bow_2' : 'weapon_bow'], -7, -13); if (aim) { g.rotate(Math.PI / 2); put(g, TILE.weapon_arrow, -3.5, -14 + pull); } g.restore();
  }
  /** Death: the body is thrown back, flattens and falls apart in strips */
  drawFallen({ foe: f, dx, dy, t }) {
    const { g } = this, s = f.kind === 'mimic' ? ANIM.chest_mimic_open[2] : (ANIM[ART[f.kind] + '_hit'] || ANIM[ART[f.kind] + '_idle'])[0], fly = ease(t / .35), gone = clamp((t - .3) / .5, 0, 1), x = f.x + dx * fly * 14, y = f.y + dy * fly * 8 - Math.sin(Math.min(1, t / .3) * Math.PI) * 7;
    this.shade(x, f.y + dy * fly * 8, 6 * (1 - gone)); g.save(); g.translate(x, y); g.rotate(clamp(t / .3, 0, 1) * 1.45 * (dx < 0 ? -1 : 1)); if (f.face < 0) g.scale(-1, 1); g.globalAlpha = 1 - gone;
    const from = t < .1 ? this.whiteSheet : this.sheet; for (let r = 0; r < s[3]; r += 2) for (let c = 0; c < s[2]; c += 4) { const k = ((r * 7 + c * 13) % 11) / 11; g.drawImage(from, s[0] + c, s[1] + r, 4, 2, -s[2] / 2 + c + gone * (k - .5) * 16, -s[3] + r - gone * k * 18, 4, 2); } g.restore();
  }

  drawLight(w) {
    const { light: L, clock, g } = this, { hall, hero } = w, found = hall.rune.opened && (!w.boss || w.open), heat = found ? 1 : w.heat, beat = Math.max(0, 1 - this.beat * 2.6), tint = COLD.map((c, i) => Math.round(c + (WARM[i] - c) * heat ** 1.3));
    const blocks = [...hall.things, ...hall.pillars].filter(throwsShadow), dim = w.state === 'dead' ? Math.max(0, 1 - (this.deadAge ?? 0) * 1.2) : 1;
    L.begin(found ? this.look.dark.map(c => c * .6 + 44) : this.look.dark.map(c => Math.round(c * (.75 + .25 * w.light))));
    const hx = OX + hero.x + hero.face * 7, hy = OY + hero.y - 5, r = (w.has('lamp') ? 104 : 72) + 14 * heat + beat * (4 + 9 * heat);
    if (dim > 0) L.add(hx, hy, r * dim, tint, .95 - .2 * heat, blocks, OX, OY);
    if (w.light > .02) for (const t of hall.torches) { const f = Math.sin(clock * 11 + t.x * 3) * .04 + Math.sin(clock * 23 + t.y) * .03; L.add(OX + t.x * T + 8, OY + t.y * T + 2, (40 + 34 * w.light) * (1 + f), this.look.torch, .72 + .2 * w.light, blocks, OX, OY); }
    L.add(OX + hall.fountain.x * T + 8, OY - 2, hall.spring && !hall.fountain.opened ? 56 : 30, hall.spring && !hall.fountain.opened ? [255, 170, 190] : hall.kind === 'fire' ? [255, 90, 60] : [90, 170, 235], .75); if (hall.kind === 'earth') L.add(OX + hall.goo * T + 8, OY - 2, 24, [120, 220, 80], .5);
    if (w.boss) this.lightBoss(w, L, OX, OY);
    this.cracks.forEach(([x, y], i) => { if (i % 9 === 0) L.add(OX + x, OY + y, 13, [255, 120, 50], .55 + .2 * Math.sin(clock * 1.7 + i)); });
    // The sky below, the shine of water, the fire under the floor
    for (let y = 0; y < hall.H; y++) for (let x = 0; x < hall.W; x++) { if (hall.pit[y][x]) L.add(OX + x * T + 8, OY + y * T + 8, 19, [205, 218, 255], .5); if (hall.pool[y][x] === 2 && (x + y) % (w.boss ? 4 : 2) === 1) L.add(OX + x * T + 8, OY + y * T + 8, 24, [90, 205, 220], .42); }
    hall.vents.forEach((v, i) => { const is = w.vent(v.group); if (is === 'burn' ? i % 2 === 0 : i % 2) L.add(OX + v.x * T + 8, OY + v.y * T + 4, is === 'burn' ? 46 : is === 'warn' ? 24 : 15, [255, 130, 56], is === 'burn' ? .85 : is === 'warn' ? .6 : .35); });
    for (const s of w.shots) if (s.kind !== 'star' && !(s.wait > 0)) L.add(OX + s.x, OY + s.y, s.kind === 'orb' ? 34 : 14, s.friend ? [160, 230, 255] : s.kind === 'orb' ? [150, 240, 90] : [255, 220, 180], .75);
    w.fires.forEach((a, i) => { if (i % 3 === 0) L.add(OX + a.x, OY + a.y - 4, 24 * clamp(a.t * 2, 0, 1), [255, 150, 70], .62); });
    for (const f of w.foes) if (!f.floats) L.add(OX + f.x, OY + f.y - 7, f.kind === 'ogre' ? 32 : 22, [150, 140, 175], .42); // A shape in the dark, never nothing
    for (const b of w.bombs) L.add(OX + b.x, OY + b.y - 8, 18, [255, 170, 90], .6); for (const f of w.foes) if (f.kind === 'shaman' && f.state === 'aim') L.add(OX + f.x, OY + f.y - 20, 30, [150, 240, 90], .8 * (1 - f.t / TIMES.cast));
    for (const q of this.rings) L.add(OX + q.x, OY + q.y, q.r * (q.boom ? 2.4 : 1.2), q.c, .95 * (1 - q.t / .45)); if (w.opening) L.add(OX + hall.doorX * T + 8, OY - 6, 20 + 50 * (1 - w.opening / TIMES.open), [226, 255, 170], .8); for (const s of w.spawns) L.add(OX + s.x, OY + s.y, 26, [176, 107, 255], .8);
    if (w.open) L.add(OX + hall.doorX * T + 8, OY - 6, 90 * ease(this.doorAge / .5), [226, 255, 170], .95, blocks, OX, OY);
    if (this.rays) L.add(OX + this.rays.x, OY + this.rays.y - 14, 95 * ease(this.rays.t * 2) * clamp(2.4 - this.rays.t, 0, 1), [215, 255, 140], .9);
    L.over(g);
    // A little bloom on top, so flames look hot and the lantern colour can be read at a glance
    g.save(); g.globalCompositeOperation = 'lighter'; const bloom = (x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    if (dim > 0) { bloom(hx, hy - 2, 13 + beat * 5, tint, (.42 - .14 * heat) * dim); bloom(hx, hy, r * .8, tint, .08 + .05 * heat); if (!found && beat > 0) { g.strokeStyle = `rgba(${tint},${beat * (.12 + .4 * this.pingHeat)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(OX + hero.x, OY + hero.y, 8 + (1 - beat) * 30, (8 + (1 - beat) * 30) * .55, 0, 0, 7); g.stroke(); } }
    if (w.light > .02) for (const t of hall.torches) bloom(OX + t.x * T + 8, OY + t.y * T - 4, 17, this.look.cold ? [160, 80, 255] : [255, 150, 60], .42);
    // Dust drifts through the light
    for (const m of this.motes) { const x = (m.x + clock * m.s) % VW, y = m.y + Math.sin(clock * .5 + m.p) * 6, d = Math.hypot(x - hx, y - hy); if (d < r) { g.fillStyle = `rgba(${tint},${.4 * (1 - d / r)})`; g.fillRect(x, y, .75, .75); } }
    g.restore();
  }

  /** Warnings and words stay readable in the dark, so they are painted after the light */
  drawSigns(w) {
    const { g, clock } = this, { hero, hall } = w;
    if (w.elements.has('air') && w.windIs !== 'calm') this.drawWind(w); if (w.boss) this.drawBossSigns(w);
    for (const q of this.rings) { const k = ease(q.t / .4), a = 1 - q.t / .45; g.strokeStyle = `rgba(${q.c},${a})`; g.lineWidth = (q.boom ? 5 : 2) * a; g.beginPath(); g.arc(q.x, q.y, q.r * k, 0, 7); g.stroke(); if (q.boom) { g.fillStyle = `rgba(255,240,200,${.8 * a * a})`; g.beginPath(); g.arc(q.x, q.y, Math.min(q.r, 27) * k * .8, 0, 7); g.fill(); } }
    // The circle is exactly as wide as the blast, so it can be trusted
    for (const b of w.bombs) { const fly = b.fly > 0, x = fly ? b.tx : b.x, y = fly ? b.ty : b.y, k = fly ? 0 : clamp(1 - b.fuse / TIMES.fuse, 0, 1); g.fillStyle = `rgba(${b.kicked ? '255,215,106' : '255,90,80'},${.1 + .2 * k})`; g.beginPath(); g.arc(x, y, BLAST * (fly ? 1 : .15 + .85 * k), 0, 7); g.fill(); g.strokeStyle = b.kicked ? '#ffd76a' : '#ff6a5e'; g.lineWidth = .8; g.setLineDash([4, 3]); g.lineDashOffset = -clock * 12; g.beginPath(); g.arc(x, y, BLAST, 0, 7); g.stroke(); g.setLineDash([]); }
    for (const s of w.shots) if (s.kind === 'orb') this.drawOrb(s);
    for (const f of w.foes) {
      if (f.state === 'stun') for (let i = 0; i < 3; i++) { const a = clock * 6 + i * 2.094, top = { ogre: 33, bomber: 17, mimic: 17 }[f.kind] || 26; g.fillStyle = i ? '#ffd76a' : '#fff3c4'; g.fillRect(f.x + Math.cos(a) * 8 - 1, f.y - top + Math.sin(a) * 2.5 - 1, 2, 2); }
      if (f.kind === 'ogre') { if (f.state === 'wind') { this.drawLane(w, f); this.mark(f.x, f.y - 44); } continue; }
      if (f.kind === 'shaman' || f.kind === 'bomber') continue;
      if (f.state === 'aim') { let l = 14; while (l < 240 && !w.stops(f.x + Math.cos(f.a) * l, f.y - 7 + Math.sin(f.a) * l)) l += 3; const sure = f.t < TIMES.lock; g.strokeStyle = sure ? '#ff6a5e' : '#ff6a5e90'; g.lineWidth = sure ? 1.5 : .75; g.setLineDash(sure ? [] : [3, 3]); g.lineDashOffset = -clock * 20; g.beginPath(); g.moveTo(f.x + Math.cos(f.a) * 14, f.y - 7 + Math.sin(f.a) * 14); g.lineTo(f.x + Math.cos(f.a) * l, f.y - 7 + Math.sin(f.a) * l); g.stroke(); g.setLineDash([]); }
      if (f.state === 'wind') { const k = 1 - f.t / TIMES.wind; g.save(); g.translate(f.x, f.y - 4); g.rotate(Math.atan2(f.dy, f.dx)); const q = g.createLinearGradient(4, 0, 44, 0); q.addColorStop(0, `rgba(255,90,80,${.2 + .4 * k})`); q.addColorStop(1, 'rgba(255,90,80,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(4, -4); g.lineTo(42, -9); g.lineTo(42, 9); g.lineTo(4, 4); g.fill(); g.restore(); this.mark(f.x, f.y - 34); }
    }
    // What the powers show
    if (w.state === 'play') {
      if (w.has('mirror') && hero.mirror <= 0) { g.strokeStyle = '#9fe3ffb0'; g.lineWidth = .9; for (let i = 0; i < 3; i++) { const a = clock * 1.6 + i * 2.094; g.beginPath(); g.arc(hero.x, hero.y - 9, 14, a, a + 1.25); g.stroke(); } }
      if (w.has('echo') && !hall.rune.opened) { const a = Math.atan2(hall.rune.y * T + 8 - hero.y + 9, hall.rune.x * T + 8 - hero.x); for (let i = 0; i < 3; i++) { const d = 17 + i * 3.5 + Math.sin(clock * 5) * 1.5; g.fillStyle = ['#8fcf4a', '#b9ec6d', '#d9ff8a'][i]; const s = 1.4 + i * .5; g.fillRect(hero.x + Math.cos(a) * d - s / 2, hero.y - 9 + Math.sin(a) * d - s / 2, s, s); } }
      if (w.has('sense')) for (const t of hall.things) if (t.mimic) { const x = t.x * T, y = t.y * T; g.fillStyle = Math.sin(clock * 4) > -.4 ? '#ff6a5e' : '#8c2338'; g.fillRect(x + 4, y + 4, 2, 2); g.fillRect(x + 10, y + 4, 2, 2); }
    }
    for (const s of w.shots) if (!s.kind) { g.save(); g.translate(s.x, s.y); g.rotate(s.a + Math.PI / 2); put(g, TILE.weapon_arrow, -3.5, -10); g.restore(); }
    if (hero.target && w.state === 'play' && !w.rising) { const t = hero.target, x = t.x * T, y = t.y * T; g.strokeStyle = '#f1e6d2'; g.lineWidth = 1; for (const [a, b, u, v] of [[0, 0, 1, 1], [16, 0, -1, 1], [0, 16, 1, -1], [16, 16, -1, -1]]) { g.beginPath(); g.moveTo(x + a + u * 4, y + b); g.lineTo(x + a, y + b); g.lineTo(x + a, y + b + v * 4); g.stroke(); } if (hero.search > 0) { g.fillStyle = '#1c0d10'; g.fillRect(x - 1, y - 13, 18, 4);  g.fillStyle = '#ffb14a'; g.fillRect(x, y - 12, 16 * hero.search, 2); } }
    if (this.rays && w.state === 'play') this.drawFound(w);
    g.font = '12px "Jersey 15", monospace'; g.textAlign = 'center'; g.lineJoin = 'round';
    for (const s of this.words) { const m = g.measureText(s.text).width / 2 + 3, x = clamp(s.x, m - OX, VW - OX - m), y = Math.max(s.y, 36 - OY); g.globalAlpha = clamp(s.t * 3, 0, 1); g.strokeStyle = '#0b0709'; g.lineWidth = 3; g.strokeText(s.text, x, y); g.fillStyle = s.c; g.fillText(s.text, x, y); } g.globalAlpha = 1;
  }
  drawWind(w) {
    const { g, clock } = this, blow = w.windIs === 'blow', n = this.calm ? 12 : blow ? 46 : 16; g.save(); g.translate(-OX, -OY); for (let i = 0; i < n; i++) { const speed = (blow ? 250 : 80) + (i * 37) % 90, l = blow ? 16 + i % 4 * 8 : 9, way = (i * 97 + clock * speed) % (VW + 80) - 40, x = w.windTo > 0 ? way : VW - way, y = 44 + (i * 61) % (VH - 52) + Math.sin(clock * 3 + i) * 3; g.fillStyle = `rgba(225,234,255,${blow ? .34 : .2})`; g.fillRect(x, y, l, i % 3 ? .75 : 1.25); }
    // A plain arrow, so nobody has to guess the direction
    const a = blow ? 1 : .55 + .45 * Math.sin(clock * 14), x = VW / 2, y = 34; g.fillStyle = `rgba(225,234,255,${a})`; g.strokeStyle = `rgba(11,7,9,${a})`; g.lineWidth = 2; const d = w.windTo; for (const k of blow ? [-9, 0, 9] : [0]) { g.beginPath(); g.moveTo(x + k * d - 4 * d, y - 5); g.lineTo(x + k * d + 3 * d, y); g.lineTo(x + k * d - 4 * d, y + 5); g.lineTo(x + k * d - 1.5 * d, y); g.closePath(); g.stroke(); g.fill(); } g.restore();
  }
  /** A warning stays on the screen even when its owner is outside */
  mark(x, y) { const { g } = this; x = clamp(x, 5 - OX, VW - 5 - OX); y = clamp(y, 24 - OY, VH - 14 - OY); g.fillStyle = '#1c0d10'; g.fillRect(x - 2, y, 4, 10); g.fillStyle = '#ff6a5e'; g.fillRect(x - 1, y + 1, 2, 5); g.fillRect(x - 1, y + 7, 2, 2); }
  /** Where the ogre is going to run, up to the wall that stops it */
  drawLane(w, f) {
    const { g, clock } = this, k = 1 - f.t / TIMES.heave, sure = f.t < TIMES.lock; let l = 12; const at = d => w.at(f.x + f.dx * d, f.y - 3 + f.dy * d); while (l < 198 && !(at(l) && !w.breaks(at(l)))) l += 3;
    g.save(); g.translate(f.x, f.y - 3); g.rotate(Math.atan2(f.dy, f.dx)); g.fillStyle = `rgba(255,90,80,${sure ? .34 : .1 + .14 * k})`; g.fillRect(8, -11, l - 8, 22); g.fillStyle = sure ? '#ff6a5e' : '#ff6a5e80'; for (let d = 14 + clock * 30 % 14; d < l - 5; d += 14) { g.beginPath(); g.moveTo(d, -5); g.lineTo(d + 5, 0); g.lineTo(d, 5); g.lineTo(d + 2, 0); g.fill(); } g.restore();
  }
  drawOrb(s) {
    const { g, clock } = this, a = s.friend ? [160, 230, 255] : [160, 240, 90], b = Math.sin(clock * 16) * .7, q = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 11 + b); q.addColorStop(0, `rgba(${a},.85)`); q.addColorStop(.45, `rgba(${a},.35)`); q.addColorStop(1, `rgba(${a},0)`); g.fillStyle = q; g.fillRect(s.x - 13, s.y - 13, 26, 26);
    for (let i = 1; i < 6; i++) { const d = i * 3.4, w = Math.sin(clock * 14 - i) * 1.6; g.fillStyle = `rgba(${a},${.7 - i * .12})`; const z = 4 - i * .55; g.fillRect(s.x - Math.cos(s.a) * d - Math.sin(s.a) * w - z / 2, s.y - Math.sin(s.a) * d + Math.cos(s.a) * w - z / 2, z, z); }
    g.fillStyle = '#1f3a16'; g.beginPath(); g.arc(s.x, s.y, 4.6, 0, 7); g.fill(); g.fillStyle = `rgb(${a})`; g.beginPath(); g.arc(s.x, s.y, 3.7, 0, 7); g.fill(); g.fillStyle = '#fbffe8'; g.fillRect(s.x - 2, s.y - 2, 2, 2);
  }
  /** The rune rises out of its hiding place in a wheel of light, then follows the hero */
  drawFound(w) {
    const { g, clock, rays: r } = this, rise = ease(r.t / .7), go = clamp((r.t - .9) / .45, 0, 1), k = go * go, hx = w.hero.x, hy = w.hero.y - 34 + Math.sin(clock * 4) * 1.5, x = r.x + (hx - r.x) * k, y = r.y - 22 * rise + (hy - (r.y - 22)) * k;
    const power = clamp(1.7 - r.t, 0, 1); if (power > 0) { g.save(); g.translate(x, y); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 10; i++) { const a = clock * .8 + i * Math.PI / 5, l = (i % 2 ? 26 : 40) * rise; g.fillStyle = `rgba(215,255,140,${.2 * power})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - .12) * l, Math.sin(a - .12) * l); g.lineTo(Math.cos(a + .12) * l, Math.sin(a + .12) * l); g.fill(); } g.restore(); }
    drawRune(g, x, y, .5 + .5 * Math.sin(clock * 6));
  }
}
Object.assign(Painter.prototype, BOSS);
