// Keyboard and touch, both end up as the same three wishes: move, search, dash.
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
export class Input {
  constructor({ stick, use, dash }, on) {
    this.keys = new Set(); this.stick = { x: 0, y: 0 }; this.touchUse = false; this.on = on; this.turned = false; // turned: the page is drawn a quarter turn clockwise
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (MOVE[e.code] || (e.code === 'Space' && on.playing())) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); on.any(); if (e.code === 'Space') on.dash(); else if (e.code === 'Escape' || e.code === 'KeyP') on.pause(); else if (e.code === 'KeyM') on.mute(); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.release(); on.away(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) on.away(); });
    // Two thumbs or quick taps must not zoom the page. Safari does not listen to the page's own settings, so the gestures are stopped here.
    // A single touch on a button or a list goes through: clicks and scrolling need it.
    const stop = e => { if (e.cancelable) e.preventDefault(); }; for (const g of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(g, stop, { passive: false });
    for (const t of ['touchstart', 'touchmove']) document.addEventListener(t, e => { const at = e.target.closest?.('button, .owned'); if (e.touches.length > 1 || !at || at.closest('#pad')) stop(e); }, { passive: false });
    const nub = stick.firstElementChild, drag = e => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 45, y = (e.clientY - r.top - r.height / 2) / 45; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } if (this.turned) [x, y] = [y, -x]; this.stick = d < .25 ? { x: 0, y: 0 } : { x, y }; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
    stick.onpointerdown = e => { stick.setPointerCapture(e.pointerId); on.any(); drag(e); }; stick.onpointermove = e => { if (stick.hasPointerCapture(e.pointerId)) drag(e); };
    stick.onpointerup = stick.onpointercancel = () => { this.stick = { x: 0, y: 0 }; nub.style.transform = ''; };
    dash.onpointerdown = () => on.dash(); use.onpointerdown = e => { use.setPointerCapture(e.pointerId); this.touchUse = true; }; use.onpointerup = use.onpointercancel = () => { this.touchUse = false; };
  }
  release() { this.keys.clear(); this.touchUse = false; }
  read() { let { x, y } = this.stick; for (const k of this.keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; } const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } return { x, y, use: this.keys.has('KeyE') || this.touchUse }; }
}
