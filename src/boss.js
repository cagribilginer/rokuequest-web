// The wizard at the end of the dungeon. Three acts: fire, water, and a floor that falls into the sky.
// In every act he hides a rune. Found, it breaks his shield, and then his own magic can be sent back to him with a dash.
import { T, connected, crowded } from './hall.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const ACT = { enter: 2.6, hurt: 2.2, dying: 3.6, blink: .5, cast: .75, star: .85, lit: .55, crumble: 1.9 };
/** Places he floats at, in tiles, clear of the pillars. Nothing to search ever stands there. */
const PERCH = [[8, 3], [1, 5], [15, 5], [5, 4], [11, 4], [8, 6], [5, 8], [11, 8]];
/** The floor of the last act: a round platform with four bridges */
const FALL = [[5, 2], [6, 2], [7, 2], [9, 2], [10, 2], [11, 2], [5, 7], [6, 7], [7, 7], [9, 7], [10, 7], [11, 7], [4, 3], [4, 6], [12, 3], [12, 6], [1, 4], [15, 4]];
const ACTS = [
  { element: 'fire', attacks: ['cross', 'fan', 'sweep', 'fan'], pause: 1.75, foes: ['knight', 'archer'], most: 2, shades: 0, rally: 0, extra: 0 },
  { element: 'water', attacks: ['blocks', 'fan', 'checker', 'fan'], pause: 1.6, foes: ['bomber', 'knight'], most: 2, shades: 2, rally: 0, extra: 1 },
  { element: 'air', attacks: ['checker', 'spiral', 'sweep', 'fan', 'cross'], pause: 1.45, foes: ['ogre', 'imp'], most: 2, shades: 0, rally: 2, extra: 2 },
];

export class Wizard {
  /** again: how many times he was beaten before in this run. He gets quicker. */
  constructor(world, again = 0) {
    this.w = world; this.act = -1; this.haste = 1 + again * .15; this.t = ACT.enter; this.cast = null; this.flares = []; this.falling = []; this.turn = 0; this.help = 9; this.open = false;
    this.me = this.figure('wizard', 0); this.me.state = 'enter'; world.foes.push(this.me);
  }
  figure(kind, perch) { const f = this.w.makeFoe(kind, { x: PERCH[perch][0] * T + 8, y: PERCH[perch][1] * T + 12 }); f.floats = true; f.perch = perch; f.blink = 0; f.next = null; f.state = 'float'; return f; }
  get shades() { return this.w.foes.filter(f => f.kind === 'shade' && f.hp > 0); }
  get plan() { return ACTS[clamp(this.act, 0, 2)]; }
  say(type, data = {}) { this.w.emit(type, { x: this.me.x, y: this.me.y, ...data }); }

  update(dt) {
    const { w, me } = this; this.t -= dt; this.updateFlares(dt); this.updateFloor(dt);
    for (const f of [me, ...this.shades]) {
      f.safe -= dt; f.hurt -= dt; f.t -= dt; if (me.state !== 'dying') f.face = Math.sign(w.hero.x - f.x) || 1;
      if (f.blink > 0) { const half = f.blink > ACT.blink / 2; f.blink -= dt; if (half && f.blink <= ACT.blink / 2) { f.perch = f.next; f.x = PERCH[f.perch][0] * T + 8; f.y = PERCH[f.perch][1] * T + 12; this.say('blinkIn', { x: f.x, y: f.y }); } }
    }
    if (me.state === 'enter') { if (this.t <= 0) this.begin(0); return; }
    if (me.state === 'hurt') { if (this.t <= 0) this.begin(this.act + 1); return; }
    if (me.state === 'dying') { if (this.t <= 0) this.end(); return; }
    if (me.state === 'gone') return;
    if (this.cast) { if (this.t <= 0) { const c = this.cast; this.cast = null; this.release(c); } return; }
    if (me.state === 'shield') {
      if ((this.help -= dt) <= 0) { this.help = 8.5; if (w.foes.filter(f => !f.floats).length + w.spawns.length < this.plan.most) w.summon(4.5, w.random.pick(this.plan.foes)); }
      if (this.t <= 0) { this.turn++; if (this.turn % 3 === 0) { this.blinkAll(); this.t = 1; } else this.wave(this.plan.attacks[(this.turn - 1 - Math.floor(this.turn / 3)) % this.plan.attacks.length]); }
    } else if (this.t <= 0 && !w.shots.some(s => s.kind === 'star')) { // Shield down: one star after another
      if (this.turn++ % 2) { this.blinkAll(); this.t = .9; } else this.prepare('star', w.random.pick([me, ...this.shades]), ACT.star);
    }
  }

  // ---------- the acts ----------
  begin(act) {
    const { w, me } = this, { hall } = w; this.act = act; this.turn = 0; this.t = 2; this.help = 9; this.open = false; me.state = 'shield'; this.plan.element === 'fire' || w.elements.delete('fire'); w.elements.add(this.plan.element);
    if (act === 1) { // The middle sinks, high tide takes nearly everything
      for (let y = 1; y < hall.H - 1; y++) for (let x = 1; x < hall.W - 1; x++) { const middle = Math.hypot((x - 8) / 1.45, y - 4.5); hall.pool[y][x] = middle < 2.3 ? 2 : middle < 4 ? 1 : 0; }
      w.tideIs = 'low'; w.tideT = 4;
    }
    if (act === 2) { w.elements.delete('water'); w.tide = 0; for (const row of hall.pool) row.fill(0); this.falling = FALL.map(([x, y], i) => ({ x, y, t: ACT.crumble + (i % 5) * .11 })); w.windIs = 'calm'; w.windT = 6; this.t = 3; }
    this.say('act', { act }); this.hide(); for (const kind of this.plan.foes) w.summon(5, kind);
  }
  /** Clears the hall and puts out new things to search. One of them holds the rune. */
  hide() {
    const { w } = this, { hall, random, hero } = w, falls = hall.pit.map(r => [...r]); for (const f of this.falling) falls[f.y][f.x] = true; this.clear();
    const spots = []; for (let y = 0; y < hall.H; y++) for (let x = 0; x < hall.W; x++) if (!hall.solid[y][x] && !falls[y][x] && !crowded(hall.pillars, x, y) && Math.abs(x - hall.doorX) + y > 2 && !PERCH.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 1) && [hero, ...w.foes.filter(f => !f.floats)].every(e => dist(e, w.centre({ x, y })) > 30)) spots.push([x, y]);
    const kinds = ['chest', 'crate', 'chest', 'crate', 'flask', 'chest', 'crate'].slice(0, 5 + this.plan.extra), out = [];
    for (let tries = 0; out.length < kinds.length && tries < 300; tries++) { const [x, y] = random.pick(spots); if (hall.solid[y][x] || out.some(o => Math.hypot(o.x - x, o.y - y) < 3)) continue; const o = { kind: kinds[out.length], x, y, opened: false, look: random.int(0, 3), shiver: 0, came: w.time }; hall.solid[y][x] = o; if (connected(hall.solid, hall.W, hall.H, falls)) { out.push(o); hall.things.push(o); w.emit('comes', w.centre(o)); } else hall.solid[y][x] = null; }
    const far = out.filter(o => dist(w.centre(o), hero) > 70); hall.rune = random.pick(far.length ? far : out);
  }
  clear() { const { hall } = this.w; for (const o of hall.things) { hall.solid[o.y][o.x] = null; this.w.emit('goes', this.w.centre(o)); } hall.things.length = 0; }

  /** The rune was found: it breaks the shield */
  found(c) {
    const { w, me } = this; me.state = 'bare'; this.open = true; this.cast = null; this.flares = []; this.turn = 0; this.t = 1.9; w.shots = []; w.spawns = []; me.hurt = .4;
    this.say('shieldDown', { from: c, act: this.act });
    const free = PERCH.map((_, i) => i).filter(i => i !== me.perch && i !== me.next).sort(() => w.random.next() - .5); for (let i = 0; i < this.plan.shades; i++) { const s = this.figure('shade', free[i]); s.blink = ACT.blink / 2; s.next = free[i]; w.foes.push(s); }
    if (this.plan.shades) { me.blink = ACT.blink; me.next = free[this.plan.shades]; }
  }
  /** Something of his own hit him */
  struck(f, dx, dy) {
    const { w, me } = this; if (!dx && !dy) return; // Burning floor does nothing to somebody who floats
    if (f.kind === 'shade') { f.hp = 0; w.emit('shade', { x: f.x, y: f.y, foe: f }); this.t = Math.max(this.t, 1); return; }
    if (!this.open) { if (f.safe <= 0 && me.state === 'shield') { f.safe = .4; this.say('shielded'); } return; }
    this.open = false; me.hp--; me.hurt = .6; this.cast = null; this.flares = []; w.freeze = .16; for (const s of w.shots) s.life = 0; w.bombs = []; w.fires = []; w.spawns = [];
    for (const o of w.foes) if (o !== me && o.hp > 0) { o.hp = 0; if (o.kind === 'shade') w.emit('shade', { x: o.x, y: o.y, foe: o }); else { w.kills++; w.emit('die', { x: o.x, y: o.y, foe: o, dx: Math.sign(o.x - me.x) || 1, dy: 0 }); } }
    this.say('bossHurt', { left: me.hp, dx, dy }); this.clear();
    if (me.hp > 0) { me.state = 'hurt'; this.t = ACT.hurt; if (w.hero.hp < w.hero.max) { w.hero.hp++; w.emit('heal', { x: w.hero.x, y: w.hero.y }); } }
    else { me.hp = 1; me.state = 'dying'; this.t = ACT.dying; w.elements.delete('air'); w.windIs = 'calm'; w.hero.safe = 99; w.kills++; }
  }
  end() { const { w, me } = this; me.state = 'gone'; me.hp = 0; w.open = true; w.emit('bossGone', { x: me.x, y: me.y }); w.emit('door'); }

  // ---------- attacks. Everything warns first. ----------
  blinkAll() {
    const { w } = this, taken = new Set(); for (const f of [this.me, ...this.shades]) { const from = PERCH.map((_, i) => i).filter(i => i !== f.perch && !taken.has(i) && Math.hypot(PERCH[i][0] * T + 8 - w.hero.x, PERCH[i][1] * T + 12 - w.hero.y) > 58); f.next = w.random.pick(from); taken.add(f.next); f.blink = ACT.blink; this.say('blink', { x: f.x, y: f.y }); }
  }
  prepare(kind, by, t = ACT.cast) { this.cast = { kind, by, all: t / this.haste }; this.t = this.cast.all; this.w.emit('bossCast', { x: by.x, y: by.y, kind }); }
  wave(kind) { if (kind === 'fan' || kind === 'spiral') this.prepare(kind, this.me); else { this.prepare('ground', this.me, .5); this.lay(kind); } }
  release({ kind, by }) {
    const { w } = this, h = w.hero, a = Math.atan2(h.y - by.y + 14, h.x - by.x), from = { x: by.x + by.face * 9, y: by.y - 24 }; this.t = this.plan.pause / this.haste;
    const spark = (angle, speed, wait = 0) => w.shots.push({ kind: 'spark', ...from, a: angle, from: by, life: 4.2, speed, wait, age: 0 });
    if (kind === 'fan') { const n = 3 + 2 * (this.act > 0); for (let i = 0; i < n; i++) spark(a + (i - (n - 1) / 2) * .3, 88); w.emit('fan', from); }
    if (kind === 'spiral') { const s = w.random.between(0, 6.3); for (let i = 0; i < 18; i++) spark(s + i * .62, 74, i * .07); w.emit('fan', from); }
    if (kind === 'star') { w.shots.push({ kind: 'star', x: from.x, y: from.y, a, from: by, life: 10, age: 0, speed: 74 * this.haste, rally: by === this.me ? this.plan.rally : 0 }); w.emit('star', from); this.t = 1.1; }
  }
  /** Marks tiles that are about to burn. A wet floor does not burn. */
  lay(kind) {
    const { w } = this, { hall, random } = w, me = w.tileOf(w.hero), warn = 1.05 / this.haste, mark = (x, y, t) => { if (x >= 0 && y >= 0 && x < hall.W && y < hall.H && !hall.solid[y][x] && !hall.pit[y][x]) this.flares.push({ x, y, t, all: t, lit: false }); };
    if (kind === 'cross') { for (let x = 0; x < hall.W; x++) mark(x, me.y, warn); for (let y = 0; y < hall.H; y++) if (y !== me.y) mark(me.x, y, warn); }
    if (kind === 'blocks') for (const [x, y] of [[me.x, me.y], [random.int(2, 14), random.int(2, 7)], [random.int(2, 14), random.int(2, 7)]]) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (!this.flares.some(f => f.x === x + a && f.y === y + b)) mark(x + a, y + b, warn);
    if (kind === 'checker') { const odd = (me.x + me.y) % 2; for (let y = 0; y < hall.H; y++) for (let x = 0; x < hall.W; x++) mark(x, y, (x + y) % 2 === odd ? warn : warn + .95); }
    if (kind === 'sweep') { const left = me.x > hall.W / 2, gap = clamp(me.y + random.pick([-2, 2]), 2, hall.H - 3); for (let x = 0; x < hall.W; x++) for (let y = 0; y < hall.H; y++) if (Math.abs(y - gap) > 1) mark(x, y, warn + (left ? x : hall.W - 1 - x) * .11); }
    w.emit('flareWarn', { x: w.hero.x, y: w.hero.y });
  }
  updateFlares(dt) {
    const { w } = this; let lit = null;
    for (const f of this.flares) { f.t -= dt; if (f.t <= 0 && !f.lit) { f.lit = true; if (w.wet(f.x * T + 8, f.y * T + 11)) { f.t = -9; w.emit('hiss', w.centre(f)); } else lit = f; } }
    if (lit) w.emit('flare', w.centre(lit)); this.flares = this.flares.filter(f => f.t > -ACT.lit); if (!this.flares.length) return;
    const burns = e => { const x = Math.floor(e.x / T), y = Math.floor((e.y - 3) / T); return this.flares.some(f => f.lit && f.t > -ACT.lit * .75 && f.x === x && f.y === y); };
    if (burns(w.hero)) w.hitHero(0, 0, 'flare'); for (const f of w.foes) if (!f.floats && f.burn <= 0 && f.hp > 0 && burns(f)) { f.burn = 1; w.hitFoe(f, 0, 0); }
  }
  updateFloor(dt) {
    const { w } = this, { hall } = w; if (!this.falling.length) return; for (const f of this.falling) if ((f.t -= dt) <= 0) { hall.pit[f.y][f.x] = true; w.emit('crumble', w.centre(f)); }
    this.falling = this.falling.filter(f => f.t > 0); const g = w.hero.ground; // Never back to a place that is no longer there
    if (g && [[-6, -4], [6, -4], [-6, 5], [6, 5]].some(([a, b]) => w.tile(hall.pit, g.x + a, g.y + b))) w.hero.ground = { x: 8 * T + 8, y: 5 * T + 6 };
  }
  /** Which wizard a star flies to when it is sent back: the one the dash points at */
  aimed(h) { const all = [this.me, ...this.shades], off = f => { const a = Math.atan2(f.y - 14 - h.y, f.x - h.x) - Math.atan2(h.dy, h.dx); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }; return all.sort((a, b) => off(a) - off(b))[0]; }
}
