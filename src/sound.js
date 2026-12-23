// Plays the recorded sounds. Loud enough, never the same twice, and panned to where they happen.
const COUNT = { step: 5, dash: 3, rustle: 2, latch: 1, chest: 2, wood: 3, glass: 2, bone: 2, ping: 1, rune: 1, door: 1, doorCreak: 1, bowDraw: 2, bowShot: 2, arrowHit: 1, swordUp: 2, swing: 3, armor: 2, foeHurt: 1, die: 1, heroHurt: 1, bite: 2, appear: 1, heal: 1, click: 1, relight: 1, boom: 1, blaze: 2, roar: 2, stomp: 1, crash: 2, cast: 1, orb: 1, stun: 1, mirror: 1, kick: 1, goblin: 2, flash: 1, splash: 2, wind: 1, spell: 2, crumble: 2, growl: 1, shatter: 1, blink: 1 };
export class Sound {
  constructor() { this.buffers = {}; this.muted = false; this.played = 0; try { this.muted = localStorage.getItem('rokue-muted') === '1'; } catch { /* Private window */ } }
  /** Browsers allow sound only after a touch or a key */
  wake() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; }
    try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    this.master = this.ac.createGain(); this.master.gain.value = this.muted ? 0 : 1; const limit = this.ac.createDynamicsCompressor(); this.master.connect(limit).connect(this.ac.destination); this.ac.resume();
    const get = async n => { const r = await fetch(`assets/audio/${n}.mp3`); if (!r.ok) throw new Error(n); return new Promise(async (ok, no) => this.ac.decodeAudioData(await r.arrayBuffer(), ok, no)); };
    this.ready = Promise.all(Object.entries(COUNT).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => get(k + i).then(b => { (this.buffers[k] ||= [])[i] = b; }, e => console.warn('Sound missing', k + i, e)))));
    this.get = get; this.track(this.wanted || 'hall');
  }
  /** Changes the music. The old piece fades away while the new one comes in. */
  track(name) {
    this.wanted = name; if (!this.ac || this.name === name) return; const { ac } = this, load = (this.tracks ||= {})[name] ||= this.get(name);
    load.then(b => { if (this.wanted !== name || this.name === name) return; for (const p of this.playing || []) { p.g.gain.cancelScheduledValues(ac.currentTime); p.g.gain.setTargetAtTime(0, ac.currentTime, .5); p.s.stop(ac.currentTime + 3); } this.playing = []; this.name = name; this.music = b; this.loop(name === 'hall' ? 5 : 1.2); }, e => console.warn('Music missing', name, e));
  }
  /** Two copies of the track cross over each other, so the loop has no seam */
  loop(rise = 5) { const { ac, music } = this, s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .05, fade = 5; s.buffer = music; s.connect(g).connect(this.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + rise); g.gain.setValueAtTime(.55, t + music.duration - fade); g.gain.linearRampToValueAtTime(0, t + music.duration); s.start(t); const p = { s, g }; (this.playing ||= []).push(p); s.onended = () => { s.disconnect(); this.playing = this.playing.filter(q => q !== p); }; this.next = t + music.duration - fade; }
  tick() { if (this.music && this.ac.currentTime > this.next) this.loop(); }
  play(name, { v = 1, x = 120, rate = 1, vary = .07, after = 0 } = {}) {
    const list = this.buffers[name]?.filter(Boolean); if (!list?.length || this.muted) return; const { ac } = this, s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = list[Math.floor(Math.random() * list.length)]; s.playbackRate.value = rate * (1 + (Math.random() - .5) * 2 * vary); g.gain.value = v; s.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, (x - 120) / 150)); g.connect(p).connect(this.master); } else g.connect(this.master);
    s.start(ac.currentTime + after); this.played++;
  }
  mute(on) { this.muted = on; if (this.ac) this.master.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, .03); try { localStorage.setItem('rokue-muted', on ? '1' : '0'); } catch { /* Private window */ } }
  react(e) {
    const { x } = e;
    switch (e.type) {
      case 'step': if (e.wet) this.play('splash', { v: .2, x, rate: 1.3, vary: .15 }); else this.play('step', { v: .22, x, vary: .12 }); break;
      case 'dash': this.play('dash', { v: .7, x }); break;
      case 'ping': this.play('ping', { v: .1 + .3 * e.heat, rate: .6 + .7 * e.heat, vary: 0 }); break;
      case 'rustle': this.play('rustle', { v: .6, x }); break;
      case 'open': if (e.thing.kind === 'chest') { this.play('latch', { v: .5, x }); this.play('chest', { v: .6, x, after: .05 }); } else if (e.thing.kind === 'pillar') this.play('wood', { v: .7, x, rate: .55 }); else this.play({ crate: 'wood', flask: 'glass', skull: 'bone' }[e.thing.kind], { v: .9, x }); break;
      case 'heal': this.play('heal', { v: .8, x }); break;
      case 'mimic': this.play('bite', { v: 1, x }); break;
      case 'rune': this.play('rune', { v: 1, x }); [0, 4, 7, 12].forEach((n, i) => this.play('ping', { v: .4, rate: 2 ** (n / 12), vary: 0, after: .15 + i * .13 })); this.play('relight', { v: .5, after: .1 }); break;
      case 'door': this.play('doorCreak', { v: .7 }); this.play('door', { v: 1, after: .15 }); break;
      case 'bowDraw': this.play('bowDraw', { v: .55, x }); break;
      case 'bowShot': this.play('bowShot', { v: .8, x }); break;
      case 'arrowHit': this.play('arrowHit', { v: .4, x }); break;
      case 'wind': e.foe.kind === 'mimic' ? this.play('bite', { v: .5, x, rate: 1.3 }) : this.play('swordUp', { v: .7, x }); break;
      case 'swing': this.play(e.foe.kind === 'mimic' ? 'bite' : 'swing', { v: .9, x }); break;
      case 'foeHurt': this.play('foeHurt', { v: .6, x }); this.play('armor', { v: .6, x }); break;
      case 'die': this.play('die', { v: .8, x }); this.play('armor', { v: .5, x }); break;
      case 'heroHurt': this.play('heroHurt', { v: 1, x }); break;
      case 'appear': this.play('appear', { v: .5, x }); break;
      case 'gustWarn': this.play('wind', { v: .35, rate: 1.4 }); break;
      case 'gust': this.play('wind', { v: .8, rate: 1 }); this.play('wind', { v: .5, rate: .8, after: .7 }); break;
      case 'tideWarn': this.play('splash', { v: .5, rate: .6 }); break;
      case 'tide': [0, .15, .35].forEach((after, i) => this.play('splash', { v: .6, rate: .6 + i * .12, after })); break;
      case 'ebb': this.play('splash', { v: .35, rate: .8 }); break;
      case 'ventWarn': this.play('stun', { v: .12, x, rate: .7 }); break;
      case 'vent': this.play('blaze', { v: .45, x, rate: .85 }); break;
      case 'fall': this.play('dash', { v: .8, x, rate: .6 }); break;
      case 'foeFall': this.play('dash', { v: .8, x, rate: .6 }); this.play('die', { v: .7, x, rate: .8 }); break;
      case 'drop': this.play('dash', { v: .4, x, rate: .8 }); break;
      case 'douse': this.play('splash', { v: .7, x, rate: 1.1 }); this.play('orb', { v: .3, x, rate: 1.8 }); break;
      case 'drink': this.play('heal', { v: .9, x }); this.play('splash', { v: .5, x }); break;
      case 'alarm': this.play('doorCreak', { v: .9, rate: .7, vary: 0 }); this.play('crash', { v: .5, rate: .6 }); break;
      case 'lift': this.play('goblin', { v: .6, x }); break;
      case 'throw': this.play('dash', { v: .6, x, rate: 1.2 }); this.play('blaze', { v: .3, x, rate: 1.6 }); break;
      case 'land': this.play('kick', { v: .3, x, rate: .8 }); break;
      case 'kick': this.play('kick', { v: .9, x }); break;
      case 'boom': this.play('boom', { v: 1, x, rate: .8 }); this.play('blaze', { v: .8, x, rate: .7 }); break;
      case 'roar': this.play('roar', { v: .8, x }); break;
      case 'charge': for (let i = 0; i < 5; i++) this.play('stomp', { v: .5, x, after: i * .16 }); break;
      case 'crash': this.play('crash', { v: 1, x }); this.play('boom', { v: .5, x, rate: 1.2 }); break;
      case 'cast': this.play('cast', { v: .6, x }); break;
      case 'orb': this.play('orb', { v: .7, x }); break;
      case 'fizzle': this.play('orb', { v: .4, x, rate: 1.5 }); break;
      case 'stun': this.play('stun', { v: .35, x }); break;
      case 'reflect': this.play('mirror', { v: .8, x }); break;
      case 'shock': this.play('boom', { v: .5, x, rate: 1.3 }); break;
      case 'blast': this.play('boom', { v: .8, x }); this.play('blaze', { v: .6, x }); break;
      case 'storm': this.play('blaze', { v: .55, x, rate: 1.1 }); break;
      case 'flash': this.play('flash', { v: .5, x }); break;
      case 'phoenix': this.play('blaze', { v: 1, x, rate: .7 }); this.play('rune', { v: .9 }); break;
      case 'fusion': [0, 5, 7, 12, 16].forEach((n, i) => this.play('ping', { v: .5, rate: 2 ** (n / 12), vary: 0, after: .1 + i * .1 })); this.play('blaze', { v: .5, after: .3 }); break;
      case 'dark': this.play('relight', { v: .6, rate: .6 }); break;
      case 'act': this.play('growl', { v: 1, x, rate: .6 }); this.play('roar', { v: .6, x, rate: .55 }); if (e.act === 1) [0, .2, .45].forEach((after, i) => this.play('splash', { v: .7, rate: .5 + i * .1, after })); if (e.act === 2) this.play('wind', { v: .8, rate: .8, after: .4 }); break;
      case 'blink': this.play('blink', { v: .55, x }); break;
      case 'bossCast': this.play('cast', { v: .55, x, rate: e.kind === 'star' ? .75 : .95 }); break;
      case 'fan': this.play('spell', { v: .7, x }); break;
      case 'star': this.play('spell', { v: .9, x, rate: .7 }); this.play('orb', { v: .5, x, rate: .8 }); break;
      case 'volley': this.play('mirror', { v: .9, x, rate: .8 }); this.play('growl', { v: .8, x, rate: .8 }); break;
      case 'shielded': this.play('mirror', { v: .6, x, rate: .7 }); break;
      case 'shieldDown': this.play('rune', { v: .9 }); this.play('shatter', { v: 1, x, after: .4 }); this.play('glass', { v: .9, x, rate: .7, after: .42 }); this.play('boom', { v: .6, x, after: .4 }); break;
      case 'shade': this.play('orb', { v: .7, x, rate: 1.4 }); this.play('blink', { v: .6, x, rate: .7 }); break;
      case 'bossHurt': this.play('boom', { v: 1, x, rate: .7 }); this.play('die', { v: .9, x, rate: .6 }); this.play('growl', { v: 1, x, rate: .5 }); if (!e.left) [0, .6, 1.1, 1.5, 1.8, 2.1, 2.35, 2.6].forEach(after => this.play('spell', { v: .5, x, after, rate: .8 + after * .3 })); break;
      case 'bossGone': this.play('boom', { v: 1, x, rate: .5 }); this.play('relight', { v: 1, after: .1 }); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.play('ping', { v: .5, rate: 2 ** (n / 12), vary: 0, after: .25 + i * .14 })); this.track('hall'); break;
      case 'flareWarn': this.play('stun', { v: .22, x, rate: .55 }); break;
      case 'flare': if (this.ac && this.ac.currentTime > (this.flareAt || 0)) { this.flareAt = this.ac.currentTime + .1; this.play('blaze', { v: .45, x, rate: .8 }); } break;
      case 'hiss': if (Math.random() < .12) this.play('splash', { v: .25, x, rate: 1.5 }); break;
      case 'crumble': this.play('crumble', { v: .6, x, rate: .8 }); break;
      case 'comes': this.play('wood', { v: .25, x }); break;
      case 'left': this.play('step', { v: .5 }); break;
    }
  }
}
