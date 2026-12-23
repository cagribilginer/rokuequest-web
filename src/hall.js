// Builds a hall: walls, pillars, things to search and the place of the rune. No drawing here.
export const T = 16;
export const LOW = new Set(['skull', 'flask']); // Arrows and sight pass over these

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** The four halls and their sizes. Widths are odd, so the door is in the middle. */
export const SIZE = { earth: [15, 8], air: [19, 9], water: [17, 10], fire: [17, 9] };
/** Pillars line the way from the entrance to the door: the rows they stand in, and how far from the side walls that line may be.
 *  A pillar is three tiles tall, so rows are at least three apart and the first one leaves the wall and the fountain free. */
const PILLARS = { earth: { rows: [3, 6], from: [4, 5] }, air: { rows: [5], from: [5, 6] }, water: { rows: [3, 7], from: [4, 5] }, fire: { rows: [3, 7], from: [4, 5] }, wizard: { rows: [3, 7], from: [3, 3] } };
const colonnade = (kind, W, random) => { const { rows, from } = PILLARS[kind], x = random.int(...from); return rows.flatMap(y => [x, W - 1 - x].map(px => ({ kind: 'pillar', x: px, y, opened: false }))); };
/** Tiles a pillar hides from view */
export const hidden = (pillars, x, y) => pillars.some(p => p.x === x && y < p.y && y >= p.y - 2);
/** Those, and the ones at its sides: nothing to search is put there */
export const crowded = (pillars, x, y) => hidden(pillars, x, y) || pillars.some(p => p.y === y && Math.abs(p.x - x) === 1);

/** Small seeded generator, so a hall can be built again from its number. */
export function makeRandom(seed) {
  const next = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const between = (a, b) => a + next() * (b - a), int = (a, b) => Math.floor(between(a, b + 1)), pick = list => list[int(0, list.length - 1)];
  return { next, between, int, pick };
}

/** Later halls hold more to search, and from the fourth one on two chests bite. */
/** spring: the fountain can be drunk from. Every hall kind lays something else on the floor: pits, pools or vents. */
export function makeHall(random, round = 0, { kind = 'earth', spring = false } = {}) {
  const [W, H] = SIZE[kind], big = W * H - 120, doorX = W >> 1, start = { x: doorX, y: H - 2 };
  const solid = Array.from({ length: H }, () => Array(W).fill(null)), things = [], pillars = [], torches = [];
  const grid = v => Array.from({ length: H }, () => Array(W).fill(v)), pit = grid(false), pool = grid(0), hot = grid(null), vents = [];
  const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !solid[y][x] && !pit[y][x] && !hot[y][x];
  const reserved = (x, y) => (Math.abs(x - start.x) < 2 && Math.abs(y - start.y) < 2) || (Math.abs(x - doorX) < 2 && y < 2);
  const add = (list, item) => { solid[item.y][item.x] = item; if (connected(solid, W, H, pit)) { list.push(item); return true; } solid[item.y][item.x] = null; return false; };

  for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) add(torches, { kind: 'torch', x, y });
  const fountain = { kind: 'basin', x: random.pick([2, W - 3]), y: 0 }; solid[0][fountain.x] = fountain;
  const goo = W - 1 - fountain.x;
  for (const p of colonnade(kind, W, random)) add(pillars, p);

  // Blobs of tiles, away from the way in and the way out
  const blob = (w, h, test, lay) => { for (let tries = 0; tries < 60; tries++) { const x = random.int(1, W - 1 - w), y = random.int(1, H - 1 - h), tiles = []; for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) tiles.push([u, v]); if (tiles.every(([u, v]) => free(u, v) && !reserved(u, v) && test(u, v)) && lay(tiles)) return; } };
  if (kind === 'air') for (const [w, h] of [[3, 2], [2, 2], [random.int(2, 4), 1], [2, random.int(1, 2)], [1, 2]]) blob(w, h, (x, y) => !hidden(pillars, x, y), tiles => { for (const [u, v] of tiles) pit[v][u] = true; if (connected(solid, W, H, pit)) return true; for (const [u, v] of tiles) pit[v][u] = false; return false; });
  if (kind === 'water') { // 2 is always under water, 1 only at high tide
    for (let i = 0; i < 4; i++) blob(random.int(2, 4), random.int(1, 2), (x, y) => !pool[y][x], tiles => { for (const [u, v] of tiles) pool[v][u] = 2; return true; });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!pool[y][x] && !reserved(x, y) && [-1, 0, 1].some(b => [-1, 0, 1].some(a => pool[y + b]?.[x + a] === 2))) pool[y][x] = 1;
  }
  if (kind === 'fire') [[4, 1], [1, 3], [2, 2], [4, 1], [1, 3], [3, 1]].forEach(([w, h], group) => blob(w, h, (x, y) => !hidden(pillars, x, y) && !SIDES.some(([a, b]) => hot[y + b]?.[x + a]), tiles => { for (const [u, v] of tiles) vents.push(hot[v][u] = { x: u, y: v, group }); return true; }));

  const thing = (kind, x, y) => ({ kind, x, y, opened: false, look: random.int(0, 3), shiver: random.between(0, 4) });
  const nearWall = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;
  const place = (kind, count, fits) => {
    for (let tries = 0; count > 0 && tries < 300; tries++) { const x = random.int(0, W - 1), y = random.int(0, H - 1); if (free(x, y) && !reserved(x, y) && !crowded(pillars, x, y) && fits(x, y) && add(things, thing(kind, x, y))) count--; }
  };
  const beside = kind => (x, y) => SIDES.some(([a, b]) => solid[y + b]?.[x + a]?.kind === kind);
  place('crate', 2, nearWall); place('crate', 2 + (round > 1) + (big > 50), beside('crate')); // Crates come in piles along the walls
  place('chest', 3 + (round > 0) + (round > 2), (x, y) => !beside('chest')(x, y)); place('skull', 2 + (big > 30), () => true); place('flask', 2 + (big > 40), () => true);

  const hall = { kind, W, H, pit, pool, hot, vents, spring, solid, things, pillars, torches, fountain, goo, doorX, start, rune: null, seed: random.int(1, 1e9) };
  // The rune may hide in a pillar too, as in the original game
  const all = [...things, ...pillars], far = all.filter(t => Math.hypot(t.x - start.x, t.y - start.y) > (t.kind === 'pillar' ? 3.5 : 4.5)); hall.rune = random.pick(far.length ? far : all);
  // One chest bites. It shivers now and then, a careful player notices.
  const chests = things.filter(t => t.kind === 'chest' && t !== hall.rune); for (let i = 0; i < (round > 2 ? 2 : 1) && chests.length; i++) chests.splice(random.int(0, chests.length - 1), 1)[0].mimic = true;
  return hall;
}

/** The wizard's hall is empty. He fills it himself, act by act. */
export function makeThrone(random) {
  const W = 17, H = 10, doorX = 8, start = { x: doorX, y: H - 2 }, grid = v => Array.from({ length: H }, () => Array(W).fill(v)), solid = grid(null), pillars = [], torches = [];
  for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) { const t = { kind: 'torch', x, y }; torches.push(t); solid[y][x] = t; }
  for (const p of colonnade('wizard', W, random)) { pillars.push(p); solid[p.y][p.x] = p; }
  const fountain = { kind: 'basin', x: random.pick([2, W - 3]), y: 0 }; solid[0][fountain.x] = fountain;
  return { kind: 'wizard', W, H, pit: grid(false), pool: grid(0), hot: grid(null), vents: [], spring: true, solid, things: [], pillars, torches, fountain, goo: -1, doorX, start, rune: { kind: 'chest', x: doorX, y: 4, opened: true, openedAt: 0 }, seed: random.int(1, 1e9) };
}

/** Every free tile can be reached without a dash, and every thing to search touches a free tile. */
export function connected(solid, W, H, pit = null) {
  const open = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!solid[y][x] && !pit?.[y][x]) open.push([x, y]);
  const seen = new Set([open[0][1] * W + open[0][0]]), queue = [open[0]];
  while (queue.length) { const [x, y] = queue.pop(); for (const [a, b] of SIDES) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < W && v < H && !solid[v][u] && !pit?.[v][u] && !seen.has(v * W + u)) { seen.add(v * W + u); queue.push([u, v]); } } }
  if (seen.size !== open.length) return false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid[y][x] && !SIDES.some(([a, b]) => x + a >= 0 && x + a < W && seen.has((y + b) * W + x + a))) return false;
  return true;
}
