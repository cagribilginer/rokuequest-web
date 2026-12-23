import { World, newcomer } from './world.js';
import { makeRandom } from './hall.js';
import { POWERS, FUSIONS, fusionsOf, completes, offer } from './powers.js';
import { HALLS, EXTRAS, FLOORS, makeMap, infoOf } from './path.js';
import { loadArt, tiles, white, TILE, put, drawIcon, drawHallIcon } from './art.js';
import { Painter } from './draw.js';
import { Sound } from './sound.js';
import { Input } from './input.js';
import { tr, told, tellPage } from './text.js';

const $ = id => document.getElementById(id), sound = new Sound(), IDLE = { x: 0, y: 0, use: false };
let world, painter, mode = 'menu', endAt = 0, toastLeft = 0, toasts = [];
/** What stays with the hero from hall to hall */
let run = { halls: 0, powers: [], kills: 0, seen: [], fresh: [] };

const NEW = told({ bomber: ['Yeni düşman: Bombacı', 'Bombasına doğru atıl, geri tekmele.'], ogre: ['Yeni düşman: Dev', 'Çizgisinden kaç. Duvara çarparsa sersemler.'], shaman: ['Yeni düşman: Şaman', 'Büyüsü seni izler. Başka bir düşmanın arkasına dolan.'] });
const BY = told({ knight: 'Şövalyenin kılıcına yakalandın', archer: 'Bir ok seni buldu', imp: 'Zebani seni yakaladı', mimic: 'Isıran sandığa yem oldun', bomber: 'Bombadan kaçamadın', ogre: 'Dev seni ezdi', shaman: 'Şamanın büyüsü sana yetişti', pit: 'Boşluğa düştün', vent: 'Yerden fışkıran alev seni yaktı', wizard: 'Büyücünün kıvılcımları seni buldu', star: 'Büyücünün yıldızından kaçamadın', flare: 'Büyücünün alevi seni yaktı' });
/** What to do, act by act: with the shield up and with the shield down */
const GOAL = told([['Rünü bul', 'Kalkanını yalnız o kırar. Fenerini izle.'], ['Rünü yine sakladı', 'Suda alev yanmaz ama yavaşsın.'], ['Zemin çöküyor', 'Ortada kal, rünü son kez bul.']]), BARE = told([['Kalkan kırıldı', 'Yıldızı gelince ona doğru atıl, geri yolla.'], ['Üçe bölündü', 'Gerçeğinin gölgesi var, fenerin ona ısınır. Ona doğru atıl.'], ['Son darbe', 'Yıldızı sana geri yollar. Her gelişinde yeniden atıl.']]);

const input = new Input({ stick: $('stick'), use: $('use'), dash: $('dash') }, {
  playing: () => mode === 'play', any: () => sound.wake(), dash: () => { if (mode === 'play') world.dash(input.read()); },
  pause: () => pause(mode === 'play'), away: () => pause(true), mute: toggleSound,
});

const soundWord = () => { $('sound').textContent = tr(sound.muted ? 'Ses kapalı' : 'Ses açık'); };
function toggleSound() { sound.mute(!sound.muted); soundWord(); }
function start(options) { world = new World(Math.random() * 2 ** 31 | 0, options); painter.reset(); painter.paintHall(world.hall); mode = 'play'; endAt = 0; toasts = []; toastLeft = 0; $('toast').hidden = true; $('title').hidden = true; show(null); hud(); }
function newGame() { const map = makeMap(chance()); run = { halls: 0, powers: [], kills: 0, seen: [], fresh: [], beaten: 0, time: 0, map, node: map[0][0], walked: [map[0][0]], cards: 0, hp: 3, max: 3 }; enter(); }
const chance = () => makeRandom(Math.random() * 2 ** 31 | 0);
/** Into the hall that was chosen on the map */
function enter() {
  const { node, max, powers } = run, { kind, extra } = node, hall = infoOf(kind), final = kind === 'wizard'; if (final) run.hp = max; const { hp } = run; sound.track(final ? 'wizard' : 'hall');
  start({ hp, max, round: run.halls, powers, phoenix: world?.state === 'left' ? world.phoenix : true, kind, crowd: extra === 'crowd', spring: extra === 'spring', again: run.beaten });
  const t = $('title'); t.replaceChildren(); for (const [tag, text] of [['b', hall.name], ['span', extra ? EXTRAS[extra].name : hall.text]]) { const e = document.createElement(tag); e.textContent = text; t.append(e); } t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  for (const f of run.fresh) toasts.push([f, tr('Güçlerin birleşti: {0}', FUSIONS[f].name), FUSIONS[f].text]); if (run.fresh.length) sound.react({ type: 'fusion' }); run.fresh = [];
  if (hall.hint && !run.seen.includes(kind)) { run.seen.push(kind); toasts.push([null, hall.name, hall.hint]); } const n = !final && newcomer(run.halls); if (n) toasts.push([null, ...NEW[n]]); toastLeft = 1.9;
}
function take(power) { run.fresh.push(...completes(power, run.powers)); if (power === 'heart') run.hp = ++run.max; if (!run.powers.includes(power)) run.powers.push(power); if (--run.cards > 0) pick(); else chart(); }
const icon = (id, size) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / 24, size / 24); drawIcon(g, id); return c; };
const nameOf = id => (POWERS[id] || FUSIONS[id]).name, textOf = id => (POWERS[id] || FUSIONS[id]).text;

/** Three cards after every hall. A card says which fusion it completes, or what it could join later. */
function pick() {
  const cards = offer(chance(), run.powers, run.max); if (!cards.length) { chart(); return; }
  mode = 'pick'; show({ name: 'pick', title: 'Bir güç seç', lines: [run.cards > 1 ? 'Kalabalığı atlattın, iki güç senin.' : tr('{0} salon geçtin. Bir canın geri geldi.', run.halls)], buttons: [], keys: cards.length > 1 ? tr('{0} tuşlarıyla da seçebilirsin', cards.map((_, i) => i + 1).join(', ')) : '', focus: false });
  const row = $('panel').querySelector('.row'); row.className = 'cards';
  cards.forEach((id, i) => {
    const b = document.createElement('button'), el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; b.append(e); return e; }, done = completes(id, run.powers);
    b.id = 'card' + i; b.dataset.power = id; b.append(icon(id, 96)); el('b', nameOf(id)); el('span', textOf(id));
    if (done.length) { b.classList.add('fuses'); for (const f of done) { const e = el('em', '', 'fusion'); e.append(icon(f, 48)); const t = document.createElement('i'); const n = document.createElement('strong'); n.textContent = nameOf(f); t.append(n, ' ' + textOf(f)); e.append(t); } }
    b.onclick = () => { if (mode !== 'pick') return; sound.wake(); sound.play('rune', { v: .5, rate: 1.3 }); take(id); }; row.append(b);
  });
}
addEventListener('keydown', e => { if ((mode === 'pick' || mode === 'map') && /^(Digit|Numpad)[1-3]$/.test(e.code)) $((mode === 'map' ? 'way' : 'card') + (e.code.at(-1) - 1))?.click(); });

/** The map of the dungeon. The halls that can be reached now are buttons, on the map and below it. */
function chart() {
  mode = 'map'; const { map, node } = run, last = !node.next.length && node.kind !== 'wizard', door = { floor: FLOORS, lane: 1, kind: 'wizard', extra: null, next: [] };
  let ways = last ? [door] : node.next.map(i => map[node.floor + 1][i]), deeper = false;
  if (!ways.length) { deeper = true; run.map = makeMap(chance(), false); run.walked = []; ways = run.map[0]; }
  show({ name: 'map', title: deeper ? 'Daha derine' : last ? 'Son kapı' : 'Yolunu seç', lines: last ? ['Bütün canların geri geldi. Büyücü seni bekliyor.'] : [], buttons: [], keys: ways.length > 1 ? tr('{0} tuşlarıyla da seçebilirsin', ways.map((_, i) => i + 1).join(', ')) : '', focus: false });
  const go = n => { if (mode !== 'map') return; sound.wake(); sound.play('step', { v: .8 }); sound.play('doorCreak', { v: .4, rate: 1.2 }); run.node = n; run.walked.push(n); enter(); };
  const board = document.createElement('div'), lines = document.createElement('canvas'), W = 640, H = 210; board.className = 'map'; lines.width = W; lines.height = H; board.append(lines); const g = lines.getContext('2d');
  const at = n => [(n.floor + .5) / (FLOORS + 1) * W, (n.lane + .5) / 3 * H], done = n => run.walked.includes(n), dots = (a, b, c, r) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); g.fillStyle = c; for (let i = 32; i < d - 28; i += 10) g.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / d) - r / 2, Math.round(a[1] + (b[1] - a[1]) * i / d) - r / 2, r, r); };
  run.map.forEach((row, f) => row.forEach(n => { for (const i of n.next) { const m = run.map[f + 1][i], here = done(n) && !deeper; dots(at(n), at(m), here && done(m) ? '#ffb14a' : here && n === node ? '#f1e6d2' : '#6b5a4d', here && (done(m) || n === node) ? 5 : 3); } if (f === FLOORS - 1) dots(at(n), at(door), last && n === node ? '#f1e6d2' : '#6b5a4d', last && n === node ? 5 : 3); }));
  const spot = (kind, extra, floor, lane, label) => { const b = document.createElement('button'); b.append(hallIcon(kind, 48)); if (extra) { const e = hallIcon(extra, 24); e.className = 'extra'; b.append(e); } b.style.left = (floor + .5) / (FLOORS + 1) * 100 + '%'; b.style.top = (lane + .5) / 3 * 100 + '%'; b.setAttribute('aria-label', label); b.title = label; b.dataset.kind = kind; board.append(b); return b; };
  const spots = new Map(); for (const n of run.map.flat()) { const b = spot(n.kind, n.extra, n.floor, n.lane, HALLS[n.kind].name + (n.extra ? ', ' + EXTRAS[n.extra].name : '')), open = ways.includes(n); spots.set(n, b); b.disabled = !open; b.className = open ? 'open' : done(n) ? n === node && !deeper ? 'done here' : 'done' : ''; if (open) b.onclick = () => go(n); }
  const gate = spot('wizard', null, FLOORS, 1, tr('Büyücünün kapısı')); gate.disabled = !last; spots.set(door, gate); if (last) { gate.className = 'open'; gate.onclick = () => go(door); }
  const row = $('panel').querySelector('.row'); row.before(board); row.className = 'cards ways';
  ways.forEach((n, i) => { const b = document.createElement('button'), el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; b.append(e); return e; }; b.id = 'way' + i; b.append(hallIcon(n.kind, 72)); el('b', infoOf(n.kind).name); el('span', infoOf(n.kind).text); if (n.extra) { const e = el('em', '', 'fusion ' + n.extra), t = document.createElement('i'), s = document.createElement('strong'); s.textContent = EXTRAS[n.extra].name; t.append(s, EXTRAS[n.extra].text); e.append(hallIcon(n.extra, 48), t); }
    const spotted = spots.get(n); b.onmouseenter = b.onfocus = () => spotted.classList.add('lit'); b.onmouseleave = b.onblur = () => spotted.classList.remove('lit'); b.onclick = () => go(n); row.append(b); });
}
const hallIcon = (kind, size) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / 24, size / 24); drawHallIcon(g, kind); return c; };

/** Short news at the bottom of the hall, one after another */
function news(dt) {
  if ((toastLeft -= dt) > 0) return; const box = $('toast'); if (!toasts.length) { box.hidden = true; return; }
  const [id, title, text] = toasts.shift(), words = document.createElement('div'), b = document.createElement('b'); b.textContent = tr(title); words.append(b, tr(text)); box.replaceChildren(...(id ? [icon(id, 72)] : []), words); box.className = id ? 'fused' : ''; box.hidden = false; toastLeft = 4.2;
}

/** One screen over the hall at a time. buttons: [label, action]. Words are translated here, unless they hold numbers. */
function show(screen) {
  const p = $('panel'); p.replaceChildren(); p.hidden = !screen; document.body.dataset.screen = screen?.name || ''; if (!screen) { document.activeElement?.blur(); return; }
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = tr(text); if (cls) e.className = cls; p.append(e); return e; };
  el('h1', screen.title); for (const t of screen.lines || []) el('p', t); const row = el('div', '', 'row');
  screen.buttons.forEach(([label, action], i) => { const b = document.createElement('button'); b.textContent = tr(label); b.id = 'button' + i; b.onclick = () => { sound.wake(); sound.play('click', { v: .5 }); action(); }; row.append(b); });
  if (screen.keys) el('p', screen.keys, 'keys'); if (screen.focus !== false) row.firstElementChild.focus({ preventScroll: true });
}
const menu = () => { mode = 'menu'; show({ name: 'menu', title: 'RokueQuest', lines: ['Rün bu salonda bir yerde saklı. Fenerin yaklaştıkça ısınır.', 'Silahın yok: atıl, kaç, düşmanları birbirine vurdur.', 'En altta büyücü bekliyor.'], buttons: [['Oyuna başla', newGame], ...(wide ? [['Tam ekran', fill]] : [])], keys: "Yürü: WASD ya da oklar. Ara: E'yi basılı tut. Atıl: Boşluk. Dur: Esc" }); homeHint(); };
function pause(on) {
  if (on && mode === 'play') { mode = 'pause'; show({ name: 'pause', title: 'Durdu', buttons: [['Devam et', () => pause(false)], ['Baştan başla', newGame]] }); listPowers(); }
  else if (!on && mode === 'pause') { mode = 'play'; show(null); }
}
function listPowers() {
  if (!run.powers.length) return; const list = document.createElement('div'); list.className = 'owned';
  for (const id of [...fusionsOf(run.powers), ...run.powers]) { const d = document.createElement('div'), t = document.createElement('span'), b = document.createElement('b'); b.textContent = nameOf(id); t.append(b, ' ' + textOf(id)); d.append(icon(id, 48), t); if (FUSIONS[id]) d.className = 'fused'; list.append(d); } $('panel').querySelector('.row').before(list);
}
function finish() {
  run.kills += world.kills; run.time += world.time; if (world.state === 'left' && world.boss) { won(); return; }
  if (world.state === 'left') { run.halls++; run.max = world.hero.max; run.hp = Math.min(run.max, world.hero.hp + 1); run.cards = { crowd: 2, spring: 0 }[run.node?.extra] ?? 1; if (run.cards) pick(); else chart(); return; }
  mode = 'over'; const kills = run.kills ? tr(', {0} düşman düşürdün', run.kills) : '';
  show({ name: 'lost', title: 'Fenerin söndü', lines: [`${BY[world.hurtBy] || tr('Karanlık seni yuttu')}.`, `${run.halls ? tr('{0} salon geçtin', run.halls) : tr('İlk salonda kaldın')}${kills}.`], buttons: world.boss ? [['Büyücüyü yeniden dene', enter], ['Baştan başla', newGame]] : [['Yeniden dene', newGame]], focus: false });
}
function won() {
  run.halls++; run.beaten++; run.hp = run.max; mode = 'won'; const m = Math.floor(run.time / 60), s = String(Math.floor(run.time % 60)).padStart(2, '0');
  show({ name: 'won', title: 'Büyücü düştü', lines: ['Rün artık senin. Zindana gün ışığı doluyor.', tr('Süre {0}, {1} salon, {2} düşman.', `${m}:${s}`, run.halls, run.kills)], buttons: [['Daha derine in', chart], ['Baştan başla', newGame]], focus: false }); listPowers();
}

function hud() {
  const { hp, max } = world.hero, box = $('hearts'); if (box.dataset.now !== hp + '/' + max) {
    box.dataset.now = hp + '/' + max; box.setAttribute('aria-label', tr('{0} can', hp));
    box.replaceChildren(...Array.from({ length: max }, (_, i) => { const c = document.createElement('canvas'); c.width = 13; c.height = 12; put(c.getContext('2d'), TILE[i < hp ? 'ui_heart_full' : 'ui_heart_empty'], 0, 0); return c; }));
  }
  const have = $('have'), now = world.powers.size + ':' + [...world.powers] + world.phoenix; if (have.dataset.now !== now) { have.dataset.now = now; have.replaceChildren(...[...world.powers].filter(p => p !== 'heart').map(p => { const c = icon(p, 48); c.title = nameOf(p); if (FUSIONS[p]) c.className = 'fused'; if (p === 'phoenix' && !world.phoenix) c.classList.add('spent'); return c; })); }
  const l = $('light'); l.firstElementChild.style.width = world.light * 100 + '%'; l.hidden = !!world.boss; const b = $('boss'), me = world.boss?.me; b.hidden = !me || me.state === 'gone'; if (me) { const left = me.state === 'dying' ? 0 : me.hp; b.className = world.boss.open ? 'open' : ''; b.setAttribute('aria-label', tr('Büyücü, {0} can', left)); [...b.querySelectorAll('i')].forEach((p, i) => p.classList.toggle('gone', i >= left)); } l.classList.toggle('low', world.light < .25 && !world.hall.rune.opened);
}

/** A phone is always played on its side. Held upright, or with the rotation locked, the game itself lies down. */
const touch = matchMedia('(pointer: coarse)'), alone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
function layout() {
  const w = innerWidth, h = innerHeight, flat = touch.matches && Math.min(w, h) < 520, turned = flat && h > w, { classList, style } = document.body, long = Math.max(w, h), short = Math.min(w, h);
  classList.toggle('flat', flat); classList.toggle('turned', turned); classList.toggle('tall', !flat && h >= w); input.turned = turned; style.setProperty('--w', long + 'px'); style.setProperty('--h', short + 'px'); if (flat) painter.fit(long, short); else if (painter.flat) painter.fit();
}
/** Android can hide its bars from a button. An iPhone cannot, there the game has to be on the home screen. */
const apple = /iPhone|iPod/.test(navigator.userAgent), wide = document.fullscreenEnabled && touch.matches && !alone && !apple, onPhone = apple && !alone && window.top === window;
const fill = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {}); };
const kept = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: k => { try { localStorage.setItem(k, '1'); } catch { /* private window */ } } };
function homeHint() {
  if (!onPhone || kept.get('rokuequest-home')) return; const p = document.createElement('p'), b = document.createElement('button'); p.id = 'home'; p.append(tr('Tam ekran için Paylaş, sonra Ana Ekrana Ekle')); b.textContent = '✕'; b.setAttribute('aria-label', tr('Kapat')); b.onclick = () => { kept.set('rokuequest-home'); p.remove(); }; p.append(b); $('panel').append(p);
}

let last = 0;
function step(dt) {
  if (mode !== 'pause') {
    if (mode === 'play') {
      // Two short steps instead of a long one, so a slow computer cannot walk through walls
      const n = Math.ceil(dt / .02), now = input.read(); for (let i = 0; i < n; i++) world.update(dt / n, now);
      for (const e of world.events.splice(0)) { painter.react(e, world); sound.react(e); const tell = e.type === 'act' ? GOAL[e.act] : e.type === 'shieldDown' ? BARE[e.act] : null; if (tell) { toasts = [[null, ...tell]]; toastLeft = .5; } if (e.type === 'bossHurt') { toasts = []; toastLeft = 0; } if (e.type === 'bossGone') toasts = [[null, 'Kapı açıldı', 'Işığa doğru yürü.']]; }
      if (world.state !== 'play') { endAt += dt; if (world.state === 'left' || endAt > 1.5) finish(); }
      hud(); if (mode === 'play') news(dt);
    } else if (mode === 'menu') { world.time += dt; painter.beat = Math.min(painter.beat, 1); }
    painter.deadAge = world.state === 'dead' ? (painter.deadAge ?? 0) + dt : undefined; painter.update(dt);
  }
  painter.draw(world); sound.tick();
}
function loop(now) { const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!window.game.manual) step(dt); requestAnimationFrame(loop); }

$('sound').onclick = e => { sound.wake(); toggleSound(); e.currentTarget.blur(); }; tellPage(); soundWord();
// A list that is longer than the screen: on a turned page the finger has to be followed by hand
{ let at = null; const panel = $('panel'); panel.addEventListener('pointerdown', e => { const list = input.turned && e.target.closest('.owned'); at = list ? { list, x: e.clientX } : null; }); panel.addEventListener('pointermove', e => { if (at) { at.list.scrollTop += e.clientX - at.x; at.x = e.clientX; } }); for (const end of ['pointerup', 'pointercancel']) panel.addEventListener(end, () => { at = null; }); }
$('stop').onclick = e => { e.currentTarget.blur(); pause(mode === 'play'); };
try {
  await loadArt(); painter = new Painter($('view'), matchMedia('(prefers-reduced-motion: reduce)').matches); painter.sheet = tiles; painter.whiteSheet = white; layout(); addEventListener('resize', layout);
  // For tests: lets a script look inside and move the clock itself
  window.game = { manual: false, step, sound, input, start, get world() { return world; }, set world(w) { world = w; }, get painter() { return painter; }, get mode() { return mode; }, get run() { return run; }, pick, chart, enter, newGame };
  start({}); $('title').hidden = true; world.foes = []; menu(); requestAnimationFrame(loop);
} catch (e) { console.error(e); show({ name: 'error', title: 'Oyun açılamadı', lines: ['Çizimler yüklenmedi. Sayfayı yenile.'], buttons: [['Yenile', () => location.reload()]] }); }
