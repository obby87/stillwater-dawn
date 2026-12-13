// Keyboard and mouse, translated into game intent. One button does the
// fishing (Space or mouse): hold to charge, release to cast, press on the
// plunge to strike, hold to reel, release to give line. Number keys pick a
// spot, B cycles bait, L opens the ledger/shop, P pauses, M mutes.

import { W, H, SPOTS } from './lake.js';

export class Input {
  constructor(canvas, game, hooks) {
    this.canvas = canvas;
    this.game = game;
    this.hooks = hooks; // {onFirstGesture, onMute, onShopClick(x,y), onAnyKey}
    this.mouse = { x: W / 2, y: H / 2, down: false };
    this.keys = new Set();
    this.bind();
  }

  toStage(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / W, rect.height / H);
    const ox = (rect.width - W * scale) / 2;
    const oy = (rect.height - H * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  bind() {
    const g = this.game;
    window.addEventListener('keydown', (e) => {
      this.hooks.onFirstGesture();
      const key = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(key);
      if (key === ' ') { g.press(); return; }
      if (key === 'p' || key === 'escape') {
        if (g.phase === 'ledger' && key === 'escape') g.closeLedger();
        else if (g.phase !== 'title') g.paused = !g.paused;
        return;
      }
      if (key === 'm') { this.hooks.onMute(); return; }
      if (key === 'l' || key === 'tab') {
        e.preventDefault();
        if (g.phase === 'ledger') g.closeLedger(); else g.openLedger();
        return;
      }
      if (key === 'b') { g.cycleBait(); return; }
      if (key === 'r' && (g.phase === 'dayend' || g.paused)) { g.paused = false; g.startDay(); return; }
      const spot = SPOTS.find((s) => s.key === key);
      if (spot) g.chooseSpot(spot.id);
      // ledger/shop number keys buy the listed item
      if (g.phase === 'ledger' && /^[1-9]$/.test(key)) this.hooks.onShopKey(Number(key) - 1);
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys.delete(key);
      if (key === ' ') this.game.release();
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = this.toStage(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (this.game.phase === 'idle' || this.game.phase === 'charging') this.game.aimTo(p.y);
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.hooks.onFirstGesture();
      const p = this.toStage(e);
      this.mouse.down = true; this.mouse.x = p.x; this.mouse.y = p.y;
      const g2 = this.game;
      if (g2.phase === 'ledger') { this.hooks.onShopClick(p.x, p.y); return; }
      if (g2.phase === 'idle') {
        const spot = SPOTS.find((s) => Math.abs(p.x - s.x) < s.rx && Math.abs(p.y - s.y) < 46);
        if (spot && e.detail === 2) { g2.chooseSpot(spot.id); return; }
        g2.aimTo(p.y);
      }
      g2.press();
    });
    window.addEventListener('pointerup', () => {
      if (this.mouse.down) { this.mouse.down = false; this.game.release(); }
    });
  }

  // Held-key aim adjustment, polled each frame.
  poll(dt) {
    const g = this.game;
    if (g.phase !== 'idle' && g.phase !== 'charging') return;
    if (this.keys.has('arrowup') || this.keys.has('w')) g.aimTo(g.aimY - 130 * dt);
    if (this.keys.has('arrowdown') || this.keys.has('s')) g.aimTo(g.aimY + 130 * dt);
    if (this.keys.has('arrowleft') || this.keys.has('a')) this.stepSpot(-1);
    if (this.keys.has('arrowright') || this.keys.has('d')) this.stepSpot(1);
  }
  stepSpot(dir) {
    const g = this.game;
    if (g.phase !== 'idle') return;
    const i = SPOTS.findIndex((s) => s.id === g.spotId);
    const next = SPOTS[Math.max(0, Math.min(SPOTS.length - 1, i + dir))];
    if (next.id !== g.spotId) { g.chooseSpot(next.id); this.keys.clear(); }
  }
}
