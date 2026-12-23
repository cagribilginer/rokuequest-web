// Plays a hall through the same input a person has. It never looks at the rune's place, only at the lantern.
import { T } from '../src/hall.js';
import { World, BLAST } from '../src/world.js';
import { offer } from '../src/powers.js';
import { makeMap } from '../src/path.js';
import { makeRandom } from '../src/hall.js';
/** sloppy: how often it overlooks a danger; it then also reads the lantern roughly and stops to think */
export function play(world, { react = .3, sloppy = 0, limit = 180, dt = 1 / 60, onStep } = {}) {
  const { hall } = world, notes = [], noticed = new Map(); const luck = makeRandom(world.hall.seed), steps = sloppy ? 3 : 5; let goal = null, rune = hall.rune, ponder = 0, was = null, thinkAt = 0, noteAt = 0, t = 0, still = 0, lx = 0, ly = 0;
  const level = d => Math.round(steps * Math.max(0, Math.min(1, 1 - (d - 14) / world.reach)));
  while (world.state === 'play' && t < limit) {
    const me = world.hero, { W, H, solid } = hall; let x = 0, y = 0, use = false;
    if (rune !== hall.rune) { rune = hall.rune; notes.length = 0; goal = null; noteAt = 0; } // The wizard hid it again
    if (t >= noteAt) { noteAt = t + .5; notes.push([me.x, me.y, Math.round(steps * world.heat)]); if (sloppy) notes.splice(0, notes.length - 1); } // A person only feels warmer or colder now
    if (!hall.rune.opened && (!goal || goal.opened || !world.hides.includes(goal) || t >= thinkAt)) {
      thinkAt = t + (sloppy ? 2 : .7); let best = 1e9;
      for (const o of world.hides) if (!o.opened) { const cx = o.x * T + 8, cy = o.y * T + 8; let miss = 0; for (const [nx, ny, l] of notes) miss += Math.abs(level(Math.hypot(cx - nx, cy - ny)) - l); const s = miss / notes.length * (sloppy ? 60 : 400) + Math.hypot(cx - me.x, cy - me.y); if (s < best) { best = s; goal = o; } }
    }
    let danger = null;
    for (const f of world.foes) { const d = Math.hypot(f.x - me.x, f.y - me.y), hot = f.kind === 'ogre' ? (f.state === 'wind' && f.t < .5) || (f.state === 'charge' && d < 60 && (me.x - f.x) * f.dx + (me.y - f.y) * f.dy > 0) : (f.state === 'wind' && d < 46) || (f.kind === 'archer' && f.state === 'aim' && f.t < .25); if (hot) { if (!noticed.has(f)) noticed.set(f, luck.next() < sloppy ? 1e9 : t); if (t - noticed.get(f) >= react) danger = f; } else noticed.delete(f); }
    for (const s of world.shots) if (!s.friend && s.kind !== 'star' && !(s.wait > 0) && Math.hypot(s.x - me.x, s.y - me.y + 7) < 26) { if (!noticed.has(s)) noticed.set(s, luck.next() < sloppy ? 1e9 : t); if (t - noticed.get(s) >= react * .6) danger = s; }
    // Bombs give enough time to walk away
    let bomb = null; for (const b of world.bombs) { if (!noticed.has(b)) noticed.set(b, luck.next() < sloppy ? 1e9 : t); const bx = b.fly > 0 ? b.tx : b.x, by = b.fly > 0 ? b.ty : b.y; if (t - noticed.get(b) >= react && Math.hypot(bx - me.x, by - me.y) < BLAST + 7) bomb = { x: bx, y: by }; }
    // Standing on a vent that glows, or the wind pushes towards a pit
    const under = world.tile(hall.hot, me.x, me.y), glow = under && world.vent(under.group) !== 'idle'; if (glow) { if (!noticed.has(under)) noticed.set(under, luck.next() < sloppy ? 1e9 : t); } else if (under) noticed.delete(under);
    if (glow && !bomb && t - noticed.get(under) >= react) bomb = { x: under.x * T + 8 + .1, y: under.y * T + 11 };
    const bad = (px, py) => world.blocked(px, py) || world.tile(hall.pit, px, py) || (world.tile(hall.hot, px, py) && world.tile(hall.hot, px, py) !== under && world.vent(world.tile(hall.hot, px, py).group) !== 'idle');
    // The wizard: leave tiles that glow, send his star back
    const { boss } = world, burns = (u, v, soon = .7) => boss?.flares.some(f => f.x === u && f.y === v && f.t < soon), here = world.tileOf(me); let flee = null, strike = null;
    if (boss) {
      const lit = boss.flares.find(f => f.x === here.x && f.y === here.y && f.t < 1); if (lit) { if (!noticed.has(lit)) noticed.set(lit, luck.next() < sloppy * .5 ? 1e9 : t); }
      if (lit && t - noticed.get(lit) >= react) { const q = [[here.x, here.y, null]], seen = new Set([here.x + ',' + here.y]); for (let i = 0; i < q.length && !flee; i++) { const [a, b, first] = q[i]; if (!burns(a, b, 1.1)) { flee = first; break; } for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (u >= 0 && v >= 0 && u < W && v < H && !solid[v][u] && !hall.pit[v][u] && !seen.has(u + ',' + v)) { seen.add(u + ',' + v); q.push([u, v, first || [u, v]]); } } }
      const star = world.shots.find(s => s.kind === 'star' && !s.friend); if (star && Math.hypot(star.x - me.x, star.y - me.y + 7) < 27 && me.dash <= 0 && me.dashes) { const key = star.rally + '/' + star.speed; if (star.seen !== key) { star.seen = key; star.miss = luck.next() < sloppy * .5; } if (!star.miss) strike = boss.shades.length && luck.next() < sloppy ? luck.pick(boss.shades) : boss.me; }
    }
    const push = (dx, dy) => { x = Math.abs(dx) > 1 ? Math.sign(dx) : 0; y = Math.abs(dy) > 1 ? Math.sign(dy) : 0; };
    if (strike) world.dash({ x: strike.x - me.x, y: strike.y - 14 - me.y });
    else if (flee && me.dash <= 0) { push(flee[0] * T + 8 - me.x, flee[1] * T + 12 - me.y); if (me.dashes && burns(here.x, here.y, .2) && !world.tile(hall.pit, me.x + x * 40, me.y + y * 40)) world.dash({ x, y }); }
    else if (danger && me.dash <= 0 && me.dashes) {
      const a = Math.atan2(me.y - danger.y, me.x - danger.x), side = [Math.PI / 2, -Math.PI / 2, 0].find(k => !world.blocked(me.x + Math.cos(a + k) * 28, me.y + Math.sin(a + k) * 28) && ![36, 42].some(d => world.tile(hall.pit, me.x + Math.cos(a + k) * d, me.y + Math.sin(a + k) * d))) ?? 0; world.dash({ x: Math.cos(a + side), y: Math.sin(a + side) });
    } else if (bomb && me.dash <= 0) {
      const a = Math.atan2(me.y - bomb.y, me.x - bomb.x), way = [0, .6, -.6, 1.2, -1.2, 1.8, -1.8].map(k => a + k).find(k => !bad(me.x + Math.cos(k) * 9, me.y + Math.sin(k) * 9)) ?? a; x = Math.cos(way); y = Math.sin(way);
    } else if (hall.rune.opened && !world.open) { // The door is still opening: wait near it, away from the others
      let fx = (hall.doorX * T + 8 - me.x) / 60, fy = ((boss ? 76 : 26) - me.y) / 60; for (const f of world.foes) { const d = Math.hypot(me.x - f.x, me.y - f.y) || 1; if (d < 60) { fx += (me.x - f.x) / d * 40 / d; fy += (me.y - f.y) / d * 40 / d; } } if (Math.hypot(fx, fy) > .2) { x = fx; y = fy; } const l = Math.hypot(x, y) || 1; if (bad(me.x + x / l * 10, me.y)) x = 0; if (bad(me.x, me.y + y / l * 10)) y = 0;
    } else if (!hall.rune.opened && me.target && me.target === goal) use = true;
    else if (!world.rising) {
      const s = world.tileOf(me), ends = new Set(world.open ? [hall.doorX + ',0'] : [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => (goal.x + a) + ',' + (goal.y + b))), from = new Map([[s.x + ',' + s.y, null]]), q = [[s.x, s.y]]; let end = null;
      for (let i = 0; i < q.length && !end; i++) { const [a, b] = q[i]; if (ends.has(a + ',' + b)) { end = q[i]; break; } for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (u >= 0 && v >= 0 && u < W && v < H && !solid[v][u] && !hall.pit[v][u] && !from.has(u + ',' + v)) { from.set(u + ',' + v, q[i]); q.push([u, v]); } }
      const flying = !end && world.tile(hall.pit, me.x, me.y); if (!end && !flying) throw new Error('goal out of reach'); // Over a pit in the middle of a dash
      let n = end || [s.x, s.y]; while (from.get(n + '') && from.get(n + '') + '' !== s.x + ',' + s.y) n = from.get(n + '');
      if (flying) x = y = 0; else if (n[0] === s.x && n[1] === s.y) world.open ? push(hall.doorX * T + 8 - me.x, -9) : push(goal.x * T + 8 - me.x, goal.y * T + 8 - me.y); else { push(n[0] * T + 8 - me.x, n[1] * T + 12 - me.y); const v = hall.hot[n[1]][n[0]]; if (v && v !== under && world.vent(v.group) !== 'idle' && luck.next() > sloppy * .15) x = y = 0; if (boss && burns(n[0], n[1]) && !burns(s.x, s.y)) x = y = 0; }
    }
    if (sloppy && !danger && !bomb && !strike && !flee) { if (goal !== was) { ponder = t + luck.between(.2, .9); was = goal; } if (t < ponder) x = y = 0; }
    const k = Math.hypot(x, y) || 1; world.update(dt, { x: x / k, y: y / k, use }); onStep?.(world, t); t += dt;
    still = Math.hypot(me.x - lx, me.y - ly) < .01 && !use && !hall.vents.length && !boss && !world.rising && !world.opening ? still + dt : 0; lx = me.x; ly = me.y; if (still > 5) throw new Error(`stuck at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`);
    if (![me.x, me.y, world.light, world.heat].every(Number.isFinite) || world.blocked(me.x, me.y)) throw new Error('hero is out of place');
    world.events.length = 0;
  }
  return { state: world.state, time: t, hp: world.hero.hp, kills: world.kills, by: world.hurtBy };
}
/** The last hall with a hero who picked six powers on the way */
export function duel(seed, { react = .3, sloppy = 0, powers = null, again = 0 } = {}) {
  const random = makeRandom(seed * 104729), own = powers || []; let max = 3; if (!powers) for (let i = 0; i < 6; i++) { const p = random.pick(offer(random, own, max)); if (p === 'heart') max++; if (!own.includes(p)) own.push(p); }
  const w = new World(seed * 77 + 5, { kind: 'wizard', round: 6, hp: max, max, powers: own, again }), r = play(w, { react, sloppy, limit: 300 }); return { ...r, act: w.boss.act, left: w.boss.me.hp, own };
}
/** A whole descent: hall after hall, one power between them */
export function descend(seed, { most = 10, react = .3, sloppy = 0, grow = true, first = [], only = null } = {}) {
  const random = makeRandom(seed * 7919), powers = [...first]; let hp = 3, max = 3, phoenix = true; const halls = []; let map = makeMap(random), node = map[0][0];
  for (let round = 0; round < most; round++) {
    const w = new World(seed * 1000 + round, { round, hp, max, powers, phoenix, kind: only || node.kind, crowd: !only && node.extra === 'crowd', spring: !only && node.extra === 'spring' }), r = play(w, { react, sloppy }); r.kind = w.hall.kind; r.extra = node.extra; halls.push(r); if (r.state !== 'left') return { halls, powers, by: r.by || r.state };
    phoenix = w.phoenix; hp = Math.min(max, w.hero.hp + 1); for (let c = !grow || node.extra === 'spring' ? 0 : node.extra === 'crowd' ? 2 : 1; c > 0; c--) { const p = random.pick(offer(random, powers, max)); if (p === 'heart') { max++; hp = max; } if (!powers.includes(p)) powers.push(p); }
    if (node.next.length) node = map[node.floor + 1][random.pick(node.next)]; else { map = makeMap(random, false); node = random.pick(map[0]); }
  }
  return { halls, powers, by: 'end' };
}
