// The way down: six floors of halls and the wizard's door at the end.
import { told } from './text.js';

export const HALLS = told({
  earth: { name: 'Toprak salonu', text: 'Yosunlu, dar ve sakin.', hint: '' },
  air: { name: 'Hava salonu', text: 'Rüzgâr boşluklara iter. Düşmanları da.', hint: 'Boşlukların üstünden atıl. Dev düşerse ölür.' },
  water: { name: 'Su salonu', text: 'Su yükselir, yavaşlatır, bombayı söndürür.', hint: 'Suda yavaşsın ama atılman aynı.' },
  fire: { name: 'Ateş salonu', text: 'Zeminden alev fışkırır, kimseyi seçmez.', hint: 'Izgaralar parlayınca çekil, düşmanı üstüne çek.' },
});
/** The hall behind the last door */
export const FINALE = told({ name: 'Büyücünün salonu', text: 'Rünü bul, kalkanını kır, büyüsünü ona geri yolla.', hint: '' });
export const infoOf = kind => kind === 'wizard' ? FINALE : HALLS[kind];
export const EXTRAS = told({ crowd: { name: 'Kalabalık', text: 'Daha çok düşman, iki güç kartı.' }, spring: { name: 'Şifalı çeşme', text: 'Az düşman, iki can. Güç kartı yok.' } });
export const FLOORS = 6, LANES = 3;

/** The doors and the ways between them. at[f][lane] is a door, links[f] holds 'lane>lane' to the floor below. */
function layout(random) {
  const at = Array.from({ length: FLOORS }, () => Array(LANES).fill(null)), links = Array.from({ length: FLOORS }, () => new Set());
  // Three walks from the same door. They may meet, but never cross.
  at[0][1] = {};
  for (const start of [0, 2, 1, random.int(0, 2)]) for (let f = 1, lane = start, from = 1; f < FLOORS; f++) {
    at[f][lane] ||= {}; links[f - 1].add(from + '>' + lane); from = lane; if (f + 1 >= FLOORS) break;
    const ways = [lane - 1, lane, lane + 1].filter(l => l >= 0 && l < LANES && (l === lane || !links[f].has(l + '>' + lane))); lane = random.pick(ways);
  }
  // A door with one way out is no choice: it mostly gets a second one, if need be to a hall of its own, where that crosses nothing
  for (let f = 1; f < FLOORS - 1; f++) for (let l = 0; l < LANES; l++) if (at[f][l]) {
    const count = () => [...links[f]].filter(k => k[0] === String(l)).length, ways = [l - 1, l, l + 1].filter(m => m >= 0 && m < LANES).sort(() => random.next() - .5);
    for (const fresh of [false, true]) for (const m of ways) if (count() < 2 && !links[f].has(l + '>' + m) && !(m !== l && links[f].has(m + '>' + l)) && (at[f + 1][m] || (fresh && (!count() || random.next() < .6)))) { at[f + 1][m] ||= {}; links[f].add(l + '>' + m); }
  }
  return { at, links };
}
const outs = (links, lane) => [...links].filter(k => k[0] === String(lane)).map(k => +k[2]);
/** Is there a door with a single way out that leads to another such door? */
const dull = ({ at, links }) => at.some((row, f) => f < FLOORS - 2 && row.some((n, l) => { const o = n ? outs(links[f], l) : []; return o.length === 1 && outs(links[f + 1], o[0]).length === 1; }));

/** floors[f] is a list of { floor, lane, kind, extra, next }, next holds places in the list of the floor below */
export function makeMap(random, first = true) {
  let plan = layout(random); for (let i = 0; i < 400 && dull(plan); i++) plan = layout(random); const { at, links } = plan;
  const floors = at.map((row, floor) => row.map((n, lane) => n && { floor, lane, kind: 'earth', extra: null, next: [] }).filter(Boolean));
  floors.forEach((row, f) => { for (const n of row) n.next = (floors[f + 1] || []).map((m, i) => links[f].has(n.lane + '>' + m.lane) ? i : -1).filter(i => i >= 0); });
  // Neighbours on a floor are always different, so there is something to choose
  const kinds = ['earth', 'air', 'water', 'fire']; let bag = [];
  const draw = not => { let i = -1; if (bag.length) i = bag.findIndex(k => !not.includes(k)); if (i < 0) { bag = [...bag, ...kinds].sort(() => random.next() - .5); i = bag.findIndex(k => !not.includes(k)); } return bag.splice(i, 1)[0]; };
  floors.forEach((row, f) => { if (!f && first) return; const used = []; for (const n of row) { n.kind = draw([...used, ...(f === 1 && first ? ['earth'] : [])]); used.push(n.kind); } });
  // A crowd to earn more from, a spring to rest at. Never two of the same on one floor, never on the first two.
  const put = (extra, from, to, count) => { for (let i = 0, tries = 0; i < count && tries < 60; tries++) { const row = floors[random.int(from, to)], n = random.pick(row); if (n.extra || (row.length > 1 && row.some(m => m.extra === extra)) || (row.length < 2 && tries < 40)) continue; n.extra = extra; i++; } };
  put('spring', 3, FLOORS - 1, 2); put('crowd', 2, FLOORS - 1, 3);
  return floors;
}
