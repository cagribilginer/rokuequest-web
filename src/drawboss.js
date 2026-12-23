// Everything the wizard's hall adds to the picture. These become methods of the Painter in draw.js.
import { T, makeRandom } from './hall.js';
import { ACT } from './boss.js';
import { ANIM, TILE, put, drawRune, drawFlame, wizardSheet, whiteWizard, coldFlame } from './art.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, rnd = (a, b) => a + Math.random() * (b - a);
const VIOLET = [176, 107, 255], ACTS = [[255, 140, 66], [90, 215, 235], [215, 226, 255]];
const colourOf = boss => boss.act < 0 ? VIOLET : ACTS[clamp(boss.act, 0, 2)];
const MAGIC = ['#b06bff', '#e0c2ff', '#6c3fb0'], SAYS = ['Yan!', 'Boğul!', 'Düş!'], HURT = ['', 'Yeter artık!', 'Bu nasıl olur?'];
const CX = 136, CY = 80;

export const BOSS = {
  /** A circle of signs cut into the floor */
  paintSigil(g) {
    const r = makeRandom(7), points = new Map(), dot = (x, y) => { x = Math.round(x); y = Math.round(y); points.set(x * 1000 + y, [x, y]); };
    const line = (x, y, u, v) => { const n = Math.ceil(Math.hypot(u - x, v - y)); for (let i = 0; i <= n; i++) dot(x + (u - x) * i / n, y + (v - y) * i / n); }, at = (a, k) => [CX + Math.cos(a) * 52 * k, CY + Math.sin(a) * 29 * k];
    for (const k of [1, .95, .72, .3]) for (let a = 0; a < 6.283; a += .008) dot(...at(a, k));
    for (let i = 0; i < 8; i++) line(...at(i * Math.PI / 4 + .39, .72), ...at((i + 3) * Math.PI / 4 + .39, .72));
    for (let i = 0; i < 16; i++) { const [x, y] = at(i * Math.PI / 8, .84); for (let v = -2; v <= 2; v++) for (let u = 0; u <= 1; u++) if (r.next() < .55) { dot(x + u, y + v); dot(x - u, y + v); } }
    const all = [...points.values()], paint = (c, colour, down = 0) => { c.fillStyle = colour; for (const [x, y] of all) c.fillRect(x, y + down, 1, 1); }; paint(g, '#0d0718', 1); paint(g, '#5d459a');
    // One glowing copy for each colour, so a frame needs one picture instead of a thousand points
    this.sigils = new Map([VIOLET, ...ACTS].map(c => { const s = document.createElement('canvas'); s.width = 17 * T; s.height = 10 * T; paint(s.getContext('2d'), `rgb(${c})`); return [c, s]; }));
  },
  /** The floor under everybody: glowing signs, tiles that are about to fall or burn */
  drawBossFloor(w) {
    const { g, clock } = this, { boss } = w, c = colourOf(boss), gone = boss.me.state === 'gone', pulse = gone ? 0 : boss.me.state === 'enter' ? clamp(1 - boss.t / ACT.enter, 0, 1) : boss.open ? .3 + .3 * Math.sin(clock * 9) : .5 + .16 * Math.sin(clock * 2.4);
    if (pulse > 0) { g.globalAlpha = pulse; g.drawImage(this.sigils.get(c), 0, 0); g.globalAlpha = 1; }
    for (const f of boss.falling) { const k = 1 - f.t / (ACT.crumble + .5), s = this.calm ? 0 : k * 1.3, x = f.x * T, y = f.y * T; g.fillStyle = '#0a0c1e'; g.fillRect(x, y, 16, 16); g.globalAlpha = 1 - k * .35; g.drawImage(this.back, 24 + x, 46 + y, 16, 16, x + rnd(-s, s), y + rnd(-s, s), 16, 16); g.globalAlpha = 1; g.strokeStyle = `rgba(10,12,30,${.4 + .6 * k})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 3, y); g.lineTo(x + 7, y + 6); g.lineTo(x + 5, y + 10); g.lineTo(x + 9, y + 16); g.moveTo(x + 7, y + 6); g.lineTo(x + 16, y + 4); g.stroke(); g.fillStyle = `rgba(255,90,80,${(.1 + .2 * k) * (.6 + .4 * Math.sin(clock * 20))})`; g.fillRect(x, y, 16, 16); }
    for (const f of boss.flares) if (!f.lit && f.t < 1.15) { const k = 1 - f.t / 1.15, x = f.x * T, y = f.y * T, i = 7 * (1 - k); g.fillStyle = `rgba(255,90,80,${.14 + .12 * k})`; g.fillRect(x + .5, y + .5, 15, 15); g.fillStyle = `rgba(255,120,90,${.3 + .3 * k})`; g.fillRect(x + 1 + i, y + 1 + i, 14 - i * 2, 14 - i * 2); }
  },
  /** Flames are sorted among the figures */
  bossFlames(w) { const { g, clock } = this; return w.boss.flares.filter(f => f.lit).map(f => [f.y * T + 14, () => { const k = clamp((ACT.lit + f.t) / ACT.lit, 0, 1), h = 1.75 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2); drawFlame(g, f.x * T + 5, f.y * T + 12, clock * 14 + f.x * 3 + f.y, h * .8, coldFlame); drawFlame(g, f.x * T + 11, f.y * T + 15, clock * 14 + f.x + f.y * 5, h, coldFlame); }]); },

  drawFigure(w, f) {
    const { g, clock } = this, { boss } = w, real = f === boss.me, casting = boss.cast?.by === f, k = casting ? 1 - boss.t / boss.cast.all : 0, state = boss.me.state, dying = state === 'dying' ? 1 - boss.t / ACT.dying : 0;
    let there = f.blink > 0 ? Math.abs(f.blink / ACT.blink * 2 - 1) : 1; if (state === 'enter') there = ease((ACT.enter - boss.t - .5) / .9); if (there <= .02) return;
    const lift = 7 + Math.sin(clock * 2.2 + f.perch) * 2.5 + (state === 'hurt' ? -3 : 0) + dying * 14, x = f.x + (dying && !this.calm ? rnd(-1, 1) * (1 + dying * 2) : 0), y = f.y - lift;
    if (real) this.shade(f.x, f.y, 10 * there); // His shadows cast none. That is how to tell them apart.
    const frame = f.hurt > .15 || state === 'hurt' || dying ? 8 : Math.floor(clock * 6 + f.perch) % 4, white = f.hurt > .35 || (dying > 0 && Math.sin(clock * (14 + dying * 40)) > 1 - dying * 1.6);
    const body = (dx, dy, alpha, sheet) => { g.save(); g.globalAlpha *= alpha; g.translate(x + dx, y + dy); g.scale(f.face * (there < 1 ? .3 + .7 * there : 1), there < 1 ? 2 - there : 1); if (state === 'hurt') g.rotate(-.18); else if (casting) g.rotate(-.08 + .16 * k); g.drawImage(sheet, frame * 32, 0, 32, 56, -16, -56, 32, 56); g.restore(); };
    const staff = () => { const up = casting ? 9 * ease(k * 2) : 0; g.save(); g.globalAlpha *= there * clamp(1 - dying * 2.5, 0, 1); g.translate(x + f.face * 13, dying * 30 + y - 14 - up); g.rotate(f.face * (state === 'hurt' ? .7 : casting ? .14 : .06 + Math.sin(clock * 2) * .03)); g.drawImage(wizardSheet, 288, 0, 16, 60, -8, -36, 16, 60); g.restore(); };
    g.save(); if (!real) g.globalAlpha = .8 + .12 * Math.sin(clock * 17 + f.perch);
    if (dying) { g.save(); g.translate(x, y - 24); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) { const a = clock * .7 + i * .524, l = (i % 2 ? 60 : 100) * dying; g.fillStyle = `rgba(255,236,190,${.25 * dying})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - .09) * l, Math.sin(a - .09) * l); g.lineTo(Math.cos(a + .09) * l, Math.sin(a + .09) * l); g.fill(); } g.restore(); }
    for (let i = 2; i > 0; i--) body(-f.face * i * 2, i * 2.5, .13, whiteWizard); staff(); body(0, 0, there, white ? whiteWizard : wizardSheet); g.restore();
    if (!this.calm && Math.random() < .25 * there) this.bits.push({ x: x + rnd(-9, 9), y: f.y, z: lift - 1, vx: rnd(-5, 5), vy: 0, vz: 6, life: .5, s: 1.5, c: MAGIC[Math.floor(rnd(0, 3))] });
  },
  /** Shield, gathering magic and marks stay readable in the dark */
  drawBossSigns(w) {
    const { g, clock } = this, { boss, hero } = w, { me } = boss, c = colourOf(boss), glow = (x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const heartOf = f => [f.x, f.y - 29 - Math.sin(clock * 2.2 + f.perch) * 2.5], shut = me.state === 'shield' || (me.state === 'enter' && boss.t < 1);
    if (shut && me.blink <= 0) {
      const [x, y] = heartOf(me), hit = Math.max(0, this.clang), q = g.createRadialGradient(x, y, 14, x, y, 32); q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(.75, `rgba(${c},${.12 + hit})`); q.addColorStop(1, `rgba(${c},${.5 + hit})`); g.save(); g.translate(x, y); g.scale(.82, 1); g.translate(-x, -y); g.fillStyle = q; g.beginPath(); g.arc(x, y, 31, 0, 7); g.fill(); g.strokeStyle = `rgba(${c},.9)`; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - 14, y - 18, 5, 2, -.8, 0, 7); g.fill(); g.restore();
      for (let i = 0; i < 6; i++) { const a = clock * 1.3 + i * 1.047, u = x + Math.cos(a) * 28, v = y + Math.sin(a) * 9 + 6; g.globalAlpha = Math.sin(a) > 0 ? 1 : .45; g.fillStyle = '#0d0718'; g.fillRect(u - 2.5, v - 3.5, 5, 7); g.fillStyle = `rgb(${c})`; g.fillRect(u - 1.5, v - 2.5, 3, 1); g.fillRect(u - .5, v - 2.5, 1, 5); if (i % 2) g.fillRect(u - 1.5, v + 1.5, 3, 1); } g.globalAlpha = 1;
    }
    if (boss.cast && boss.cast.kind !== 'ground') { const f = boss.cast.by, k = clamp(1 - boss.t / boss.cast.all, 0, 1), star = boss.cast.kind === 'star', x = f.x + f.face * 14, y = f.y - 7 - Math.sin(clock * 2.2 + f.perch) * 2.5 - 54, tone = star ? VIOLET : c; glow(x, y, 6 + 14 * k, tone, .9); g.fillStyle = '#fff'; g.fillRect(x - 1 - k, y - 1 - k, 2 + 2 * k, 2 + 2 * k); for (let i = 0; i < 7; i++) { const a = clock * 6 + i * .898, d = 20 * (1 - k) + 3; g.fillStyle = `rgb(${tone})`; g.fillRect(x + Math.cos(a) * d - 1, y + Math.sin(a) * d - 1, 2, 2); } }
    if (this.hurl) { const { x, y, u, v, t } = this.hurl, k = clamp(t / .4, 0, 1), px = x + (u - x) * k, py = y + (v - y) * k - Math.sin(k * Math.PI) * 26; glow(px, py, 26, [217, 255, 138], .9); drawRune(g, px, py, 1); }
    for (const s of w.shots) if (!(s.wait > 0)) { if (s.kind === 'star') this.drawStar(s, hero); if (s.kind === 'spark') { glow(s.x, s.y, 8, c, .8); for (let i = 1; i < 4; i++) { g.fillStyle = `rgba(${c},${.6 - i * .15})`; g.fillRect(s.x - Math.cos(s.a) * i * 3.5 - 1, s.y - Math.sin(s.a) * i * 3.5 - 1, 2, 2); } g.save(); g.translate(s.x, s.y); g.rotate(.785); g.fillStyle = '#1c0d2a'; g.fillRect(-3.4, -3.4, 6.8, 6.8); g.fillStyle = `rgb(${c})`; g.fillRect(-2.5, -2.5, 5, 5); g.fillStyle = '#fff'; g.fillRect(-1.2, -1.2, 2.4, 2.4); g.restore(); } }
  },
  drawStar(s, hero) {
    const { g, clock } = this, c = s.friend ? [255, 215, 106] : VIOLET, d = Math.hypot(s.x - hero.x, s.y - hero.y + 7); const q = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 22); q.addColorStop(0, `rgba(${c},.95)`); q.addColorStop(.4, `rgba(${c},.4)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(s.x - 22, s.y - 22, 44, 44);
    for (let i = 1; i < 8; i++) { const l = i * (s.friend ? 6 : 4), z = 7 - i * .8, v = Math.sin(clock * 12 - i) * 2; g.fillStyle = `rgba(${c},${.6 - i * .07})`; g.fillRect(s.x - Math.cos(s.a) * l - Math.sin(s.a) * v - z / 2, s.y - Math.sin(s.a) * l + Math.cos(s.a) * v - z / 2, z, z); }
    g.save(); g.translate(s.x, s.y); for (const [turn, r, tone] of [[clock * 3, 11, `rgb(${c})`], [-clock * 4, 8, '#fff']]) { g.save(); g.rotate(turn); g.fillStyle = tone; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * .36 : r; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.fill(); g.restore(); } g.restore();
    // A closing ring says when to dash
    if (!s.friend && d < 75) { const k = clamp((d - 18) / 57, 0, 1), now = d < 30; g.strokeStyle = now ? '#fff3c4' : `rgba(255,243,196,${.75 - k * .5})`; g.lineWidth = now ? 2 : 1; g.beginPath(); g.arc(s.x, s.y, 13 + 22 * k, 0, 7); g.stroke(); }
  },
  lightBoss(w, L, OX, OY) {
    const { boss } = w, c = colourOf(boss), { clock } = this, me = boss.me; if (me.state !== 'gone') { for (const f of [me, ...boss.shades]) { const there = f.blink > 0 ? Math.abs(f.blink / ACT.blink * 2 - 1) : 1; L.add(OX + f.x, OY + f.y - 26, 74 * there, [205, 170, 255], .85); } L.add(OX + CX, OY + CY, 74 + 6 * Math.sin(clock * 2), c, .55); if (me.state === 'dying') L.add(OX + me.x, OY + me.y - 26, 190 * (1 - boss.t / ACT.dying), [255, 236, 200], 1); }
    // Daylight falls down the stairs once he is gone
    if (me.state === 'gone') { const k = ease(this.doorAge / 1.6); L.add(OX + CX, OY + 10, 250 * k, [255, 238, 196], 1); L.add(OX + CX, OY + 96, 190 * k, [255, 226, 170], .8); }
    boss.flares.forEach((f, i) => { if (f.lit ? i % 3 === 0 : i % 5 === 0 && f.t < 1.15) L.add(OX + f.x * T + 8, OY + f.y * T + 6, f.lit ? 34 : 18, f.lit ? [200, 130, 255] : [255, 110, 90], f.lit ? .8 : .5); });
    for (const s of w.shots) if (s.kind === 'star') L.add(OX + s.x, OY + s.y, 62, s.friend ? [255, 215, 130] : [190, 130, 255], .95); if (this.hurl) L.add(OX + this.hurl.u, OY + this.hurl.v, 60, [217, 255, 138], .8);
  },
  reactBoss(e, w) {
    const me = w.boss?.me, c = w.boss && `rgb(${colourOf(w.boss)})`;
    switch (e.type) {
      case 'act': this.say(me.x, me.y - 40, SAYS[e.act], '#e0c2ff', 1.8); this.rings.push({ x: me.x, y: me.y - 24, t: 0, r: 90, c: colourOf(w.boss), boom: true }); this.shake = e.act === 2 ? 9 : 5; break;
      case 'comes': case 'goes': this.burst(e.x, e.y + 4, MAGIC, 12, 42, 14); break;
      case 'blink': case 'blinkIn': this.burst(e.x, e.y - 18, [...MAGIC, c], 18, 60, 16); break;
      case 'fan': this.rings.push({ x: e.x, y: e.y, t: 0, r: 18, c: colourOf(w.boss) }); break;
      case 'star': this.rings.push({ x: e.x, y: e.y, t: 0, r: 26, c: VIOLET }); this.shake = Math.max(this.shake, 2); break;
      case 'volley': this.rings.push({ x: e.x, y: e.y, t: 0, r: 30, c: VIOLET, boom: true }); this.say(me.x, me.y - 40, 'O kadar kolay değil', '#e0c2ff', 1); this.shake = 4; break;
      case 'shielded': this.clang = .5; this.burst(e.x, e.y - 24, ['#fff', c], 10, 70, 8); this.say(e.x, e.y - 40, 'Kalkan tuttu', '#c3aaa8', .9); break;
      case 'shieldDown': this.hurl = { x: e.from.x, y: e.from.y - 8, u: e.x, v: e.y - 28, t: 0, act: e.act }; this.burst(e.from.x, e.from.y, ['#d9ff8a', '#8fcf4a', '#fff3c4'], 26, 70, 26); break;
      case 'shade': this.burst(e.x, e.y - 20, MAGIC, 40, 90, 20); this.say(e.x, e.y - 30, 'Gölgeydi', '#e0c2ff', 1.2); break;
      case 'bossHurt': this.rings.push({ x: e.x, y: e.y - 24, t: 0, r: 100, c: [255, 215, 106], boom: true }); this.burst(e.x, e.y - 20, ['#ffd76a', '#fff3c4', ...MAGIC], 60, 150, 34); this.shake = 11; this.say(e.x, e.y - 40, HURT[3 - e.left] || 'Fenerin... çok parlak', '#ffd76a', 2); break;
      case 'bossGone': for (const r of [60, 120, 190]) this.rings.push({ x: e.x, y: e.y - 34, t: 0, r, c: [255, 236, 190], boom: true }); this.burst(e.x, e.y - 30, ['#ffd76a', '#fff3c4', '#ffffff', ...MAGIC], 130, 190, 46); this.shake = 14; break;
      case 'flare': this.shake = Math.max(this.shake, 1.5); break;
      case 'hiss': if (Math.random() < .5) this.burst(e.x, e.y, ['#dffcff', '#9fe6ee'], 3, 14, 16); break;
      case 'crumble': this.falls.push({ s: TILE.floor_1, x: e.x, y: e.y + 6, face: Math.random() < .5 ? 1 : -1, t: 0 }); this.burst(e.x, e.y, ['#5d5478', '#3a3154'], 5, 30, 8); this.shake = Math.max(this.shake, 5); break;
    }
  },
  updateBoss(dt) { this.clang = Math.max(0, (this.clang || 0) - dt * 2); if (this.hurl && (this.hurl.t += dt) > .4) { const { u, v, act } = this.hurl; this.hurl = null; this.rings.push({ x: u, y: v, t: 0, r: 46, c: ACTS[act], boom: true }); this.burst(u, v + 6, ['#ffffff', `rgb(${ACTS[act]})`, '#e0c2ff'], 46, 130, 24); this.say(u, v - 20, 'Kalkanım!', '#e0c2ff', 1.4); this.shake = 8; } },
};
