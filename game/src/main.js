// Boot and loop, plus the two headless modes the entry is verified with:
//   ?shot=cover|title|landed|ledger   stage a real scene for screenshots
//   ?selftest=1                        run logic assertions, report in DOM
// Normal play: canvas scaled to fit, fixed-step simulation, sound drained
// from the game's event list.

import { Game } from './game.js';
import { draw, shopItemRects } from './render.js';
import { Input } from './input.js';
import { LakeAudio } from './audio.js';
import { W, H } from './lake.js';
import { SPECIES, speciesById } from './species.js';
import { buyItem, shopItems, ledgerRows, dayTotals, dayRating } from './shop.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? 'stillwater-dawn';
const game = new Game(seed);
const audio = new LakeAudio();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function buyAt(index) {
  const items = shopItems(game);
  const item = items[index];
  if (!item) return;
  const result = buyItem(game, item.kind, item.id);
  game.say(result.ok ? 'Into the tackle box' : 'Not yet', result.message, 2.6);
  audio.ensure();
  if (result.ok) audio.buy(); else audio.denied();
}

const input = new Input(canvas, game, {
  onFirstGesture: () => { audio.ensure(); if (audio.ctx?.state === 'suspended') audio.ctx.resume(); },
  onMute: () => { audio.ensure(); audio.setMuted(!audio.muted); },
  onShopKey: (index) => buyAt(index),
  onShopClick: (x, y) => {
    const rects = shopItemRects(shopItems(game).length);
    const index = rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (index >= 0) buyAt(index);
  },
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

const SOUNDS = {
  cast: () => audio.castWhoosh(), plop: () => audio.plop(),
  nibble: () => audio.nibble(), bite: () => audio.bite(),
  hook: () => audio.hookSet(), splash: () => audio.splash(),
  snap: () => audio.snap(), coin: () => audio.coin(),
  fanfare: () => audio.fanfare(), bird: () => audio.bird(),
  reel: () => audio.reelClick(game.fish?.tension ?? 40),
  drag: () => audio.dragSqueal(),
};

function frame() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1620';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  const lastSpecies = game.lastCatch ? speciesById(game.lastCatch.speciesId) : null;
  draw(ctx, game, { muted: audio.muted, lastSpecies });
  void dpr;
}

// ---- screenshot staging ---------------------------------------------------
// Real game states, arranged deterministically: same simulation, same
// renderer, only the clock and the moment are chosen.
function stageCatch(speciesId, kg, cm, value, spotId, clock, trophy = false) {
  return { speciesId, name: speciesById(speciesId).name, kg, cm, value, spotId, clock, trophy };
}
function stageShot(name) {
  game.time = 12.34;
  if (name === 'title') {
    game.phase = 'title';
    game.clock = 6.2 * 60;
    return;
  }
  game.startDay();
  game.time = 12.34;
  game.message = null;
  if (name === 'cover') {
    // golden hour, a silver pike on the line mid-surge, three already counted
    game.clock = 17.65 * 60;
    game.spotId = 'deep'; game.baitId = 'spinner';
    game.catches = [
      stageCatch('perch', 0.62, 27, 24, 'reed', 402),
      stageCatch('trout', 1.18, 41, 71, 'deep', 498),
      stageCatch('carp', 2.05, 49, 68, 'lily', 824),
    ];
    game.dayValue = 163; game.coins = 118; game.casts = 9;
    game.gear = { rod: 1, reel: 1, line: 0 };
    game.landing = { x: 942, y: 286, metres: 52, quality: 0.92, spotId: 'deep' };
    game.pending = speciesById('pike');
    game.hookFish();
    Object.assign(game.fish, {
      kg: 2.9, cm: 74, value: 176, distance: 21, startDistance: 52,
      tension: 74, mood: 'surge', moodT: 0.3, moodFor: 1.1,
      x: 904, y: 290, angle: 0.14,
    });
    game.message = null;
    game.ripple(904, 306, 1.6); game.ripple(858, 314, 1.1);
    game.splash(904, 298, 16, 1.15);
    for (const p of game.particles) { p.life = p.maxLife * 0.35; p.y -= 14; }
  } else if (name === 'landed') {
    game.clock = 18.1 * 60;
    game.spotId = 'lily'; game.baitId = 'corn';
    game.catches = [
      stageCatch('perch', 0.62, 27, 24, 'reed', 402),
      stageCatch('trout', 1.18, 41, 71, 'deep', 498),
      stageCatch('carp', 2.05, 49, 68, 'lily', 824),
      stageCatch('koi', 1.94, 52, 286, 'lily', 1086, true),
    ];
    game.dayValue = 449; game.coins = 342; game.casts = 14;
    game.gear = { rod: 1, reel: 1, line: 1 };
    game.lastCatch = game.catches[3];
    game.phase = 'landed';
    game.splash(268, 372, 18, 1.1);
    for (const p of game.particles) { p.life = p.maxLife * 0.3; p.y -= 10; }
  } else if (name === 'ledger') {
    game.clock = 18.55 * 60;
    game.catches = [
      stageCatch('perch', 0.62, 27, 24, 'reed', 402),
      stageCatch('minnow', 0.21, 14, 7, 'reed', 438),
      stageCatch('trout', 1.18, 41, 71, 'deep', 498),
      stageCatch('carp', 2.05, 49, 68, 'lily', 824),
      stageCatch('pike', 2.44, 69, 149, 'reed', 1004),
      stageCatch('catfish', 3.31, 63, 136, 'log', 1062),
      stageCatch('koi', 1.94, 52, 286, 'lily', 1086, true),
    ];
    game.dayValue = game.catches.reduce((s, c) => s + c.value, 0);
    game.coins = 386; game.casts = 17; game.lost = 3;
    game.gear = { rod: 1, reel: 1, line: 0 };
    game.baitStock = { worm: Infinity, corn: 4, spinner: 2, moth: 5 };
    game.phase = 'ledger';
    game.returnPhase = 'idle';
  }
  game.message = null;
}

// ---- self-test -------------------------------------------------------------
function selftest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  const step = (g, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) g.update(1 / 60); };

  check('species table: 8 distinct fish', SPECIES.length === 8
    && new Set(SPECIES.map((s) => s.id)).size === 8);
  check('every species has spots, times, baits, a fight style', SPECIES.every((s) =>
    Object.keys(s.spots).length === 4 && Object.keys(s.times).length === 5
    && Object.keys(s.baits).length === 4 && s.kg[1] > s.kg[0] && s.coinsPerKg > 0));
  const eel = speciesById('eel');
  check('moon eel is a dusk fish, not a midday fish', eel.times.dusk > eel.times.midday * 6);
  const koi = speciesById('koi');
  check('golden koi is rare and dear', koi.rarity < 2 && koi.coinsPerKg > 100);

  const g = new Game('selftest-seed');
  g.startDay();
  check('day starts at dawn with 30 coins', g.phase === 'idle' && g.coins === 30 && g.phaseName === 'dawn');
  // cast into the reed beds: choose power whose target sits in the ring
  let bestPower = 0, bestQ = -1;
  for (let p = 0.05; p <= 1; p += 0.01) {
    const q = g.castTarget(p).quality;
    if (q > bestQ) { bestQ = q; bestPower = p; }
  }
  g.press();
  check('press starts charging', g.phase === 'charging');
  g.power = bestPower;
  g.release();
  check('release casts', g.phase === 'casting' && g.casts === 1);
  step(g, 1.2);
  check('bobber lands in the spot ring', g.phase === 'waiting' && g.landing.quality > 0.5);
  let guard = 0;
  while (g.phase === 'waiting' && guard++ < 60 * 20) g.update(1 / 60);
  check('a bite eventually plunges the bobber', g.phase === 'bite' && g.bobber.dip === 1);
  const coinsBefore = g.coins;
  g.press();
  check('strike hooks the fish', g.phase === 'fight' && !!g.fish);
  guard = 0;
  while (g.phase === 'fight' && guard++ < 60 * 90) {
    const f = g.fish;
    g.held = f.tension < 66 && f.mood !== 'surge' && f.mood !== 'telegraph';
    g.update(1 / 60);
  }
  check('reading the tension lands the fish', g.phase === 'landed' && g.catches.length === 1);
  check('catch is counted and paid', g.dayValue > 0 && g.coins === coinsBefore + g.catches[0].value);
  g.press();
  check('back to fishing after the catch card', g.phase === 'idle');

  // shop + ledger bookkeeping
  g.coins = 200;
  const buyBait = buyItem(g, 'bait', 'corn');
  check('shop sells bait bundles', buyBait.ok && g.baitStock.corn === 11 && g.coins === 185);
  const buyRod = buyItem(g, 'gear', 'rod');
  check('shop sells gear that changes handling', buyRod.ok && g.gear.rod === 1 && g.handling.castRange === 58);
  g.coins = 1;
  check('shop refuses what you cannot afford', !buyItem(g, 'gear', 'reel').ok && g.coins === 1);
  const rows = ledgerRows(g);
  const totals = dayTotals(g);
  check('ledger totals match the catches', rows.length === totals.count
    && rows[rows.length - 1].runningValue === totals.value && totals.value === g.dayValue);
  check('day rating is computed', dayRating(g).stars >= 1);

  // failure reads: snap and slack
  const g2 = new Game('snap-seed');
  g2.startDay();
  g2.landing = { x: 690, y: 302, metres: 32, quality: 0.9, spotId: 'log' };
  g2.pending = speciesById('catfish');
  g2.hookFish();
  g2.fish.tension = 99; g2.held = true;
  step(g2, 2);
  check('over-tension snaps the line', g2.phase === 'idle' && g2.lost === 1 && !g2.fish);
  const g3 = new Game('slack-seed');
  g3.startDay();
  g3.landing = { x: 690, y: 302, metres: 32, quality: 0.9, spotId: 'log' };
  g3.pending = speciesById('pike');
  g3.hookFish();
  g3.fish.mood = 'surge'; g3.fish.moodFor = 99; g3.fish.tension = 4; g3.held = false;
  step(g3, 2);
  check('slack during a surge slips the hook', g3.phase === 'idle' && g3.lost === 1);
  // striking at a nibble is punished, waiting is rewarded
  const g4 = new Game('nibble-seed');
  g4.startDay(); g4.press(); g4.power = 0.3; g4.release(); step(g4, 1.2);
  g4.press();
  check('striking early spooks the fish', g4.phase === 'idle' && g4.catches.length === 0);
  // clock reaches dusk and ends the day
  const g5 = new Game('dusk-seed');
  g5.startDay(); g5.clock = 19.49 * 60; step(g5, 2);
  check('dusk ends the day with a ledger', g5.phase === 'dayend');

  stageShot('cover');
  frame();
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const colours = new Set();
  for (let i = 0; i < px.length; i += 4096) colours.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  check('canvas paints a varied scene', colours.size > 24);

  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  const summary = `SELFTEST ${results.length - failed}/${results.length} PASS`;
  document.title = summary;
  status.textContent = summary;
  const pre = document.createElement('pre');
  pre.id = 'selftest-results';
  pre.textContent = [...results, summary].join('\n');
  document.body.appendChild(pre);
  console.log(pre.textContent);
}

// ---- run -------------------------------------------------------------------
if (params.has('selftest')) {
  selftest();
} else if (params.has('shot')) {
  stageShot(params.get('shot'));
  document.title = `shot:${params.get('shot')}`;
  // Redraw the frozen staged state every frame so a headless screenshot
  // always captures a painted canvas; the simulation does not advance.
  const paint = () => { frame(); requestAnimationFrame(paint); };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  let accumulator = 0;
  const loop = (now) => {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= 1 / 60) {
      input.poll(1 / 60);
      game.update(1 / 60);
      accumulator -= 1 / 60;
    }
    for (const event of game.events.splice(0)) SOUNDS[event]?.();
    frame();
    const totals = dayTotals(game);
    status.textContent = `${game.phase}, ${totals.count} caught, day worth ${totals.value} coins`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
