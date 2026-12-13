// Canvas rendering: a dawn lake painted from gradients and shapes — sky and
// sun that travel with the clock, pine shore, reeds, the fallen log, lily
// pads, the deep hole, a dock and angler, line, bobber and fish. HUD, title,
// catch card, ledger/shop and day-end screens live here too. No images.

import { Rng, clamp, lerp, smooth } from './rng.js';
import { W, H, HORIZON, DOCK, SPOTS, spotById, paletteAt, clockText, PHASE_NAMES } from './lake.js';
import { ledgerRows, dayTotals, dayRating, shopItems } from './shop.js';

// Fixed scenery, seeded once so every frame (and screenshot) agrees.
const scenery = (() => {
  const r = new Rng('stillwater-scenery');
  const trees = [], reeds = [], lilies = [], sparkles = [], clouds = [], stars = [];
  for (let x = -10; x < W + 20; x += r.range(13, 30)) trees.push({ x, h: r.range(34, 86), w: r.range(12, 24), tone: r.next() });
  for (let i = 0; i < 90; i++) reeds.push({ x: 330 + r.range(-120, 130), h: r.range(38, 92), lean: r.range(-7, 7), tone: r.next() });
  for (let i = 0; i < 46; i++) reeds.push({ x: 118 + r.range(-70, 60), h: r.range(30, 70), lean: r.range(-6, 6), tone: r.next() });
  for (let i = 0; i < 26; i++) lilies.push({ x: 1086 + r.range(-150, 160), y: 368 + r.range(-40, 52), r: r.range(9, 22), flower: r.chance(0.22) });
  for (let i = 0; i < 130; i++) sparkles.push({ x: r.range(0, W), y: r.range(HORIZON + 12, H - 14), p: r.range(0, 6.28), s: r.range(4, 15) });
  for (let i = 0; i < 7; i++) clouds.push({ x: r.range(0, W), y: r.range(18, 104), s: r.range(0.7, 1.7), v: r.range(2, 6) });
  for (let i = 0; i < 90; i++) stars.push({ x: r.range(0, W), y: r.range(4, 130), r: r.range(0.6, 1.7), p: r.range(0, 6.28) });
  return { trees, reeds, lilies, sparkles, clouds, stars };
})();

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
function text(ctx, str, x, y, { size = 15, weight = 600, color = '#f4efe2', align = 'left', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(4,12,20,0.55)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}
function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.fillStyle = `rgba(10,24,36,${alpha})`;
  ctx.strokeStyle = 'rgba(244,222,178,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function bar(ctx, x, y, w, h, t, color, bg = 'rgba(255,255,255,0.16)') {
  ctx.save();
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  if (t > 0) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * clamp(t, 0, 1)), h, h / 2); ctx.fill();
  }
  ctx.restore();
}

// ---- the fish -------------------------------------------------------------
export function drawFish(ctx, species, x, y, len, angle = 0, t = 0, alpha = 1, flip = false) {
  const wiggle = Math.sin(t * 7) * 0.09;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);   // head toward the angler, belly still down
  ctx.globalAlpha = alpha;
  const long = species.pattern === 'eel' ? 0.15 : species.pattern === 'pike' ? 0.22 : 0.30;
  const hgt = len * long;
  // tail
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -hgt * (0.9 + wiggle), -len * 0.66, -hgt * 1.05);
  ctx.quadraticCurveTo(-len * 0.56, 0, -len * 0.66, hgt * 1.05);
  ctx.quadraticCurveTo(-len * 0.62, hgt * (0.9 - wiggle), -len * 0.42, 0);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -hgt, 0, hgt);
  grad.addColorStop(0, species.body); grad.addColorStop(0.62, species.body); grad.addColorStop(1, species.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  const snout = species.pattern === 'pike' ? len * 0.58 : len * 0.5;
  ctx.moveTo(snout, 0);
  ctx.quadraticCurveTo(len * 0.28, -hgt, -len * 0.1, -hgt * 0.92);
  ctx.quadraticCurveTo(-len * 0.44, -hgt * 0.55, -len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.44, hgt * 0.55, -len * 0.1, hgt * 0.92);
  ctx.quadraticCurveTo(len * 0.28, hgt, snout, 0);
  ctx.fill();
  ctx.save(); ctx.clip();
  // patterns
  ctx.fillStyle = species.stripe;
  if (species.pattern === 'bars') {
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = alpha * 0.55;
      ctx.beginPath(); ctx.ellipse(len * (0.24 - i * 0.15), 0, len * 0.045, hgt, 0.25, 0, 6.29); ctx.fill();
    }
  } else if (species.pattern === 'spots' || species.pattern === 'pike') {
    const r = new Rng(species.id);
    ctx.globalAlpha = alpha * 0.8;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc(r.range(-len * 0.4, len * 0.4), r.range(-hgt * 0.75, hgt * 0.4), len * r.range(0.012, 0.03), 0, 6.29);
      ctx.fill();
    }
  } else if (species.pattern === 'scales' || species.pattern === 'koi') {
    ctx.strokeStyle = species.stripe; ctx.lineWidth = Math.max(1, len * 0.008);
    ctx.globalAlpha = alpha * (species.pattern === 'koi' ? 0.35 : 0.5);
    for (let row = -2; row <= 2; row++) for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.34 - i * 0.13) + (row % 2) * len * 0.05, row * hgt * 0.36, len * 0.075, 0.2, 2.9);
      ctx.stroke();
    }
    if (species.pattern === 'koi') {
      ctx.fillStyle = '#fff6e0'; ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath(); ctx.ellipse(len * 0.1, -hgt * 0.34, len * 0.11, hgt * 0.34, 0.4, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-len * 0.24, hgt * 0.3, len * 0.09, hgt * 0.3, -0.3, 0, 6.29); ctx.fill();
    }
  } else if (species.pattern === 'eel') {
    ctx.globalAlpha = alpha * 0.5; ctx.fillRect(-len * 0.46, -hgt * 0.22, len * 0.96, hgt * 0.3);
  }
  ctx.restore();
  // dorsal + pectoral fins
  ctx.fillStyle = species.fin; ctx.globalAlpha = alpha * 0.92;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -hgt * 0.82);
  ctx.quadraticCurveTo(-len * 0.05, -hgt * 1.3, -len * 0.3, -hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.05, -hgt * 0.95, len * 0.16, -hgt * 0.82);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.18, hgt * 0.55, len * 0.13, hgt * 0.34, 0.7 + wiggle, 0, 6.29);
  ctx.fill();
  // gill + eye + mouth; catfish whiskers
  ctx.strokeStyle = 'rgba(20,30,34,0.45)'; ctx.lineWidth = Math.max(1, len * 0.01);
  ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.72, -1.1, 1.1); ctx.stroke();
  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = species.belly; ctx.lineWidth = Math.max(1.2, len * 0.012);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(len * 0.46, s * hgt * 0.3);
      ctx.quadraticCurveTo(len * 0.66, s * hgt * 0.75, len * 0.8, s * hgt * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(len * 0.44, s * hgt * 0.45);
      ctx.quadraticCurveTo(len * 0.6, s * hgt * 1.05, len * 0.72, s * hgt * 0.95); ctx.stroke();
    }
  }
  ctx.fillStyle = '#10181d';
  ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.28, Math.max(1.6, len * 0.032), 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(len * 0.39, -hgt * 0.34, Math.max(0.7, len * 0.012), 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,34,0.6)';
  ctx.beginPath(); ctx.arc(len * 0.47, hgt * 0.12, len * 0.045, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}

// ---- scene ----------------------------------------------------------------
function drawSky(ctx, game, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 30);
  grad.addColorStop(0, pal.skyTop); grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, HORIZON + 30);
  // stars fade as the day brightens
  const starAlpha = clamp(1 - Math.sin(pal.sunT * Math.PI) * 2.4, 0, 0.85);
  if (starAlpha > 0.02) {
    for (const s of scenery.stars) {
      ctx.fillStyle = `rgba(240,244,255,${starAlpha * (0.5 + 0.5 * Math.sin(game.time * 1.6 + s.p))})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
    }
  }
  // sun travels an arc; its reflection is drawn on the water
  const sunX = lerp(150, 1130, pal.sunT);
  const sunY = HORIZON - 16 - Math.sin(pal.sunT * Math.PI) * 128;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, pal.sun); glow.addColorStop(0.18, pal.sun + ''); glow.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280); ctx.restore();
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 21, 0, 6.29); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,246,235,0.5)';
  for (const c of scenery.clouds) {
    const x = ((c.x + game.time * c.v) % (W + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 62 * c.s, 13 * c.s, 0, 0, 6.29);
    ctx.ellipse(x + 38 * c.s, c.y + 5 * c.s, 44 * c.s, 10 * c.s, 0, 0, 6.29);
    ctx.ellipse(x - 42 * c.s, c.y + 6 * c.s, 40 * c.s, 9 * c.s, 0, 0, 6.29);
    ctx.fill();
  }
  // far hills + pine shore
  ctx.fillStyle = pal.hill;
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, HORIZON - 34 - Math.sin(x * 0.006 + 2) * 26 - Math.sin(x * 0.017) * 9);
  ctx.lineTo(W, HORIZON); ctx.closePath(); ctx.fill();
  for (const tree of scenery.trees) {
    const base = HORIZON + 4;
    ctx.fillStyle = tree.tone > 0.5 ? 'rgba(24,44,40,0.92)' : 'rgba(30,56,48,0.92)';
    ctx.beginPath();
    ctx.moveTo(tree.x, base - tree.h);
    ctx.lineTo(tree.x - tree.w / 2, base);
    ctx.lineTo(tree.x + tree.w / 2, base);
    ctx.closePath(); ctx.fill();
  }
  return { sunX, sunY };
}

function drawWater(ctx, game, pal, sunX) {
  const grad = ctx.createLinearGradient(0, HORIZON, 0, H);
  grad.addColorStop(0, pal.waterTop); grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // sun glitter path
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 8 + i * 6.1;
    const spread = 14 + i * 2.6;
    const wob = Math.sin(game.time * 2.2 + i * 1.7) * spread * 0.5;
    ctx.fillStyle = `rgba(255,205,140,${0.34 - i * 0.005})`;
    ctx.fillRect(sunX + wob - spread / 2, y, spread, 2.2);
  }
  ctx.restore();
  // drifting sparkles + slow current lines
  for (const s of scenery.sparkles) {
    const a = 0.1 + 0.16 * (0.5 + 0.5 * Math.sin(game.time * 1.9 + s.p));
    ctx.fillStyle = `rgba(225,242,248,${a})`;
    ctx.fillRect(s.x + Math.sin(game.time * 0.5 + s.p) * 6, s.y, s.s, 1.6);
  }
  ctx.strokeStyle = 'rgba(220,240,246,0.13)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    const y = HORIZON + 26 + i * 30;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 48) {
      const yy = y + Math.sin(x * 0.012 + game.time * 0.8 + i * 2) * 2.4;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // dawn/dusk mist bands
  if (pal.mist > 0.03) {
    for (let i = 0; i < 4; i++) {
      const y = HORIZON + 16 + i * 30;
      const grad2 = ctx.createLinearGradient(0, y - 13, 0, y + 13);
      grad2.addColorStop(0, 'rgba(238,242,246,0)');
      grad2.addColorStop(0.5, `rgba(238,242,246,${pal.mist * 0.4})`);
      grad2.addColorStop(1, 'rgba(238,242,246,0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(((game.time * (4 + i * 2)) % 300) - 300, y - 13, W + 300, 26);
    }
  }
}

function drawSpots(ctx, game) {
  const showLabels = ['idle', 'charging', 'title'].includes(game.phase);
  for (const spot of SPOTS) {
    const active = spot.id === game.spotId;
    // depth shading + breathing ring
    const grad = ctx.createRadialGradient(spot.x, spot.y, 6, spot.x, spot.y, spot.rx);
    grad.addColorStop(0, `rgba(8,26,40,${0.16 + spot.depth * 0.3})`);
    grad.addColorStop(1, 'rgba(8,26,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(spot.x, spot.y, spot.rx, spot.ry + 16, 0, 0, 6.29); ctx.fill();
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2 + spot.x);
    ctx.strokeStyle = active ? `rgba(255,214,130,${0.55 + pulse * 0.35})` : 'rgba(220,238,240,0.28)';
    ctx.lineWidth = active ? 2.4 : 1.4;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -game.time * 14;
    ctx.beginPath(); ctx.ellipse(spot.x, spot.y, spot.rx * 0.72, spot.ry * 0.78, 0, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    if (showLabels) {
      text(ctx, `${spot.key} · ${spot.name}`, spot.x, spot.y - spot.ry - 14,
        { size: 13.5, weight: active ? 800 : 600, color: active ? '#ffd982' : 'rgba(238,244,240,0.82)', align: 'center' });
    }
  }
  // the fallen log itself
  const log = spotById('log');
  ctx.save();
  ctx.translate(log.x - 6, log.y - 8); ctx.rotate(-0.05);
  ctx.fillStyle = '#5a4632';
  ctx.beginPath(); ctx.roundRect(-118, -11, 236, 21, 10); ctx.fill();
  ctx.fillStyle = '#6d563d'; ctx.beginPath(); ctx.roundRect(-118, -11, 236, 8, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(40,28,18,0.6)'; ctx.lineWidth = 2;
  for (const bx of [-70, -18, 44, 88]) { ctx.beginPath(); ctx.moveTo(bx, -9); ctx.lineTo(bx + 12, 8); ctx.stroke(); }
  ctx.fillStyle = '#8a6f4d';
  ctx.beginPath(); ctx.ellipse(118, 0, 9, 10.5, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6d563d';
  ctx.beginPath(); ctx.ellipse(118, 0, 5, 6, 0, 0, 6.29); ctx.stroke();
  // broken branches reaching up
  ctx.strokeStyle = '#4c3a28'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-52, -8); ctx.quadraticCurveTo(-66, -34, -84, -44); ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(30, -9); ctx.quadraticCurveTo(40, -30, 58, -38); ctx.stroke();
  ctx.restore();
  // lily pads
  for (const pad of scenery.lilies) {
    ctx.fillStyle = 'rgba(52,96,62,0.9)';
    ctx.beginPath(); ctx.ellipse(pad.x, pad.y, pad.r, pad.r * 0.42, 0.3, 0.35, 5.9); ctx.fill();
    ctx.fillStyle = 'rgba(84,140,84,0.85)';
    ctx.beginPath(); ctx.ellipse(pad.x - 2, pad.y - 2, pad.r * 0.72, pad.r * 0.3, 0.3, 0.35, 5.9); ctx.fill();
    if (pad.flower) {
      ctx.fillStyle = '#f2b8c6';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.28;
        ctx.beginPath(); ctx.ellipse(pad.x + Math.cos(a) * 5, pad.y - 4 + Math.sin(a) * 2.4, 5.5, 3, a, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = '#f6cf6a'; ctx.beginPath(); ctx.arc(pad.x, pad.y - 4, 2.6, 0, 6.29); ctx.fill();
    }
  }
  // reeds (foreground left + reed beds), swaying
  for (const reed of scenery.reeds) {
    const sway = Math.sin(game.time * 1.3 + reed.x * 0.05) * 3;
    const baseY = reed.x < 240 ? 430 : 366;
    ctx.strokeStyle = reed.tone > 0.5 ? 'rgba(58,96,64,0.95)' : 'rgba(76,118,74,0.95)';
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(reed.x, baseY);
    ctx.quadraticCurveTo(reed.x + reed.lean * 0.4, baseY - reed.h * 0.6, reed.x + reed.lean + sway, baseY - reed.h);
    ctx.stroke();
    if (reed.tone > 0.72) { // cattail head
      ctx.fillStyle = '#6d4a2c';
      ctx.beginPath(); ctx.ellipse(reed.x + reed.lean + sway, baseY - reed.h + 9, 3.2, 10, 0.12, 0, 6.29); ctx.fill();
    }
  }
}

function drawDockAndAngler(ctx, game) {
  // dock planks reaching from the left bank
  ctx.fillStyle = '#4e3d2c';
  ctx.fillRect(0, DOCK.deckY, 268, 13);
  ctx.fillStyle = '#66513a';
  for (let x = 4; x < 264; x += 34) ctx.fillRect(x, DOCK.deckY, 30, 5);
  ctx.fillStyle = '#3c2f22';
  for (const x of [36, 128, 224]) ctx.fillRect(x, DOCK.deckY + 10, 11, 74);
  ctx.fillStyle = 'rgba(10,26,38,0.35)';
  ctx.beginPath(); ctx.ellipse(140, DOCK.deckY + 88, 150, 12, 0, 0, 6.29); ctx.fill();
  // tackle box + creel basket
  ctx.fillStyle = '#8c4a34'; ctx.beginPath(); ctx.roundRect(96, DOCK.deckY - 24, 46, 24, 4); ctx.fill();
  ctx.fillStyle = '#a85c40'; ctx.fillRect(96, DOCK.deckY - 24, 46, 7);
  ctx.fillStyle = '#b08b52';
  ctx.beginPath(); ctx.moveTo(150, DOCK.deckY); ctx.lineTo(158, DOCK.deckY - 30);
  ctx.lineTo(196, DOCK.deckY - 30); ctx.lineTo(202, DOCK.deckY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,32,0.7)'; ctx.lineWidth = 1.6;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(152, DOCK.deckY - i * 7.5); ctx.lineTo(200, DOCK.deckY - i * 7.5); ctx.stroke(); }

  // angler: seated silhouette with hat, rod bending under load
  const ax = DOCK.anglerX, ay = DOCK.deckY;
  const tension = game.phase === 'fight' && game.fish ? game.fish.tension : 0;
  const bend = game.phase === 'charging' ? game.power * 26 : tension * 0.42;
  ctx.save();
  ctx.strokeStyle = '#22303c'; ctx.lineCap = 'round';
  // legs dangling off the dock edge
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(ax + 6, ay - 34); ctx.lineTo(ax + 34, ay - 26); ctx.lineTo(ax + 36, ay + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax - 2, ay - 32); ctx.lineTo(ax + 20, ay - 20); ctx.lineTo(ax + 18, ay + 20); ctx.stroke();
  // torso (jacket)
  ctx.fillStyle = '#37586b';
  ctx.beginPath();
  ctx.moveTo(ax - 17, ay - 30);
  ctx.quadraticCurveTo(ax - 20, ay - 78, ax - 4, ay - 92);
  ctx.quadraticCurveTo(ax + 16, ay - 96, ax + 20, ay - 74);
  ctx.quadraticCurveTo(ax + 22, ay - 48, ax + 16, ay - 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c4859'; ctx.fillRect(ax - 17, ay - 40, 36, 10);
  // head + wide hat
  ctx.fillStyle = '#d9a37e';
  ctx.beginPath(); ctx.arc(ax + 4, ay - 106, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c8a75a';
  ctx.beginPath(); ctx.ellipse(ax + 5, ay - 114, 27, 6.5, -0.08, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(ax + 4, ay - 120, 15, 9, -0.08, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#8c4a34'; ctx.fillRect(ax - 10, ay - 117, 29, 4.5);
  // arms to the rod grip
  const grip = { x: ax + 42, y: ay - 66 };
  ctx.strokeStyle = '#37586b'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(ax + 12, ay - 84); ctx.quadraticCurveTo(ax + 34, ay - 80, grip.x, grip.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 8, ay - 72); ctx.quadraticCurveTo(ax + 28, ay - 58, grip.x - 8, grip.y + 9); ctx.stroke();
  ctx.fillStyle = '#d9a37e';
  ctx.beginPath(); ctx.arc(grip.x, grip.y, 5.5, 0, 6.29); ctx.fill();
  // rod: butt to bent tip; the tip is where the line leaves
  const tip = { x: DOCK.rodTip.x, y: DOCK.rodTip.y + bend };
  ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(grip.x - 16, grip.y + 12);
  ctx.quadraticCurveTo(lerp(grip.x, tip.x, 0.55), lerp(grip.y, tip.y, 0.55) - 12 + bend * 0.5, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lerp(grip.x, tip.x, 0.45), lerp(grip.y, tip.y, 0.45) - 7 + bend * 0.3);
  ctx.quadraticCurveTo(lerp(grip.x, tip.x, 0.8), lerp(grip.y, tip.y, 0.8) - 8 + bend * 0.7, tip.x, tip.y);
  ctx.stroke();
  // reel
  ctx.fillStyle = '#c8b280'; ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 10, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a6438'; ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 10, 3, 0, 6.29); ctx.fill();
  ctx.restore();
  return tip;
}

function drawLineAndBobber(ctx, game, tip) {
  const phase = game.phase;
  if (phase === 'fight' && game.fish) {
    const f = game.fish;
    const shake = f.tension > 78 ? Math.sin(game.time * 46) * 2.2 : 0;
    ctx.strokeStyle = f.tension > 86 ? 'rgba(255,150,120,0.95)' : 'rgba(240,246,248,0.9)';
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    const sag = clamp(26 - f.tension * 0.3, -4, 26);
    ctx.quadraticCurveTo((tip.x + f.x) / 2, (tip.y + f.y) / 2 + sag + shake, f.x - 54, f.y - 4);
    ctx.stroke();
    return;
  }
  if (!game.bobber.visible && phase !== 'waiting' && phase !== 'bite') return;
  const b = game.bobber;
  ctx.strokeStyle = 'rgba(240,246,248,0.85)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  const sag = phase === 'casting' ? 6 : clamp((b.x - tip.x) * 0.06, 8, 42);
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, b.y) + sag, b.x, b.y - 7);
  ctx.stroke();
  // bobber: red top, white belly, stem; plunges on the bite
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(10,26,38,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 7, 13, 3.6, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2ede0';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#d8452e';
  ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f6cf6a'; ctx.fillRect(-1.4, -15, 2.8, 8);
  ctx.beginPath(); ctx.arc(0, -16, 2.8, 0, 6.29); ctx.fill();
  ctx.restore();
  if (phase === 'bite') {
    const pop = 1 + Math.sin(game.time * 14) * 0.14;
    ctx.save(); ctx.translate(b.x, b.y - 52); ctx.scale(pop, pop);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#a8641c'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, '!', 0, 1, { size: 26, weight: 900, color: '#5c3405', align: 'center' });
    ctx.restore();
    text(ctx, 'STRIKE!', b.x, b.y - 88, { size: 21, weight: 900, color: '#ffe28a', align: 'center' });
  }
}

function drawHud(ctx, game, muted) {
  // top strip
  ctx.fillStyle = 'rgba(8,20,32,0.55)'; ctx.fillRect(0, 0, W, 44);
  text(ctx, 'STILLWATER DAWN', 16, 22, { size: 16, weight: 900, color: '#ffe9bb' });
  // clock + phase + day arc
  const dayT = clamp((game.clock - 330) / 840, 0, 1);
  text(ctx, `${clockText(game.clock)}  ${PHASE_NAMES[game.phaseName]}`, 252, 22, { size: 16, weight: 800 });
  bar(ctx, 252, 36, 168, 5, dayT, '#ffd982');
  const totals = dayTotals(game);
  text(ctx, `Coins ${game.coins}`, 470, 22, { size: 16, weight: 800, color: '#ffd982' });
  text(ctx, `${totals.count} caught`, 580, 22, { size: 16, weight: 800 });
  text(ctx, `Day worth ${totals.value} coins`, 700, 22, { size: 16, weight: 800, color: '#bfe6c8' });
  const baitLeft = game.baitStock[game.baitId];
  text(ctx, `${game.spot.name} · ${game.bait.name}${baitLeft === Infinity ? '' : ` x${baitLeft}`}`,
    W - 16, 22, { size: 15, weight: 700, align: 'right', color: '#dcebe8' });
  if (muted) text(ctx, 'muted (M)', W - 16, 58, { size: 12.5, align: 'right', color: 'rgba(240,240,230,0.75)' });

  // context hint along the bottom
  const hints = {
    idle: 'Hold SPACE / mouse to charge the cast · 1-4 spot · B bait · L ledger & shop · aim with mouse or ↑↓',
    charging: 'Release to cast — land it in the golden ring of a spot',
    casting: '…',
    waiting: 'Watch the bobber. A nibble dips it a little; a bite plunges it under.',
    bite: 'NOW! Press SPACE / click to strike!',
    fight: 'Hold to reel · release while it surges · never let the tension hit the red',
    landed: 'Press SPACE to fish on · L for the ledger & shop',
    title: '', ledger: 'Click an item (or press its number) to buy · L / Esc to return to the water',
    dayend: 'Press SPACE for a new day · L for the full ledger',
  };
  if (hints[game.phase]) {
    ctx.fillStyle = 'rgba(8,20,32,0.5)'; ctx.fillRect(0, H - 34, W, 34);
    text(ctx, hints[game.phase], W / 2, H - 17, { size: 14.5, weight: 650, align: 'center', color: '#eef3e6' });
  }
  // toast message
  if (game.message && game.phase !== 'title') {
    const w = Math.max(340, game.message.title.length * 11 + 60);
    panel(ctx, W / 2 - w / 2, 56, w, game.message.sub ? 62 : 44, 0.78);
    text(ctx, game.message.title, W / 2, game.message.sub ? 76 : 78,
      { size: 19, weight: 850, align: 'center', color: '#ffe9bb' });
    if (game.message.sub) text(ctx, game.message.sub, W / 2, 100, { size: 13.5, align: 'center', color: '#dcebe8' });
  }
}

function drawPower(ctx, game) {
  if (game.phase !== 'charging') return;
  const target = game.castTarget();
  // predicted landing marker, coloured by spot quality
  const q = target.quality;
  ctx.strokeStyle = q > 0.55 ? '#8fe6a0' : q > 0.25 ? '#ffd982' : 'rgba(240,240,240,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(target.x, target.y, 26, 9, 0, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(target.x - 34, target.y); ctx.lineTo(target.x - 14, target.y);
  ctx.moveTo(target.x + 14, target.y); ctx.lineTo(target.x + 34, target.y); ctx.stroke();
  text(ctx, `${target.metres.toFixed(0)} m${q > 0.25 ? ` · ${spotById(target.spotId).name}` : ' · open water'}`,
    target.x, target.y - 24, { size: 14, weight: 800, align: 'center', color: q > 0.55 ? '#b8f2c2' : '#ffe9bb' });
  // power meter by the angler
  const x = 316, y = 392, w = 250;
  panel(ctx, x - 14, y - 30, w + 28, 62, 0.78);
  text(ctx, 'CAST POWER', x, y - 14, { size: 12.5, weight: 800, color: '#ffd982' });
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fc98a'); grad.addColorStop(0.65, '#ffd23e'); grad.addColorStop(1, '#e4572e');
  bar(ctx, x, y, w, 15, game.power, grad);
}

function drawFightUi(ctx, game) {
  if (game.phase !== 'fight' || !game.fish) return;
  const f = game.fish;
  const x = 390, y = H - 108, w = 560;
  panel(ctx, x - 18, y - 40, w + 36, 88, 0.84);
  const moodText = {
    surge: 'IT SURGES — GIVE LINE!', telegraph: 'It is gathering itself…',
    leap: 'It leaps!', run: 'It runs…', calm: 'Steady… reel now', rest: 'It rests — reel!',
  }[f.mood];
  text(ctx, moodText, x, y - 22, {
    size: 17, weight: 900,
    color: f.mood === 'surge' ? '#ff9d7a' : f.mood === 'telegraph' ? '#ffd982' : '#bfe6c8',
  });
  text(ctx, `${f.distance.toFixed(1)} m out`, x + w, y - 22, { size: 16, weight: 800, align: 'right' });
  // tension meter with sweet zone and snap zone
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#5d8fc9'); grad.addColorStop(0.35, '#7fc98a');
  grad.addColorStop(0.78, '#ffd23e'); grad.addColorStop(0.94, '#e4572e'); grad.addColorStop(1, '#c92a1e');
  bar(ctx, x, y - 6, w, 19, f.tension / game.handling.tensionLimit, grad);
  const snapX = x + w * (100 / game.handling.tensionLimit);
  ctx.fillStyle = '#fff'; ctx.fillRect(snapX - 1.5, y - 11, 3, 29);
  text(ctx, 'SNAP', snapX, y + 24, { size: 11, weight: 900, align: 'center', color: '#ff9d7a' });
  text(ctx, 'LINE TENSION', x, y + 24, { size: 11.5, weight: 800, color: '#dcebe8' });
  if (f.slackT > 0.25) text(ctx, 'TOO MUCH SLACK!', x + 150, y + 24, { size: 13, weight: 900, color: '#9fd0ff' });
  if (f.overT > 0.05) text(ctx, 'ABOUT TO SNAP!', x + 320, y + 24, { size: 13, weight: 900, color: '#ff8a70' });
  // fish stamina
  const stam = clamp(f.stamina / (f.species.strength * 1.65), 0, 1);
  text(ctx, 'FISH FIGHT', x + w - 268, y + 24, { size: 11.5, weight: 800, color: '#dcebe8' });
  bar(ctx, x + w - 186, y + 18, 92, 9, stam, '#e8a33d');
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,16,28,0.42)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 58, 620, 356, 0.88);
  text(ctx, 'STILLWATER DAWN', W / 2, 104, { size: 44, weight: 900, align: 'center', color: '#ffe9bb' });
  text(ctx, 'One lake, one day — from first light to dusk.', W / 2, 140, { size: 16.5, align: 'center', color: '#dcebe8' });
  const lines = [
    ['1 · CAST', 'Hold SPACE / mouse to charge, release to throw.'],
    ['', 'Land in a spot\'s golden ring: reeds, log, deep hole, lilies.'],
    ['2 · READ', 'Nibbles dip the bobber a little. A bite plunges it under —'],
    ['', 'strike then, and only then. Spots, hours and bait matter.'],
    ['3 · FIGHT', 'Hold to reel, release when it surges. Red tension snaps'],
    ['', 'the line; slack while it runs slips the hook.'],
    ['4 · LEDGER', 'Every catch is counted and priced. Spend the day\'s'],
    ['', 'earnings on bait and gear (L), and fish till dusk.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 178 + i * 27;
    if (head) text(ctx, head, 396, y, { size: 15, weight: 900, color: '#ffd982' });
    text(ctx, body, 512, y, { size: 15, weight: 600, color: '#eef3e6' });
  });
  const pulse = 0.72 + 0.28 * Math.sin(game.time * 3.2);
  text(ctx, 'Press SPACE or click to start the day', W / 2, 404,
    { size: 18, weight: 850, align: 'center', color: '#ffe9bb', alpha: pulse });
}

function drawLanded(ctx, game, species) {
  if (game.phase !== 'landed' || !game.lastCatch) return;
  const c = game.lastCatch;
  panel(ctx, 760, 92, 440, 252, 0.9);
  text(ctx, c.trophy ? '★ TROPHY CATCH ★' : 'CAUGHT!', 980, 124,
    { size: 24, weight: 900, align: 'center', color: c.trophy ? '#ffd23e' : '#bfe6c8' });
  if (species) drawFish(ctx, species, 980, 198, clamp(104 + c.cm * 1.7, 140, 232), Math.sin(game.time * 2.4) * 0.06, game.time);
  text(ctx, c.name, 980, 262, { size: 26, weight: 900, align: 'center', color: '#ffe9bb' });
  text(ctx, `${c.kg.toFixed(2)} kg · ${c.cm} cm · ${spotById(c.spotId).name} · ${clockText(c.clock)}`,
    980, 292, { size: 15.5, align: 'center', color: '#dcebe8' });
  text(ctx, `+${c.value} coins   ·   catch #${game.catches.length}   ·   day worth ${game.dayValue}`,
    980, 320, { size: 16.5, weight: 850, align: 'center', color: '#ffd982' });
}

// Shop item rectangles, shared with input handling in main.js.
export function shopItemRects(count) {
  const rects = [];
  for (let i = 0; i < count; i++) rects.push({ x: 676, y: 128 + i * 47, w: 540, h: 42 });
  return rects;
}

function drawLedger(ctx, game, dayEnd = false) {
  ctx.fillStyle = 'rgba(6,16,28,0.62)'; ctx.fillRect(0, 0, W, H);
  const totals = dayTotals(game);
  // left: the ledger
  panel(ctx, 44, 58, 600, 368, 0.92);
  text(ctx, dayEnd ? 'THE DAY\'S LEDGER' : 'CATCH LEDGER', 72, 92, { size: 23, weight: 900, color: '#ffe9bb' });
  text(ctx, `${totals.count} fish · ${totals.kg.toFixed(2)} kg · ${totals.kinds} kinds`,
    616, 92, { size: 15, weight: 750, align: 'right', color: '#dcebe8' });
  const rows = ledgerRows(game);
  const shown = rows.slice(-9);
  if (!rows.length) {
    text(ctx, 'Nothing in the creel yet.', 72, 140, { size: 16, color: '#dcebe8' });
    text(ctx, 'The dawn bite at the reed beds is usually kind.', 72, 168, { size: 14.5, color: 'rgba(220,235,232,0.8)' });
  }
  shown.forEach((row, i) => {
    const y = 128 + i * 30;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fillRect(62, y - 14, 564, 28); }
    text(ctx, `#${row.n}`, 76, y, { size: 14.5, weight: 750, color: 'rgba(220,235,232,0.75)' });
    text(ctx, `${row.trophy ? '★ ' : ''}${row.name}`, 116, y, { size: 15.5, weight: 800, color: row.trophy ? '#ffd23e' : '#eef3e6' });
    text(ctx, `${row.kg.toFixed(2)} kg`, 300, y, { size: 14.5, color: '#dcebe8' });
    text(ctx, `${row.cm} cm`, 382, y, { size: 14.5, color: '#dcebe8' });
    text(ctx, row.spot, 452, y, { size: 13.5, color: 'rgba(220,235,232,0.8)' });
    text(ctx, `${row.value} coins`, 616, y, { size: 15.5, weight: 850, align: 'right', color: '#ffd982' });
  });
  if (rows.length > shown.length) {
    text(ctx, `…and ${rows.length - shown.length} earlier`, 72, 128 + shown.length * 30, { size: 13, color: 'rgba(220,235,232,0.7)' });
  }
  ctx.strokeStyle = 'rgba(244,222,178,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(64, 384); ctx.lineTo(624, 384); ctx.stroke();
  text(ctx, `Day worth ${totals.value} coins`, 72, 406, { size: 19, weight: 900, color: '#bfe6c8' });
  text(ctx, totals.best ? `Best: ${totals.best.name} (${totals.best.value} coins)` : 'Best: —',
    616, 406, { size: 14.5, align: 'right', color: '#dcebe8' });

  // right: the tackle shop (or the rating at day end)
  panel(ctx, 660, 58, 576, 368, 0.92);
  if (dayEnd) {
    const rating = dayRating(game);
    text(ctx, 'DUSK. LINES IN.', 948, 104, { size: 26, weight: 900, align: 'center', color: '#ffe9bb' });
    text(ctx, '★'.repeat(rating.stars) + '☆'.repeat(5 - rating.stars), 948, 146,
      { size: 34, align: 'center', color: '#ffd23e' });
    text(ctx, rating.label, 948, 188, { size: 18, weight: 800, align: 'center', color: '#eef3e6' });
    const lines = [
      `Fish caught: ${totals.count}  (${totals.kinds} kinds, ${totals.kg.toFixed(2)} kg)`,
      `Day worth: ${totals.value} coins · purse: ${totals.coins} coins`,
      `Casts: ${totals.casts} · lost fish: ${totals.lost}`,
      totals.best ? `Best fish: ${totals.best.name}, ${totals.best.kg.toFixed(2)} kg (${totals.best.value} coins)` : 'Best fish: the one that got away',
    ];
    lines.forEach((line, i) => text(ctx, line, 948, 232 + i * 32, { size: 16, align: 'center', color: '#dcebe8' }));
    const pulse = 0.72 + 0.28 * Math.sin(game.time * 3.2);
    text(ctx, 'Press SPACE for a new day', 948, 386, { size: 17, weight: 850, align: 'center', color: '#ffe9bb', alpha: pulse });
    return;
  }
  text(ctx, 'TACKLE SHOP', 688, 92, { size: 23, weight: 900, color: '#ffe9bb' });
  text(ctx, `${game.coins} coins`, 1208, 92, { size: 18, weight: 900, align: 'right', color: '#ffd982' });
  const items = shopItems(game);
  const rects = shopItemRects(items.length);
  items.forEach((item, i) => {
    const r = rects[i];
    ctx.fillStyle = item.maxed ? 'rgba(255,255,255,0.04)'
      : item.affordable ? 'rgba(127,201,138,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = item.affordable && !item.maxed ? 'rgba(143,230,160,0.55)' : 'rgba(220,235,232,0.22)';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 9); ctx.fill(); ctx.stroke();
    text(ctx, `${i + 1}`, r.x + 20, r.y + r.h / 2, { size: 15, weight: 900, align: 'center', color: '#ffd982' });
    text(ctx, item.name, r.x + 42, r.y + 14, { size: 15.5, weight: 850, color: item.maxed ? 'rgba(238,243,230,0.55)' : '#eef3e6' });
    text(ctx, item.detail, r.x + 42, r.y + 31, { size: 12.5, color: 'rgba(220,235,232,0.78)' });
    text(ctx, item.maxed ? 'OWNED' : `${item.price} coins`, r.x + r.w - 14, r.y + r.h / 2,
      { size: 15.5, weight: 900, align: 'right', color: item.affordable ? '#ffd982' : 'rgba(220,235,232,0.45)' });
  });
}

export function draw(ctx, game, ui = {}) {
  const pal = paletteAt(game.clock);
  const { sunX } = drawSky(ctx, game, pal);
  drawWater(ctx, game, pal, sunX);
  drawSpots(ctx, game);
  // approaching fish shadow while waiting
  if (game.phase === 'waiting' && game.shadow.alpha > 0.03) {
    ctx.save();
    ctx.globalAlpha = game.shadow.alpha;
    ctx.fillStyle = '#0d2233';
    ctx.beginPath();
    ctx.ellipse(game.shadow.x, game.shadow.y, 34, 9, Math.sin(game.time * 1.4) * 0.16, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(game.shadow.x - 32, game.shadow.y);
    ctx.lineTo(game.shadow.x - 48, game.shadow.y - 9);
    ctx.lineTo(game.shadow.x - 48, game.shadow.y + 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // the hooked fish, half out of the water and thrashing
  if (game.phase === 'fight' && game.fish) {
    const f = game.fish;
    ctx.fillStyle = 'rgba(10,26,38,0.35)';
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 16, 52, 10, 0, 0, 6.29); ctx.fill();
    const len = clamp(74 + f.cm * 1.35, 96, 178);
    drawFish(ctx, f.species, f.x, f.y, len, -f.angle, game.time * (f.mood === 'surge' ? 1.7 : 1), 1, true);
    // telegraph ring before a surge: the tell you learn to read
    if (f.mood === 'telegraph') {
      const t = clamp(f.moodT / f.moodFor, 0, 1);
      ctx.strokeStyle = `rgba(255,210,62,${0.35 + t * 0.6})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(f.x, f.y + 10, 30 + t * 46, 8 + t * 13, 0, 0, 6.29); ctx.stroke();
    }
  }
  // ripples + splash particles
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(230,244,248,${r.alpha})`; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 1.7, r.r * 0.5, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,248,252,0.9)';
  for (const p of game.particles) {
    ctx.globalAlpha = 1 - p.life / p.maxLife;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.1, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tip = drawDockAndAngler(ctx, game);
  drawLineAndBobber(ctx, game, tip);
  drawPower(ctx, game);
  drawFightUi(ctx, game);
  drawHud(ctx, game, ui.muted);
  if (game.phase === 'landed' && game.lastCatch) drawLanded(ctx, game, ui.lastSpecies ?? null);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'ledger') drawLedger(ctx, game, false);
  if (game.phase === 'dayend') drawLedger(ctx, game, true);
  if (game.paused) {
    ctx.fillStyle = 'rgba(6,16,28,0.55)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, 490, 176, 300, 128, 0.92);
    text(ctx, 'PAUSED', W / 2, 216, { size: 30, weight: 900, align: 'center', color: '#ffe9bb' });
    text(ctx, 'P / Esc to fish on · R for a new day', W / 2, 256, { size: 14.5, align: 'center', color: '#dcebe8' });
  }
}
