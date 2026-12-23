import { readFileSync, readdirSync } from 'node:fs';
import { EN } from '../src/text.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHall, makeThrone, makeRandom, connected, hidden, crowded } from '../src/hall.js';
import { World, TIMES, BLAST } from '../src/world.js';
import { POWERS, FUSIONS, fusionsOf, completes, offer } from '../src/powers.js';
import { HALLS, EXTRAS, FLOORS, makeMap } from '../src/path.js';
import { play, descend, duel } from './bot.js';

const idle = { x: 0, y: 0, use: false }, run = (w, seconds, input = idle) => { for (let t = 0; t < seconds; t += 1 / 60) w.update(1 / 60, input); };

test('2000 halls can be walked and searched, and hide a rune', () => {
  for (let seed = 1; seed <= 2000; seed++) {
    const h = makeHall(makeRandom(seed));
    assert.ok(connected(h.solid, h.W, h.H), `hall ${seed}`); assert.ok(h.rune && !h.rune.mimic && [...h.things, ...h.pillars].includes(h.rune));
    assert.ok(h.things.length >= 8, `hall ${seed} has only ${h.things.length} things`); assert.ok(!h.solid[h.start.y][h.start.x] && !h.solid[0][h.doorX]);
  }
});
test('the same seed builds the same hall', () => { assert.deepEqual(makeHall(makeRandom(7)), makeHall(makeRandom(7))); });

test('a player who follows only the lantern gets out of most halls', () => {
  for (const round of [0, 2]) {
    const r = Array.from({ length: 150 }, (_, i) => play(new World(i + 1, { round }))), won = r.filter(x => x.state === 'left'), mean = f => won.reduce((s, x) => s + f(x), 0) / won.length;
    console.log(`round ${round}: out ${won.length}/150, ${mean(x => x.time).toFixed(1)} s, ${mean(x => x.hp).toFixed(1)} lives left, ${mean(x => x.kills).toFixed(1)} kills`);
    assert.ok(won.length > 105); assert.ok(r.every(x => x.time < 179));
  }
});
test('standing still is deadly, but not at once', () => {
  for (let s = 1; s < 20; s++) { const w = new World(s); let t = 0; while (w.state === 'play' && t < 90) { w.update(1 / 60, idle); t += 1 / 60; } assert.equal(w.state, 'dead'); assert.ok(t > 6, `dead after ${t.toFixed(1)} s`); }
});
test('the game runs the same at 30 and 144 frames per second', () => {
  const at = fps => { const w = new World(3); w.foes = []; for (let i = 0; i < fps; i++) w.update(1 / fps, { x: -1, y: 0, use: false }); return w.hero.x; };
  assert.ok(Math.abs(at(30) - at(144)) < 2.5);
});
test('a knight cuts down the archer who stands in the way', () => {
  const w = new World(5); w.hall.solid.forEach(r => r.fill(null)); Object.assign(w.hero, { x: 120, y: 80, safe: 99 });
  const knight = w.makeFoe('knight', { x: 90, y: 80 }), archer = w.makeFoe('archer', { x: 104, y: 80 }); Object.assign(knight, { state: 'wind', t: .1, dx: 1, dy: 0 }); w.foes = [knight, archer]; w.time = 2; run(w, .5);
  assert.equal(archer.hp, 0); assert.equal(w.kills, 1);
});
test('a dash goes through an arrow', () => {
  const shoot = dash => { const w = new World(5); w.hall.solid.forEach(r => r.fill(null)); Object.assign(w.hero, { x: 100, y: 80 }); w.foes = []; w.shots = [{ x: 80, y: 73, a: 0, from: null, life: 4 }]; if (dash) w.dash({ x: -1, y: 0 }); run(w, .3); return w.hero.hp; };
  assert.equal(shoot(false), 2); assert.equal(shoot(true), 3);
});
test('the rune opens the door, and the door leads out', () => {
  const w = new World(9); w.foes = []; w.openThing(w.hall.rune); assert.equal(w.open, false); run(w, 1.3); assert.equal(w.open, false); w.foes = []; w.spawns = []; run(w, 3.6); assert.equal(w.open, true);
  Object.assign(w.hero, { x: w.hall.doorX * 16 + 8, y: 9 }); run(w, .05); assert.equal(w.state, 'left');
});

/** An empty hall with the hero in it, so only the tested thing can happen */
const arena = (options, hero = { x: 120, y: 80 }) => { const w = new World(5, options); w.hall.solid.forEach(r => r.fill(null)); w.hall.things = [w.hall.rune]; Object.assign(w.hall.rune, { x: 14, y: 7 }); w.foes = []; w.time = 2; w.nextSpawn = 99; Object.assign(w.hero, hero); return w; };

test('halls of every kind and round can be walked and searched without a dash', () => {
  for (const kind of Object.keys(HALLS)) for (let round = 0; round < 10; round++) for (let seed = 1; seed <= 60; seed++) {
    const h = makeHall(makeRandom(seed * 31 + round), round, { kind }); assert.ok(connected(h.solid, h.W, h.H, h.pit), `${kind} ${round} ${seed}`); assert.ok(h.rune && !h.rune.mimic);
    for (const t of h.things) assert.ok(!h.pit[t.y][t.x] && !h.hot[t.y][t.x]); for (let y = h.H - 3; y < h.H; y++) for (let x = h.doorX - 1; x <= h.doorX + 1; x++) assert.ok(!h.pit[y][x] && !h.hot[y][x]);
  }
});
test('a dash kicks a bomb into its thrower', () => {
  const w = arena({ round: 1 }), bomber = w.makeFoe('bomber', { x: 60, y: 80 }); bomber.wait = 99; bomber.speed = 0; w.foes = [bomber];
  w.bombs = [{ x: 106, y: 80, fly: 0, fuse: .8, vx: 0, vy: 0, kicked: false }]; w.dash({ x: -1, y: 0 }); run(w, 1.2);
  assert.equal(bomber.hp <= 0, true); assert.equal(w.hero.hp, 3); assert.equal(w.kills, 1);
});
test('a bomb hurts exactly inside its circle and breaks crates, never chests', () => {
  const near = d => { const w = arena(); w.explode({ x: 120 + d, y: 80 }); return w.hero.hp; }; assert.equal(near(BLAST - 1), 2); assert.equal(near(BLAST + 1), 3);
  const w = arena({}, { x: 20, y: 120 }), crate = { kind: 'crate', x: 7, y: 3 }, chest = { kind: 'chest', x: 8, y: 3 }; for (const t of [crate, chest]) { w.hall.things.push(t); w.hall.solid[t.y][t.x] = t; } w.explode({ x: 128, y: 60 });
  assert.ok(crate.opened); assert.ok(!chest.opened);
});
test('an ogre runs down its friends, then hits the wall and is stunned', () => {
  const w = arena({ round: 2 }, { x: 180, y: 30 }), ogre = w.makeFoe('ogre', { x: 60, y: 80 }), archer = w.makeFoe('archer', { x: 30, y: 80 }); archer.speed = 0; archer.wait = 99; Object.assign(ogre, { state: 'charge', t: 1, dx: -1, dy: 0 }); w.foes = [ogre, archer]; run(w, .6);
  assert.ok(archer.hp <= 0); assert.equal(ogre.state, 'stun'); assert.equal(ogre.hp, 2);
});
test('the shaman\'s spell can be led into another enemy', () => {
  const w = arena({ round: 3 }), knight = w.makeFoe('knight', { x: 90, y: 80 }), shaman = w.makeFoe('shaman', { x: 40, y: 80 }); for (const f of [knight, shaman]) { f.state = 'stun'; f.t = 99; } w.foes = [knight, shaman];
  w.shots = [{ kind: 'orb', x: 50, y: 70, a: 0, from: shaman, life: 5.5, age: 0 }]; run(w, 1.5); assert.ok(knight.hp <= 0); assert.equal(w.hero.hp, 3);
});
test('the mirror sends one arrow back, the sharp mirror sends back everything a dash touches', () => {
  const shoot = (powers, dash) => { const w = arena({ powers }), archer = w.makeFoe('archer', { x: 60, y: 80 }); archer.state = 'stun'; archer.t = 99; w.foes = [archer]; w.shots = [{ x: 100, y: 73, a: 0, from: archer, life: 4 }]; if (dash) w.dash({ x: -1, y: 0 }); run(w, .8); return [w.hero.hp, archer.hp <= 0]; };
  assert.deepEqual(shoot([], false), [2, false]); assert.deepEqual(shoot(['mirror'], false), [3, true]); assert.deepEqual(shoot(['mirror', 'twin'], true), [3, true]);
});
test('fire burns enemies and not the hero', () => {
  const w = arena({ powers: ['trail'] }), knight = w.makeFoe('knight', { x: 140, y: 80 }); knight.state = 'stun'; knight.t = 99; w.foes = [knight]; w.dash({ x: 1, y: 0 }); run(w, .5); assert.equal(knight.hp, 1); assert.equal(w.hero.hp, 3);
});
test('two dashes, a flashing lantern, gunpowder and the phoenix do what their cards say', () => {
  let w = arena({ powers: ['twin'] }); w.dash({ x: 1, y: 0 }); run(w, .2); w.dash({ x: 1, y: 0 }); assert.ok(w.hero.dash > 0); assert.equal(w.hero.dashes, 0);
  w = arena({ powers: ['lamp', 'shock'] }); w.hero.flash = 0; w.foes = [w.makeFoe('ogre', { x: 160, y: 80 })]; run(w, .1); assert.equal(w.foes[0].state, 'stun');
  w = arena({ powers: ['trail', 'shock'] }); const k = w.makeFoe('knight', { x: 140, y: 80 }), t = { kind: 'crate', x: 7, y: 4 }; w.foes = [k]; w.hall.things.push(t); w.openThing(t); assert.equal(k.hp, 1); assert.equal(k.state, 'stun');
  w = arena({ powers: ['heart', 'trail'], hp: 1 }); w.hitHero(1, 0, 'knight'); assert.equal(w.state, 'play'); assert.equal(w.hero.hp, 1); assert.equal(w.phoenix, false); w.hero.safe = 0; w.hitHero(1, 0, 'knight'); assert.equal(w.state, 'dead');
});
test('cards never repeat, and offer a fusion whenever one is possible', () => {
  const random = makeRandom(4); for (let i = 0; i < 2000; i++) {
    const owned = Object.keys(POWERS).filter(() => random.next() < .4), cards = offer(random, owned, 4), can = Object.keys(POWERS).some(p => completes(p, owned).length);
    assert.equal(new Set(cards).size, cards.length); assert.ok(cards.every(c => c === 'heart' || !owned.includes(c))); assert.ok(cards.length >= 1); if (can) assert.ok(cards.some(c => completes(c, owned).length));
  }
  assert.deepEqual(offer(random, Object.keys(POWERS), 6), []); assert.equal(fusionsOf(Object.keys(POWERS)).length, Object.keys(FUSIONS).length);
});
test('a clumsy player gets some way down, and not for ever', () => {
  const runs = Array.from({ length: 24 }, (_, i) => descend(i + 1, { most: 8, react: .4, sloppy: .4 }).halls.filter(h => h.state === 'left').length), first = runs.filter(n => n > 0).length / 24, mean = runs.reduce((a, b) => a + b) / 24;
  console.log(`clumsy: ${Math.round(first * 100)}% leave the first hall, ${mean.toFixed(1)} halls on average`); assert.ok(first > .7); assert.ok(mean > 2.5 && mean < 7);
});

/** An empty hall of one kind with a chosen floor */
const ground = (kind, lay, options = {}) => { const w = new World(5, { kind, ...options }); w.hall.solid.forEach(r => r.fill(null)); for (const g of [w.hall.pit, w.hall.pool, w.hall.hot]) g.forEach(r => r.fill(g === w.hall.pit ? false : g === w.hall.pool ? 0 : null)); w.hall.vents.length = 0; w.hall.things = [w.hall.rune]; Object.assign(w.hall.rune, { x: w.hall.W - 1, y: w.hall.H - 1 }); w.foes = []; w.time = 2; w.nextSpawn = 99; w.windT = w.tideT = 99; Object.assign(w.hero, { x: 120, y: 80 }); lay(w.hall); return w; };
const hole = (...tiles) => h => { for (const [x, y] of tiles) h.pit[y][x] = true; };

test('walking into a pit costs a life and brings the hero back, a dash flies over', () => {
  const lay = hole([9, 4]); let w = ground('air', lay); run(w, .1); run(w, .8, { x: 1, y: 0, use: false }); assert.equal(w.hero.hp, 2); assert.equal(w.hurtBy, 'pit'); assert.ok(!w.over(w.hero));
  w = ground('air', lay); Object.assign(w.hero, { x: 138, y: 80 }); run(w, .05); w.dash({ x: 1, y: 0 }); run(w, .3); assert.equal(w.hero.hp, 3); assert.ok(w.hero.x > 160);
});
test('enemies walk around a pit, but a charge or a shove takes them down', () => {
  let w = ground('air', hole([5, 4])); const ogre = w.makeFoe('ogre', { x: 60, y: 80 }); Object.assign(ogre, { state: 'charge', t: 1, dx: 1, dy: 0 }); w.foes = [ogre]; w.hero.y = 20; run(w, .6); assert.equal(w.foes.length, 0); assert.equal(w.kills, 1);
  w = ground('air', hole([5, 3], [5, 4], [5, 5])); const imp = w.makeFoe('imp', { x: 60, y: 80 }); w.foes = [imp]; w.hero.safe = 99; for (let i = 0; i < 300; i++) { w.update(1 / 60, idle); assert.ok(!w.over(imp)); } assert.equal(w.kills, 0);
});
test('the wind pushes the idle, not the one who holds on', () => {
  const blow = input => { const w = ground('air', () => {}); w.windIs = 'blow'; w.windTo = 1; w.windT = 1; if (input.use) { w.hall.things.push({ kind: 'chest', x: 7, y: 3 }); w.hall.solid[3][7] = w.hall.things.at(-1); Object.assign(w.hero, { x: 120, y: 74, dx: 0, dy: -1 }); w.update(1 / 60, idle); } const x = w.hero.x; run(w, .4, input); return w.hero.x - x; }; assert.ok(blow(idle) > 10); assert.ok(Math.abs(blow({ ...idle, use: true })) < 1);
});
test('water slows, puts out bombs and fire, and rises with the tide', () => {
  const lay = h => { h.pool.forEach(r => r.fill(2)); }, walk = l => { const w = ground('water', l), x = w.hero.x; run(w, .5, { x: -1, y: 0, use: false }); return x - w.hero.x; }; assert.ok(walk(lay) < walk(() => {}) * .7);
  let w = ground('water', lay); w.bombs = [{ x: 110, y: 80, fly: 0, fuse: .5, vx: 0, vy: 0 }]; w.burn(60, 60); run(w, .6); assert.equal(w.hero.hp, 3); assert.equal(w.bombs.length + w.fires.length, 0);
  w = ground('water', h => h.pool.forEach(r => r.fill(1))); assert.ok(!w.wet(120, 80)); w.tideIs = 'warn'; w.tideT = .1; run(w, 1); assert.ok(w.wet(120, 80)); run(w, 5); assert.ok(!w.wet(120, 80));
});
test('a vent warns, then burns hero and enemies alike', () => {
  const w = ground('fire', h => { h.vents.push(h.hot[4][7] = { x: 7, y: 4, group: 0 }, h.hot[4][3] = { x: 3, y: 4, group: 0 }); }); const k = w.makeFoe('knight', { x: 56, y: 78 }); k.state = 'stun'; k.t = 99; w.foes = [k]; Object.assign(w.hero, { x: 120, y: 78 });
  let warned = 0; while (w.vent(0) !== 'burn') { if (w.vent(0) === 'warn') warned += 1 / 60; assert.equal(w.hero.hp, 3); w.update(1 / 60, idle); } assert.ok(warned > .7); run(w, .2); assert.equal(w.hero.hp, 2); assert.equal(k.hp, 1);
});
test('the healing spring gives two lives, once', () => {
  const w = new World(8, { kind: 'water', spring: true, hp: 1, round: 4 }), f = w.hall.fountain; w.foes = []; w.nextSpawn = 99; Object.assign(w.hero, { x: f.x * 16 + 8, y: 23, dx: 0, dy: -1 }); run(w, .9, { ...idle, use: true }); assert.equal(w.hero.hp, 3); assert.ok(f.opened); w.hero.hp = 1; run(w, .9, { ...idle, use: true }); assert.equal(w.hero.hp, 1);
});
test('every map can be walked to the end, always offers something different and holds both extras', () => {
  let single = 0, total = 0; for (let s = 1; s <= 600; s++) {
    const map = makeMap(makeRandom(s), s % 2 === 0); assert.equal(map.length, FLOORS); const met = new Set(map[0]);
    map.forEach((row, f) => { assert.ok(row.length <= 3 && row.length > 0); assert.equal(new Set(row.map(n => n.kind)).size, row.length); for (const n of row) { assert.ok(met.has(n), `map ${s} floor ${f}`); if (f < FLOORS - 1) { assert.ok(n.next.length > 0); total++; if (n.next.length < 2) single++; for (const i of n.next) { const m = map[f + 1][i]; assert.ok(Math.abs(m.lane - n.lane) < 2); met.add(m); for (const o of row) if (o.lane < n.lane) for (const j of o.next) assert.ok(map[f + 1][j].lane <= m.lane, 'crossing ways'); } } } });
    // Never two floors in a row without a choice
    map.forEach((row, f) => { if (f < FLOORS - 2) for (const n of row) if (n.next.length === 1) assert.ok(map[f + 1][n.next[0]].next.length > 1, `map ${s} floor ${f}: no choice twice`); });
    const extras = map.flat().map(n => n.extra); assert.ok(extras.includes('spring') && extras.includes('crowd'), `map ${s} lacks an extra`);
  } console.log(`doors with one way out: ${Math.round(single / total * 100)}%`);
});

// ---------- the wizard ----------
const throne = (seed = 3, options = {}) => { const w = new World(seed, { kind: 'wizard', round: 6, ...options }); w.hero.safe = 1e9; return w; };
const until = (w, test, most = 40) => { for (let i = 0; i < most * 60; i++) { if (test()) return true; w.update(1 / 60, idle); } return false; };
/** Finds the rune and hits him, without playing for it */
const strikeDown = w => { if (!w.boss.open) w.openThing(w.hall.rune); w.hitFoe(w.boss.me, 1, 0); };

test('every act hides one rune that can be reached, away from the falling floor', () => {
  for (let seed = 1; seed <= 60; seed++) { const w = throne(seed); for (let act = 0; act < 3; act++) {
    assert.ok(until(w, () => w.boss.act === act), `seed ${seed} act ${act}`); const falls = w.hall.pit.map(r => [...r]); for (const f of w.boss.falling) falls[f.y][f.x] = true;
    assert.ok(connected(w.hall.solid, w.hall.W, w.hall.H, falls), `seed ${seed} act ${act} is cut off`); assert.ok(w.hall.things.length >= 5 && w.hall.things.includes(w.hall.rune) && !w.hall.rune.opened); for (const t of w.hall.things) assert.ok(!falls[t.y][t.x]);
    assert.ok(!w.blocked(w.hero.x, w.hero.y)); for (const f of w.foes) if (!f.floats) assert.ok(!w.blocked(f.x, f.y)); strikeDown(w); } }
});
test('the shield holds against everything until the rune is found', () => {
  const w = throne(); until(w, () => w.boss.act === 0); const { me } = w.boss; w.hitFoe(me, 1, 0, 2); w.explode({ x: me.x, y: me.y, kicked: true }); w.stun(me, 2); assert.equal(me.hp, 3); assert.equal(me.state, 'shield'); w.openThing(w.hall.rune); w.hitFoe(me, 0, 0); assert.equal(me.hp, 3, 'fire on the floor does not reach him'); w.hitFoe(me, 1, 0); assert.equal(me.hp, 2);
});
test('a dash sends his star back, without a dash it hurts', () => {
  const meet = dash => { const w = throne(); until(w, () => w.boss.act === 0); w.openThing(w.hall.rune); w.foes = w.foes.filter(f => f.floats); assert.ok(until(w, () => w.shots.some(s => s.kind === 'star' && Math.hypot(s.x - w.hero.x, s.y - w.hero.y + 7) < 22))); w.hero.safe = 0; if (dash) w.dash({ x: w.boss.me.x - w.hero.x, y: w.boss.me.y - 14 - w.hero.y }); until(w, () => !w.shots.length, 3); return w; };
  const hit = meet(true); assert.equal(hit.boss.me.hp, 2); assert.equal(hit.hero.hp, 3); const missed = meet(false); assert.equal(missed.boss.me.hp, 3); assert.equal(missed.hero.hp, 2); assert.equal(missed.hurtBy, 'star');
});
test('in the second act two shadows stand beside him, a star follows the dash', () => {
  const w = throne(5); until(w, () => w.boss.act === 0); strikeDown(w); until(w, () => w.boss.act === 1); w.openThing(w.hall.rune); assert.equal(w.boss.shades.length, 2); until(w, () => w.boss.me.blink <= 0);
  const [shade] = w.boss.shades; w.hero.dx = shade.x - w.hero.x; w.hero.dy = shade.y - 14 - w.hero.y; assert.equal(w.boss.aimed(w.hero), shade); w.hitFoe(shade, 1, 0); assert.equal(w.boss.me.hp, 2); w.update(1 / 60, idle); assert.equal(w.boss.shades.length, 1); strikeDown(w); w.update(1, idle); assert.equal(w.boss.shades.length, 0);
});
test('the last act: the floor falls, nobody is left over a hole, the star comes back twice', () => {
  const w = throne(7); for (let act = 0; act < 2; act++) { until(w, () => w.boss.act === act); strikeDown(w); } until(w, () => w.boss.act === 2); w.hero.safe = 0; Object.assign(w.hero, { x: 7 * 16 + 8, y: 2 * 16 + 12, ground: { x: 7 * 16 + 8, y: 2 * 16 + 12 } }); w.foes = w.foes.filter(f => f.floats); w.spawns = []; until(w, () => !w.boss.falling.length, 4); run(w, .5);
  assert.ok(w.hall.pit.flat().filter(Boolean).length >= 18); assert.ok(!w.over(w.hero)); assert.ok(w.hero.hp < 3); w.hero.safe = 1e9; w.openThing(w.hall.rune); let back = 0; for (let i = 0; i < 3600 && w.boss.open; i++) { w.update(1 / 60, idle); back += w.events.splice(0).filter(e => e.type === 'volley').length; const s = w.shots.find(s => s.kind === 'star' && !s.friend); if (s && w.hero.dash <= 0 && Math.hypot(s.x - w.hero.x, s.y - w.hero.y + 7) < 20) { w.hero.dashes = 1; const { x, y } = w.hero; w.dash({ x: 0, y: -1 }); w.update(1 / 60, idle); Object.assign(w.hero, { x, y }); w.hero.dash = 0; } }
  assert.equal(back, 2); assert.equal(w.boss.me.state, 'dying'); assert.ok(until(w, () => w.open, 5)); assert.equal(w.foes.length, 0); Object.assign(w.hero, { x: 8 * 16 + 8, y: 9 }); w.update(1 / 60, idle); assert.equal(w.state, 'left');
});
test('everything he lays on the floor can be escaped on foot', () => {
  for (const kind of ['cross', 'blocks', 'checker', 'sweep']) for (let seed = 1; seed <= 40; seed++) { const w = throne(seed); until(w, () => w.boss.act === 0); w.boss.flares = []; w.boss.t = 99; w.boss.cast = null; w.foes = w.foes.filter(f => f.floats); w.spawns = []; w.boss.lay(kind);
    // Tile by tile with a little time for each step: is there a way to never stand in the fire?
    const { W, H, solid } = w.hall, step = .27, on = (x, y, t) => w.boss.flares.some(f => f.x === x && f.y === y && t > f.t - .02 && t < f.t + .55), s = w.tileOf(w.hero); let now = new Map([[s.x + ',' + s.y, 1]]); for (let t = step; t < 4.5; t += step) { const next = new Map(); for (const k of now.keys()) { const [x, y] = k.split(',').map(Number); for (const [u, v] of [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (u >= 0 && v >= 0 && u < W && v < H && !solid[v][u] && !on(u, v, t) && !on(u, v, t - step / 2)) next.set(u + ',' + v, 1); } now = next; } assert.ok(now.size, `${kind} seed ${seed}`); }
});
test('a bot can beat the wizard, most of the time with powers', () => {
  let won = 0; for (let s = 1; s <= 14; s++) { const r = duel(s, { react: .3 }); assert.notEqual(r.state, 'play', 'never ends'); won += r.state === 'left'; } console.log(`wizard: ${won}/14 duels won`); assert.ok(won >= 11);
});

test('a pillar can be searched, holds the rune now and then, and never falls', () => {
  const inside = Array.from({ length: 400 }, (_, i) => makeHall(makeRandom(i + 1))).filter(h => h.rune.kind === 'pillar').length; assert.ok(inside > 40 && inside < 200, `${inside} of 400 in a pillar`);
  const w = new World(5), [p] = w.hall.pillars, look = () => { Object.assign(w.hero, { x: p.x * 16 - 6, y: p.y * 16 + 12, dx: 1, dy: 0 }); w.foes = []; w.nextSpawn = 99; run(w, 1.6, { ...idle, use: true }); };
  w.hall.rune = w.hall.things.find(t => t.kind === 'chest'); look(); assert.ok(p.opened); assert.equal(w.hall.solid[p.y][p.x], p); assert.equal(w.rising || 0, 0);
  p.opened = false; w.hall.rune = p; w.explode({ x: p.x * 16 + 8, y: p.y * 16 + 8 }); assert.ok(!p.opened, 'a bomb does not open it'); w.state = 'play'; w.hero.hp = 3; w.bombs = []; look(); assert.ok(p.opened); run(w, 6); assert.ok(w.open);
});
test('pillars stand in even rows beside the way to the door and hide nothing', () => {
  const check = (h, name) => {
    const mid = (h.W - 1) / 2, rows = [...new Set(h.pillars.map(p => p.y))], lines = [...new Set(h.pillars.map(p => Math.abs(p.x - mid)))];
    assert.equal(h.pillars.length, rows.length * 2, `${name}: every row has its pair`); assert.equal(lines.length, 1, `${name}: one straight line on each side`); assert.ok(lines[0] >= 2, `${name}: the way is free`);
    rows.sort((a, b) => a - b).forEach((y, i) => { assert.ok(y >= 3, `${name}: off the wall`); if (i) assert.ok(y - rows[i - 1] >= 3, `${name}: they do not cover each other`); });
    for (const t of h.things) assert.ok(!crowded(h.pillars, t.x, t.y), `${name}: ${t.kind} at ${t.x},${t.y}`); for (let y = 0; y < h.H; y++) for (let x = 0; x < h.W; x++) if (h.pit[y][x] || h.hot[y][x]) assert.ok(!hidden(h.pillars, x, y), `${name}: danger behind a pillar`);
  };
  for (const kind of ['earth', 'water', 'fire', 'air']) for (let round = 0; round < 6; round++) for (let seed = 1; seed <= 40; seed++) check(makeHall(makeRandom(seed * 17 + round), round, { kind }), `${kind} ${round} ${seed}`);
  check(makeThrone(makeRandom(4)), 'wizard'); const w = throne(4); for (let act = 0; act < 3; act++) { until(w, () => w.boss.act === act); check({ ...w.hall, pit: w.hall.pit.map(r => r.map(() => false)) }, `wizard act ${act}`); strikeDown(w); }
});

// ---------- English ----------
test('every Turkish word in the game has an English one, with the same blanks', () => {
  const dir = new URL('../src/', import.meta.url), page = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<meta[^>]*>/g, ''), found = new Set(), turkish = /[çğıöşüâÇĞİÖŞÜ]/;
  for (const f of readdirSync(dir)) if (f !== 'text.js') { const code = readFileSync(new URL(f, dir), 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, ''); for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"([^"\n]*)"|`([^`]*)`/g)) { const text = m[1] ?? m[2] ?? m[3].replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, ''); if (turkish.test(text)) found.add(text); } for (const m of code.matchAll(/\btr\('([^']+)'/g)) found.add(m[1]); }
  for (const m of page.matchAll(/>([^<>\n]+)<|(?:title|aria-label)="([^"]+)"/g)) { const text = (m[1] ?? m[2]).trim(); if (text && text !== 'RokueQuest') found.add(text); }
  for (const table of [POWERS, FUSIONS, HALLS, EXTRAS]) for (const { name, text, hint } of Object.values(table)) for (const word of [name, text, hint]) if (word) found.add(word);
  assert.ok(found.size > 120, `only ${found.size} found`); assert.deepEqual([...found].filter(t => !(t in EN)), []);
  for (const [t, e] of Object.entries(EN)) { const said = typeof e === 'function' ? e(2, 3, 4) : e; assert.ok(said && !turkish.test(said), t); if (typeof e === 'string') assert.deepEqual(e.match(/\{\d\}/g), t.match(/\{\d\}/g), t); }
});
