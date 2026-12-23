// The rules of the game. Knows nothing about the screen or the speakers: it reports what happened through world.events.
import { T, LOW, makeHall, makeThrone, makeRandom } from './hall.js';
import { Wizard } from './boss.js';
import { fusionsOf } from './powers.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const KINDS = {
  knight: { hp: 2, speed: 36 }, archer: { hp: 1, speed: 30 }, mimic: { hp: 2, speed: 50 }, imp: { hp: 1, speed: 44 },
  bomber: { hp: 1, speed: 34 }, ogre: { hp: 3, speed: 24 }, shaman: { hp: 1, speed: 26 },
  wizard: { hp: 3, speed: 0 }, shade: { hp: 1, speed: 0 },
};
export const TIMES = { search: .6, pillar: .4, aim: .92, lock: .26, wind: .55, lunge: .2, dash: .17, reload: .75, spawn: .9, runeRise: 1.1, open: 3.4, lift: .55, fly: .55, fuse: .85, heave: .85, charge: 1.1, cast: .95 };
export const BLAST = 27;
/** Seconds of each beat of the halls. Everything warns before it hurts. */
export const BEAT = { calm: 5.5, warnWind: 1, wind: 1.7, low: 7, warnTide: 1.2, high: 4, turn: .6, vents: 4.4, warnVent: .85, burn: .95 };

// Every new enemy gets a hall to introduce itself. After that the halls are filled by weight.
const FIRST = [['knight', 'archer'], ['bomber', 'archer', 'knight'], ['ogre', 'archer', 'bomber'], ['shaman', 'knight', 'archer', 'knight']];
const WEIGHT = { knight: 2, archer: 2, imp: 1, bomber: 2, ogre: 3, shaman: 3 };
export const newcomer = round => [null, 'bomber', 'ogre', 'shaman'][round] || null;
const known = round => ['knight', 'archer', 'imp', ...['bomber', 'ogre', 'shaman'].slice(0, round)];
function squad(random, round, { crowd, spring }) {
  const usual = usually(random, round); if (spring) return usual.slice(0, Math.ceil(usual.length / 2)); if (!crowd) return usual;
  return [...usual, ...Array.from({ length: 2 }, () => random.pick(known(round).filter(k => k !== 'archer')))];
}
function usually(random, round) {
  if (FIRST[round]) return FIRST[round];
  const out = []; let left = 9 + 2.5 * (round - 3); while (left > 0 && out.length < 10) { const k = random.pick(known(round).filter(k => WEIGHT[k] <= left + 1 && out.filter(o => o === k).length < (k === 'archer' ? 2 : 2 + (round > 5)))); if (!k) break; out.push(k); left -= WEIGHT[k]; }
  return out;
}

export class World {
  /** round is the number of halls behind the hero; powers are the ones picked on the way. */
  constructor(seed, { hp = 3, max = 3, round = 0, powers = [], phoenix = true, kind = 'earth', crowd = false, spring = false, again = 0 } = {}) {
    const final = kind === 'wizard'; this.random = makeRandom(seed); this.hall = final ? makeThrone(this.random) : makeHall(this.random, round, { kind, spring }); this.elements = new Set([kind]); this.boss = null; this.round = round; this.crowd = crowd;
    this.powers = new Set([...powers, ...fusionsOf(powers)]); this.phoenix = phoenix;
    this.events = []; this.foes = []; this.shots = []; this.bombs = []; this.fires = []; this.spawns = [];
    this.time = 0; this.light = 1; this.lightSeconds = this.has('lamp') ? 100 : 70; this.nextSpawn = 13; this.heat = 0; this.freeze = 0; this.kills = 0;
    this.windIs = 'calm'; this.windT = 3.5; this.windTo = this.random.pick([-1, 1]); this.tideIs = 'low'; this.tideT = 5; this.tide = 0; this.ventIs = [];
    this.reach = ([130, 125, 115, 105, 95][round] || 90) * (1 + (this.hall.W * this.hall.H - 120) / 400); // How far away the lantern feels the rune
    this.state = 'play'; // play, left, dead
    this.open = false; this.rising = 0; this.opening = 0;
    const { start } = this.hall;
    this.hero = { x: start.x * T + 8, y: start.y * T + 13, hp, max, face: 1, dx: 0, dy: -1, walk: 0, moving: false, dash: 0, dashes: this.mostDashes, reload: 0, safe: 0, hurt: 0, search: 0, target: null, ping: .6, stepAt: 0, mirror: 0, flash: 2, ember: 0, ground: null };
    this.flow();
    if (final) this.boss = new Wizard(this, again); else for (const kind of squad(this.random, round, { crowd, spring })) this.foes.push(this.makeFoe(kind, this.freeTile(5.5)));
  }

  has(power) { return this.powers.has(power); }
  get mostDashes() { return this.has('twin') ? 2 : 1; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // ---------- space ----------
  /** Everything the rune can hide in. The wizard hides it only in the things he brings himself. */
  get hides() { const { things, pillars } = this.hall; return this.boss ? things : [...things, ...pillars]; }
  centre(t) { return { x: t.x * T + 8, y: t.y * T + 8 }; }
  tileOf(e) { return { x: clamp(Math.floor(e.x / T), 0, this.hall.W - 1), y: clamp(Math.floor((e.y - 3) / T), 0, this.hall.H - 1) }; }
  at(x, y) { const { W, H, solid } = this.hall; return x < 0 || y < 0 || x >= W * T || y >= H * T ? 'wall' : solid[Math.floor(y / T)][Math.floor(x / T)]; }
  blocked(x, y) { return !!(this.at(x - 4, y - 6) || this.at(x + 4, y - 6) || this.at(x - 4, y) || this.at(x + 4, y)); }
  stops(x, y) { const t = this.at(x, y); return t === 'wall' || (!!t && !LOW.has(t.kind)); }
  tile(grid, x, y) { return grid[Math.floor((y - 3) / T)]?.[Math.floor(x / T)]; }
  /** Really over a pit, not only near its edge */
  over(e) { const { pit } = this.hall; return !e.floats && [[-3, -2], [3, -2], [-3, 2], [3, 2]].every(([a, b]) => this.tile(pit, e.x + a, e.y + b)); }
  wet(x, y) { const p = this.tile(this.hall.pool, x, y); return p === 2 || (p === 1 && this.tide > .5); }
  /** idle, warn or burn, for one group of vents */
  vent(group) { const t = (this.time + group * 1.35) % BEAT.vents, left = BEAT.vents - t; return left < BEAT.burn ? 'burn' : left < BEAT.burn + BEAT.warnVent ? 'warn' : 'idle'; }
  /** careful: does not step into a pit or onto a vent that is about to burn */
  shuns(e, x, y) { const { pit, hot } = this.hall; if (this.tile(pit, x, y) && !this.tile(pit, e.x, e.y)) return true; const v = this.tile(hot, x, y); return !!v && v !== this.tile(hot, e.x, e.y) && this.vent(v.group) !== 'idle'; }
  move(e, dx, dy, careful = false) { const x = e.x, y = e.y; if (!this.blocked(x + dx, y) && !(careful && this.shuns(e, x + dx, y))) e.x += dx; if (!this.blocked(e.x, y + dy) && !(careful && this.shuns(e, e.x, y + dy))) e.y += dy; return Math.hypot(e.x - x, e.y - y); }
  sees(a, b) { const n = Math.ceil(dist(a, b) / 4); for (let i = 1; i < n; i++) if (this.stops(a.x + (b.x - a.x) * i / n, a.y - 4 + (b.y - a.y) * i / n)) return false; return true; }

  /** Steps to the hero from every tile. All chasers share it. */
  flow() {
    const { W, H, solid, pit } = this.hall, f = Array.from({ length: H }, () => Array(W).fill(99)), s = this.tileOf(this.hero), q = [[s.x, s.y]]; f[s.y][s.x] = 0;
    for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < W && b < H && !solid[b][a] && !pit[b][a] && f[b][a] === 99) { f[b][a] = f[y][x] + 1; q.push([a, b]); } }
    this.field = f;
  }
  freeTile(tilesAway) {
    const { W, H, solid, pit, hot } = this.hall, spots = [];
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) { const p = { x: x * T + 8, y: y * T + 13 }; if (!solid[y][x] && !pit[y][x] && !hot[y][x] && dist(p, this.hero) > tilesAway * T) spots.push(p); }
    return this.random.pick(spots);
  }

  // ---------- one step ----------
  update(dt, input) {
    if (this.state !== 'play') return;
    if ((this.freeze -= dt) > 0) return; // A blink of stillness makes a hit feel heavy
    this.time += dt;
    this.updateHall(dt, input);
    this.updateHero(dt, input);
    if (this.rising && (this.rising -= dt) <= 0) this.alarm();
    else if (this.opening && (this.opening -= dt) <= 0) { this.opening = 0; this.open = true; this.emit('door'); }
    this.updateLantern(dt);
    if (this.boss) { this.boss.update(dt); this.arrive(dt); } else this.updateDark(dt);
    if (this.time > 1.8 && !this.rising) for (const f of [...this.foes]) if (this.state === 'play') this.think(f, dt); // A moment to look around first
    this.keepApart(dt);
    this.updateShots(dt); this.updateBombs(dt); this.updateFires(dt);
    this.foes = this.foes.filter(f => f.hp > 0);
    if (this.open && Math.abs(this.hero.x - (this.hall.doorX * T + 8)) < 12 && this.hero.y < 10) { this.state = 'left'; this.emit('left'); }
  }

  // ---------- what the hall itself does ----------
  updateHall(dt, input) {
    const { hero: h, hall } = this;
    if (this.elements.has('air')) {
      if ((this.windT -= dt) <= 0) { const next = { calm: 'warn', warn: 'blow', blow: 'calm' }[this.windIs]; this.windIs = next; this.windT = { calm: BEAT.calm, warn: BEAT.warnWind, blow: BEAT.wind }[next]; if (next === 'warn') this.windTo = this.random.pick([-1, 1]); if (next !== 'calm') this.emit(next === 'warn' ? 'gustWarn' : 'gust', { to: this.windTo }); }
      if (this.windIs === 'blow') { // Whoever searches holds on to something
        const d = this.windTo * dt; if (h.dash <= 0 && !(input.use && h.target) && !this.rising) this.move(h, d * 34, 0); for (const f of this.foes) if (f.state !== 'charge' && !f.floats) this.move(f, d * 20, 0, f.state === 'walk');
        for (const s of this.shots) s.x += d * 42; for (const b of this.bombs) if (b.fly <= 0) b.vx += d * 150; for (const a of this.fires) a.x += d * 14;
      }
    }
    if (this.elements.has('water')) {
      if ((this.tideT -= dt) <= 0) { const next = { low: 'warn', warn: 'high', high: 'low' }[this.tideIs]; this.tideIs = next; this.tideT = { low: BEAT.low, warn: BEAT.warnTide, high: BEAT.high }[next]; this.emit({ low: 'ebb', warn: 'tideWarn', high: 'tide' }[next]); }
      this.tide = clamp(this.tide + (this.tideIs === 'high' ? 1 : -1) * dt / BEAT.turn, 0, 1);
      for (const b of this.bombs) if (b.fly <= 0 && this.wet(b.x, b.y)) { b.gone = true; this.emit('douse', { x: b.x, y: b.y }); } this.bombs = this.bombs.filter(b => !b.gone); this.fires = this.fires.filter(a => !this.wet(a.x, a.y));
    }
    if (hall.vents.length) {
      for (const group of new Set(hall.vents.map(v => v.group))) { const is = this.vent(group); if (is !== this.ventIs[group]) { this.ventIs[group] = is; if (is !== 'idle' && this.time > .1) { const own = hall.vents.filter(v => v.group === group), c = this.centre(own[own.length >> 1]); this.emit(is === 'warn' ? 'ventWarn' : 'vent', { ...c, group }); } } }
      const burning = e => { const v = this.tile(hall.hot, e.x, e.y); return v && this.vent(v.group) === 'burn'; };
      if (burning(h)) this.hitHero(0, 0, 'vent'); for (const f of this.foes) if (f.burn <= 0 && f.hp > 0 && burning(f)) { f.burn = 1; this.hitFoe(f, 0, 0); } for (const b of this.bombs) if (b.fly <= 0 && burning(b)) b.fuse = 0;
    }
    for (const b of this.bombs) if (b.fly <= 0 && this.over(b)) { b.gone = true; this.emit('drop', { x: b.x, y: b.y }); } this.bombs = this.bombs.filter(b => !b.gone);
    for (const f of this.foes) if (f.hp > 0 && this.over(f)) { f.hp = 0; this.reward(); this.emit('foeFall', { x: f.x, y: f.y, foe: f }); }
    if (h.dash <= 0) {
      if (this.over(h)) { this.emit('fall', { x: h.x, y: h.y, face: h.face }); Object.assign(h, h.ground, { search: 0 }); this.freeze = .3; if (h.safe > 0) h.safe = Math.max(h.safe, .8); else this.hitHero(0, 0, 'pit'); }
      else if (![[-6, -4], [6, -4], [-6, 5], [6, 5]].some(([a, b]) => this.tile(hall.pit, h.x + a, h.y + b))) h.ground = { x: h.x, y: h.y };
    }
  }

  updateHero(dt, { x, y, use }) {
    const h = this.hero; h.safe -= dt; h.hurt -= dt; h.mirror -= dt; h.moving = false;
    if (h.dash > 0) this.dashOn(h, dt);
    else if (x || y) {
      const speed = 66 * (this.wet(h.x, h.y) ? .62 : 1) * dt, went = this.move(h, x * speed, y * speed); h.walk += went; h.moving = went > 0; h.dx = x; h.dy = y; if (Math.abs(x) > .2) h.face = Math.sign(x);
      if (h.walk - h.stepAt > 17) { h.stepAt = h.walk; this.emit('step', { x: h.x, y: h.y, wet: this.wet(h.x, h.y) }); }
    }
    if ((h.reload -= dt) <= 0) h.dashes = this.mostDashes;
    if (this.has('flash') && (h.flash -= dt) <= 0 && this.time > 1.8 && !this.rising && this.foes.some(f => dist(f, h) < 64)) { h.flash = 5; this.emit('flash', { x: h.x, y: h.y }); for (const f of this.foes) if (dist(f, h) < 72) this.stun(f, 1.2); }
    this.flow();
    // The thing you face wins over the one that is merely closer
    h.target = null; let best = 99;
    for (const t of this.hall.spring ? [...this.hides, this.hall.fountain] : this.hides) if (!t.opened) { const c = this.centre(t), ux = c.x - h.x, uy = c.y - h.y + 4, d = Math.hypot(ux, uy); if (d > 21) continue; const v = d - 7 * (ux * h.dx + uy * h.dy) / (d || 1); if (v < best) { best = v; h.target = t; } }
    if (use && h.target && h.dash <= 0 && !x && !y) {
      if (!h.search) this.emit('rustle', this.centre(h.target));
      h.search += dt / (h.target.kind === 'pillar' ? TIMES.pillar : TIMES.search) * (this.has('hands') ? 2 : 1); if (h.search >= 1) { h.search = 0; this.openThing(h.target); }
    } else h.search = 0;
  }
  dash({ x, y }) {
    const h = this.hero; if (this.state !== 'play' || h.dash > 0 || h.dashes < 1) return;
    if (x || y) { h.dx = x; h.dy = y; } const d = Math.hypot(h.dx, h.dy) || 1; h.dx /= d; h.dy /= d; if (Math.abs(h.dx) > .2) h.face = Math.sign(h.dx);
    h.dash = TIMES.dash; h.dashes--; h.reload = TIMES.reload; h.search = 0; h.ember = 0; this.emit('dash', { x: h.x, y: h.y });
  }
  /** A dash also kicks bombs, leaves fire and turns shots around, if the hero can do that */
  dashOn(h, dt) {
    h.dash -= dt; const went = this.move(h, h.dx * 235 * dt, h.dy * 235 * dt);
    for (const b of this.bombs) if (b.fly <= .12 && !b.kicked && dist(b, h) < 13) { b.kicked = true; b.fly = 0; b.vx = h.dx * 210; b.vy = h.dy * 210; b.fuse = Math.max(b.fuse, .7); this.emit('kick', { x: b.x, y: b.y }); }
    if (this.has('edge')) for (const s of this.shots) if (!s.friend && Math.hypot(s.x - h.x, s.y - h.y + 7) < 17) this.reflect(s);
    for (const s of this.shots) if (s.kind === 'star' && !s.friend && Math.hypot(s.x - h.x, s.y - h.y + 7) < 21) this.reflect(s);
    if (this.has('trail') && (h.ember -= went) <= 0) { h.ember = 7; this.burn(h.x, h.y); }
    if (h.dash <= 0 && this.has('storm')) { this.ring(h.x, h.y, 15, 7); this.emit('storm', { x: h.x, y: h.y }); }
  }
  burn(x, y, t = 1.7) { if (this.fires.length < 70 && !this.wet(x, y) && !this.tile(this.hall.pit, x, y) && this.at(x, y - 3) !== 'wall') this.fires.push({ x, y, t: t + this.random.next() * .3 }); }
  ring(x, y, r, n) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.burn(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.2); } }

  /** The lantern warms up near the rune and beats faster. */
  updateLantern(dt) {
    // Once the shield is down the lantern looks for the wizard himself, so his shadows cannot fool it
    const { rune } = this.hall, h = this.hero, prey = !rune.opened ? this.centre(rune) : this.boss?.open ? this.boss.me : null; this.heat = prey ? clamp(1 - (dist(prey, h) - 14) / this.reach, 0, 1) : 0;
    if (prey && (h.ping -= dt) <= 0) { h.ping = 1.5 - 1.25 * this.heat; this.emit('ping', { heat: this.heat }); }
  }
  /** The torches burn down. In the dark more company arrives. */
  updateDark(dt) {
    if (!this.hall.rune.opened) {
      const before = this.light; this.light = Math.max(0, this.light - dt / this.lightSeconds); if (before > 0 && !this.light) this.emit('dark');
      if ((this.nextSpawn -= dt) <= 0) { this.nextSpawn = this.light > 0 ? 14 : 3.5; if (this.foes.length < Math.min(10, 5 + this.round)) this.summon(4); }
    }
    this.arrive(dt);
  }
  arrive(dt) { for (const s of this.spawns) if ((s.t -= dt) <= 0) this.foes.push(this.makeFoe(s.kind, s)); this.spawns = this.spawns.filter(s => s.t > 0); }

  summon(tilesAway, kind = null) { const s = { kind: kind || this.random.pick(known(this.round)), ...this.freeTile(tilesAway), t: TIMES.spawn }; this.spawns.push(s); this.emit('appear', s); }
  /** The rune is out: the hall wakes up while the heavy door grinds open */
  alarm() { this.rising = 0; this.opening = TIMES.open; this.emit('alarm'); for (let i = 0; i < Math.min(4, 1 + (this.round >> 1)); i++) this.summon(4.5); }

  /** byForce: broken by a bomb or an ogre, not searched by the hero */
  openThing(t, byForce = false) {
    const c = this.centre(t), { hall, hero } = this; t.opened = true; t.openedAt = this.time;
    if (t === hall.fountain) { hero.hp = Math.min(hero.max, hero.hp + 2); this.emit('drink', c); return; }
    if (t.kind !== 'chest' && t.kind !== 'pillar') { hall.solid[t.y][t.x] = null; hall.things.splice(hall.things.indexOf(t), 1); } // Everything but a chest and a pillar breaks
    this.emit('open', { ...c, thing: t, rune: t === hall.rune });
    if (!byForce && this.has('shock')) this.wave(c);
    if (t === hall.rune && this.boss) { this.boss.found(c); return; }
    if (t === hall.rune) { this.rising = TIMES.runeRise; this.light = 1; this.spawns = []; this.shots = []; this.bombs = []; this.emit('rune', c); return; }
    if (t.mimic) { hall.solid[t.y][t.x] = null; hall.things.splice(hall.things.indexOf(t), 1); const f = this.makeFoe('mimic', { x: c.x, y: c.y + 5 }); f.state = 'rest'; f.t = .6; this.foes.push(f); this.emit('mimic', c); return; }
    if (!byForce && hero.hp < hero.max && this.random.next() < .14) { hero.hp++; this.emit('heal', c); return; }
    if (byForce || hall.rune.opened || this.boss) { if (this.boss && !byForce) this.emit('empty', { ...c, light: 0 }); return; }
    if (this.has('sense') || t.kind === 'pillar') this.emit('empty', { ...c, light: 0 }); else { this.light = Math.max(0, this.light - .05); this.emit('empty', { ...c, light: .05 }); }
  }
  wave(c) {
    const hot = this.has('blast'); this.emit(hot ? 'blast' : 'shock', c); if (hot) this.ring(c.x, c.y + 4, 19, 8);
    for (const f of this.foes) { const d = dist(f, c); if (d > 60) continue; const dx = (f.x - c.x) / (d || 1), dy = (f.y - c.y) / (d || 1); if (hot) this.hitFoe(f, dx, dy); if (f.hp > 0) { this.stun(f, 1.2); f.kx = dx * 210; f.ky = dy * 210; } }
  }

  // ---------- fighting ----------
  makeFoe(kind, at) { const k = KINDS[kind]; return { kind, x: at.x, y: at.y, hp: k.hp, speed: k.speed * (1 + Math.min(.25, this.round * .035)), state: 'walk', t: this.random.between(.3, 1.2), face: 1, walk: 0, moving: false, dx: 1, dy: 0, a: 0, side: 0, wait: 1.2, kx: 0, ky: 0, safe: 0, hurt: 0, burn: 0 }; }
  stun(f, t) { if (f.hp <= 0 || f.floats) return; f.state = 'stun'; f.t = t; this.emit('stun', { x: f.x, y: f.y, foe: f }); }
  /** A fallen enemy feeds the torches a little */
  reward() { this.kills++; if (!this.hall.rune.opened) this.light = Math.min(1, this.light + .1); }
  hitFoe(f, dx, dy, n = 1) {
    if (f.floats) { if (f.hp > 0) this.boss.struck(f, dx, dy); return; }
    if (f.hp <= 0 || f.safe > 0) return;
    f.hp -= n; f.safe = .25; f.hurt = .25; f.kx = dx * 130; f.ky = dy * 130; this.freeze = .05; this.emit(f.hp > 0 ? 'foeHurt' : 'die', { x: f.x, y: f.y, foe: f, dx, dy });
    if (f.hp <= 0) this.reward(); else if (f.state !== 'charge') { f.state = 'walk'; f.t = .5; f.wait = Math.max(f.wait, .6); }
  }
  hitHero(dx, dy, by) {
    const h = this.hero; if (h.safe > 0 || h.dash > 0 || this.rising > 0 || this.state !== 'play') return false;
    h.hp--; h.safe = 1.8; h.hurt = .35; h.search = 0; this.freeze = .09; this.move(h, dx * 6, dy * 6); this.hurtBy = by; this.emit('heroHurt', { x: h.x, y: h.y, dx, dy, by });
    if (h.hp <= 0 && this.has('phoenix') && this.phoenix) { this.phoenix = false; h.hp = 1; h.safe = 2.6; this.ring(h.x, h.y, 14, 7); this.ring(h.x, h.y, 28, 12); this.emit('phoenix', { x: h.x, y: h.y }); for (const f of this.foes) if (dist(f, h) < 70) this.stun(f, 1.5); }
    if (h.hp <= 0) { this.state = 'dead'; this.emit('dead', { x: h.x, y: h.y }); }
    return true;
  }
  think(f, dt) {
    if (f.floats) return; // The wizard thinks for himself, see boss.js
    const { hero } = this; f.safe -= dt; f.hurt -= dt; f.t -= dt; f.wait -= dt; f.burn -= dt; f.moving = false;
    if (f.kx || f.ky) { this.move(f, f.kx * dt, f.ky * dt); const k = Math.exp(-9 * dt); f.kx *= k; f.ky *= k; if (Math.abs(f.kx) + Math.abs(f.ky) < 6) f.kx = f.ky = 0; }
    const d = dist(f, hero), a = Math.atan2(hero.y - f.y, hero.x - f.x), look = () => { f.face = Math.sign(hero.x - f.x) || 1; };
    if (f.state === 'stun') { if (f.t <= 0) { f.state = 'walk'; f.t = .3; } return; }
    if (f.kind === 'ogre') return this.thinkOgre(f, dt, d, a, look);
    if (f.kind === 'bomber' || f.kind === 'shaman') return this.thinkThrower(f, dt, d, a, look);
    if (f.kind === 'archer') {
      if (f.state === 'aim') {
        if (f.t > TIMES.lock) { f.a = a; look(); }
        if (f.t <= 0) { this.shots.push({ x: f.x + Math.cos(f.a) * 9, y: f.y - 7 + Math.sin(f.a) * 9, a: f.a, from: f, life: 4 }); this.emit('bowShot', { x: f.x, y: f.y }); f.state = 'walk'; f.wait = this.random.between(1.9, 2.8); }
        return;
      }
      if (f.wait <= 0 && d < 150 && this.sees(f, hero)) { f.state = 'aim'; f.t = TIMES.aim; f.a = a; look(); this.emit('bowDraw', { x: f.x, y: f.y }); return; }
      if (d < 48) this.step(f, -Math.cos(a), -Math.sin(a), dt); else if (d > 90 || !this.sees(f, hero)) this.chase(f, dt); else this.stroll(f, a, dt);
      return;
    }
    // Everybody else runs up, winds up and lunges. The lunge hurts whoever stands in the way.
    if (f.state === 'wind') { if (f.t <= 0) { f.state = 'lunge'; f.t = TIMES.lunge; this.emit('swing', { x: f.x, y: f.y, foe: f }); } return; }
    if (f.state === 'lunge') {
      this.move(f, f.dx * 190 * dt, f.dy * 190 * dt); if (dist(f, hero) < 11) this.hitHero(f.dx, f.dy, f.kind);
      for (const o of this.foes) if (o !== f && dist(f, o) < 12) this.hitFoe(o, f.dx, f.dy);
      if (f.t <= 0) { f.state = 'rest'; f.t = 1.4; } return;
    }
    if (f.state === 'rest') { if (f.t <= 0) f.state = 'walk'; return; }
    if (d < 27 && this.sees(f, hero)) { f.state = 'wind'; f.t = TIMES.wind; f.dx = Math.cos(a); f.dy = Math.sin(a); look(); this.emit('wind', { x: f.x, y: f.y, foe: f }); return; }
    this.chase(f, dt);
  }
  stroll(f, a, dt) { this.step(f, -Math.sin(a) * f.side, Math.cos(a) * f.side, dt); if (f.t <= 0) { f.side = this.random.pick([-1, 0, 1]) * .6; f.t = this.random.between(.6, 1.4); } }
  /** Bomber and shaman stay away and send something after the hero. Both can be made to hit their friends. */
  thinkThrower(f, dt, d, a, look) {
    const bomber = f.kind === 'bomber';
    if (f.state === 'aim') {
      look(); if (f.t > 0) return; f.state = 'walk';
      if (bomber) { f.wait = this.random.between(2.4, 3.4); this.throwBomb(f); }
      else { f.wait = this.random.between(3.4, 4.6); this.shots.push({ kind: 'orb', x: f.x + f.face * 6, y: f.y - 14, a, from: f, life: 5.5, age: 0 }); this.emit('orb', { x: f.x, y: f.y }); }
      return;
    }
    if (f.wait <= 0 && d < (bomber ? 125 : 170) && (bomber || this.shots.filter(s => s.kind === 'orb').length < 2)) { f.state = 'aim'; f.t = bomber ? TIMES.lift : TIMES.cast; look(); this.emit(bomber ? 'lift' : 'cast', { x: f.x, y: f.y }); return; }
    if (d < (bomber ? 52 : 74)) this.step(f, -Math.cos(a), -Math.sin(a), dt); else if (d > (bomber ? 95 : 125)) this.chase(f, dt); else this.stroll(f, a, dt);
  }
  /** The ogre picks a line and runs. Crates and friends do not stop it, a wall does, and that hurts. */
  thinkOgre(f, dt, d, a, look) {
    if (f.state === 'wind') { if (f.t > TIMES.lock) { f.dx = Math.cos(a); f.dy = Math.sin(a); look(); } if (f.t <= 0) { f.state = 'charge'; f.t = TIMES.charge; this.emit('charge', { x: f.x, y: f.y }); } return; }
    if (f.state === 'rest') { if (f.t <= 0) f.state = 'walk'; return; }
    if (f.state === 'charge') {
      for (const [x, y] of [[f.x + f.dx * 11, f.y - 3 + f.dy * 9], [f.x + f.dx * 9 - f.dy * 5, f.y - 3 + f.dy * 9 + f.dx * 5], [f.x + f.dx * 9 + f.dy * 5, f.y - 3 + f.dy * 9 - f.dx * 5]]) { const t = this.at(x, y); if (this.breaks(t)) this.openThing(t, true); }
      const want = 180 * dt, went = this.move(f, f.dx * want, f.dy * want); f.walk += went; f.moving = true;
      if (dist(f, this.hero) < 14) this.hitHero(f.dx, f.dy, 'ogre');
      for (const o of this.foes) if (o !== f && dist(f, o) < 15) this.hitFoe(o, f.dx, f.dy, 2);
      if (went < want * .5) { this.emit('crash', { x: f.x + f.dx * 9, y: f.y + f.dy * 6 }); this.hitFoe(f, -f.dx * .5, -f.dy * .5); if (f.hp > 0) this.stun(f, 2); f.wait = 1.4; }
      else if (f.t <= 0) { f.state = 'rest'; f.t = 1; f.wait = 1.8; }
      return;
    }
    if (f.wait <= 0 && d < 135 && this.sees(f, this.hero)) { f.state = 'wind'; f.t = TIMES.heave; f.dx = Math.cos(a); f.dy = Math.sin(a); look(); this.emit('roar', { x: f.x, y: f.y }); return; }
    this.chase(f, dt);
  }
  step(f, x, y, dt) { if (!x && !y) return; const speed = f.speed * (this.wet(f.x, f.y) ? .62 : 1) * dt, went = this.move(f, x * speed, y * speed, true); f.walk += went; f.moving = went > 0; if (Math.abs(x) > .2) f.face = Math.sign(x); }
  chase(f, dt) {
    const t = this.tileOf(f), here = this.field[t.y][t.x]; let next = null;
    for (const [a, b] of [[t.x + 1, t.y], [t.x - 1, t.y], [t.x, t.y + 1], [t.x, t.y - 1]]) if (this.field[b]?.[a] < (next ? next.v : here)) next = { v: this.field[b][a], x: a * T + 8, y: b * T + 12 };
    const to = here <= 1 || !next ? this.hero : next, d = Math.hypot(to.x - f.x, to.y - f.y) || 1; this.step(f, (to.x - f.x) / d, (to.y - f.y) / d, dt);
  }
  keepApart(dt) { for (const a of this.foes) for (const b of this.foes) if (a !== b && a.state === 'walk') { const d = dist(a, b); if (d < 11) this.move(a, (a.x - b.x || .1) / (d || 1) * 20 * dt, (a.y - b.y) / (d || 1) * 20 * dt, true); } }
  /** Sends a shot back to whoever made it */
  reflect(s) {
    const prey = s.kind === 'star' ? this.boss.aimed(this.hero) : s.from?.hp > 0 ? s.from : [...this.foes].sort((a, b) => dist(a, s) - dist(b, s))[0]; s.friend = true; s.prey = prey; s.life = 3; s.age = 0;
    s.a = prey ? Math.atan2(prey.y - 7 - s.y, prey.x - s.x) : s.a + Math.PI; this.emit('reflect', { x: s.x, y: s.y });
  }
  updateShots(dt) {
    const h = this.hero;
    for (const s of this.shots) {
      if (s.life <= 0) continue; if (s.wait > 0) { s.wait -= dt; continue; } if (s.kind === 'star') { this.flyStar(s, dt); continue; }
      const orb = s.kind === 'orb', to = s.friend ? s.prey : h, speed = s.speed || (orb ? 62 : 165) * (s.friend ? 1.5 : 1); s.age = (s.age || 0) + dt;
      if (orb && to && s.age > .15) { const want = Math.atan2(to.y - 7 - s.y, to.x - s.x), turn = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a)); s.a += clamp(turn, -2.7 * dt, 2.7 * dt); }
      s.x += Math.cos(s.a) * speed * dt; s.y += Math.sin(s.a) * speed * dt; s.life -= dt; if (orb && s.life <= 0) this.emit('fizzle', { x: s.x, y: s.y });
      if (this.stops(s.x, s.y + (orb ? 5 : 0))) { s.life = 0; this.emit(orb ? 'fizzle' : 'arrowHit', { x: s.x, y: s.y }); continue; }
      if (!s.friend && Math.hypot(s.x - h.x, s.y - h.y + 7) < 8) {
        if (this.has('mirror') && h.mirror <= 0 && h.safe <= 0 && h.dash <= 0) { h.mirror = 6; this.reflect(s); } else if (this.hitHero(Math.cos(s.a), Math.sin(s.a), orb ? 'shaman' : s.kind === 'spark' ? 'wizard' : 'archer')) s.life = 0;
      }
      for (const f of this.foes) if ((f !== s.from || s.friend || (orb && s.age > .9)) && s.life > 0 && Math.hypot(s.x - f.x, s.y - f.y + 7) < 9) { this.hitFoe(f, Math.cos(s.a), Math.sin(s.a), orb ? 2 : 1); s.life = 0; if (orb) this.emit('fizzle', { x: s.x, y: s.y }); }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  /** The wizard's star passes over everything and never lets go. A dash into it sends it back, and it may come back again. */
  flyStar(s, dt) {
    const h = this.hero, to = s.friend ? s.prey : h, high = s.friend ? 26 : 7; s.age += dt; s.life -= dt;
    if (!to || (s.friend && to.hp <= 0) || s.life <= 0) { s.life = 0; this.emit('fizzle', { x: s.x, y: s.y }); return; }
    const want = Math.atan2(to.y - high - s.y, to.x - s.x), turn = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a)), most = (s.friend ? 14 : 2.6) * dt, speed = s.speed * (s.friend ? 2.3 : 1);
    s.a += clamp(turn, -most, most); s.x += Math.cos(s.a) * speed * dt; s.y += Math.sin(s.a) * speed * dt; const near = Math.hypot(to.x - s.x, to.y - high - s.y);
    if (!s.friend) { if (near < 10 && this.hitHero(Math.cos(s.a), Math.sin(s.a), 'star')) s.life = 0; return; }
    if (near > 11) return;
    if (to === this.boss.me && s.rally > 0) { s.rally--; s.friend = false; s.life = 10; s.speed *= 1.22; s.a = Math.atan2(h.y - s.y, h.x - s.x); this.emit('volley', { x: s.x, y: s.y }); return; }
    s.life = 0; this.hitFoe(to, Math.cos(s.a), Math.sin(s.a));
  }

  // ---------- bombs and fire ----------
  breaks(t) { return !!t && t !== 'wall' && !t.opened && (t.kind === 'crate' || LOW.has(t.kind)); }
  throwBomb(f) {
    const h = this.hero; let x = h.x + this.random.between(-9, 9), y = h.y + this.random.between(-7, 7); if (this.at(x, y - 3)) { x = h.x; y = h.y; }
    this.bombs.push({ x: f.x, y: f.y, fx: f.x, fy: f.y, tx: x, ty: y, fly: TIMES.fly, fuse: TIMES.fuse, vx: 0, vy: 0, kicked: false }); this.emit('throw', { x: f.x, y: f.y });
  }
  updateBombs(dt) {
    for (const b of this.bombs) {
      if (b.fly > 0) { b.fly -= dt; const k = 1 - Math.max(0, b.fly) / TIMES.fly; b.x = b.fx + (b.tx - b.fx) * k; b.y = b.fy + (b.ty - b.fy) * k; if (b.fly <= 0) this.emit('land', { x: b.x, y: b.y }); continue; }
      b.fuse -= dt;
      if (b.vx || b.vy) { const x = b.x + b.vx * dt, y = b.y + b.vy * dt; if (this.at(x, b.y - 3)) b.vx *= -.5; else b.x = x; if (this.at(b.x, y - 3)) b.vy *= -.5; else b.y = y; const k = Math.exp(-2.4 * dt); b.vx *= k; b.vy *= k; }
      if (b.kicked && this.foes.some(f => dist(f, b) < 12)) b.fuse = 0;
    }
    for (const b of this.bombs.filter(b => b.fly <= 0 && b.fuse <= 0)) { b.gone = true; this.explode(b); }
    this.bombs = this.bombs.filter(b => !b.gone);
  }
  /** Hurts everybody near it and breaks what is not a chest. It may even uncover the rune. A bomb the hero kicked spares the hero. */
  explode({ x, y, kicked }) {
    this.emit('boom', { x, y });
    for (const f of this.foes) { const d = dist(f, { x, y }); if (d < BLAST + 4) this.hitFoe(f, (f.x - x) / (d || 1), (f.y - y) / (d || 1), 2); }
    const h = this.hero, d = dist(h, { x, y }); if (d < BLAST && !kicked) this.hitHero((h.x - x) / (d || 1), (h.y - y) / (d || 1), 'bomber');
    for (const b of this.bombs) if (!b.gone && b.fly <= 0 && dist(b, { x, y }) < BLAST) b.fuse = Math.min(b.fuse, .08);
    if (this.state === 'play') for (const t of [...this.hall.things]) if (this.breaks(t) && dist(this.centre(t), { x, y }) < BLAST) this.openThing(t, true);
  }
  updateFires(dt) {
    for (const a of this.fires) { a.t -= dt; for (const f of this.foes) if (f.burn <= 0 && f.hp > 0 && dist(f, a) < 10) { f.burn = .9; this.hitFoe(f, 0, 0); } }
    this.fires = this.fires.filter(a => a.t > 0);
  }
}
