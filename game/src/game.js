// Simulation: one day on the lake. Cast with power, read the bobber, strike
// on the plunge, then fight the fish on a tension meter — reel while it
// rests, give line while it surges, or the line snaps / the hook slips.
// Spots, hours and bait decide what is down there (species.js tables).
// Pure logic plus an event list for sound; render.js draws the state.

import { Rng, clamp, lerp } from './rng.js';
import { SPECIES, BAITS, baitById, handling } from './species.js';
import { SPOTS, spotById, spotQuality, phaseAt, DAY_START, DAY_END, DOCK } from './lake.js';

export const CLOCK_RATE = 2.0;      // game-minutes per real second (~7 min day)
const PX_PER_METRE = 12.2;

export class Game {
  constructor(seed = 'stillwater-dawn') {
    this.rng = new Rng(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.phase = 'title';           // title|idle|charging|casting|waiting|bite|fight|landed|ledger|dayend
    this.returnPhase = 'idle';      // where the ledger returns to
    this.paused = false;
    this.time = 0;                  // seconds since boot (animation clock)
    this.clock = DAY_START;         // minutes since midnight
    this.coins = 30;
    this.dayValue = 0;              // gross worth of the day's catch
    this.catches = [];              // {speciesId,name,kg,cm,value,spotId,clock}
    this.lost = 0;                  // snapped / slipped / missed
    this.casts = 0;
    this.spotId = 'reed';
    this.baitId = 'worm';
    this.baitStock = { worm: Infinity, corn: 6, spinner: 4, moth: 4 };
    this.gear = { rod: 0, reel: 0, line: 0 };
    this.aimY = spotById('reed').y;
    this.power = 0;
    this.powerDir = 1;
    this.held = false;
    this.bobber = { x: DOCK.rodTip.x + 26, y: 356, dip: 0, visible: false };
    this.landing = { x: 452, y: 330, metres: 18, quality: 0, spotId: 'reed' };
    this.castT = 0;
    this.waitT = 0;
    this.biteAt = 4;
    this.nibbles = [];              // scheduled fake dips (seconds into wait)
    this.nibbleT = -9;              // when the current nibble dip started
    this.biteT = 0;
    this.pending = null;            // species about to bite
    this.fish = null;               // the hooked fish, during a fight
    this.lastCatch = null;
    this.message = null;            // {title, sub, until}
    this.ripples = [];              // {x,y,r,alpha}
    this.particles = [];            // {x,y,vx,vy,life,maxLife,kind}
    this.events = [];               // sound cues for main.js to drain
    this.shadow = { x: 0, y: 0, alpha: 0 };
    this.birdT = 3;
  }

  get handling() { return handling(this.gear); }
  get phaseName() { return phaseAt(this.clock); }
  get spot() { return spotById(this.spotId); }
  get bait() { return baitById(this.baitId); }

  say(title, sub = '', seconds = 3.2) {
    this.message = { title, sub, until: this.time + seconds };
  }
  emit(name) { this.events.push(name); }
  ripple(x, y, big = 1) { this.ripples.push({ x, y, r: 4 * big, alpha: 0.55 }); }
  splash(x, y, n = 14, power = 1) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y, vx: this.rng.range(-46, 46) * power, vy: this.rng.range(-120, -34) * power,
        life: 0, maxLife: this.rng.range(0.35, 0.8), kind: 'drop',
      });
    }
    this.ripple(x, y, power);
  }

  startDay() {
    const seed = this.seed;
    this.reset();
    this.seed = seed;
    this.phase = 'idle';
    this.say('First light on Stillwater', 'Pick a spot (1-4), hold to charge your cast, release to throw.', 5);
  }

  // ---- player intent -----------------------------------------------------
  chooseSpot(id) {
    if (!['idle', 'title'].includes(this.phase)) return;
    this.spotId = id;
    this.aimY = spotById(id).y;
    this.say(spotById(id).name, spotById(id).hint, 2.6);
  }
  cycleBait() {
    if (this.phase !== 'idle') return;
    const order = BAITS.map((b) => b.id);
    for (let i = 1; i <= order.length; i++) {
      const next = order[(order.indexOf(this.baitId) + i) % order.length];
      if (this.baitStock[next] > 0) { this.baitId = next; break; }
    }
    const left = this.baitStock[this.baitId];
    this.say(`Bait: ${this.bait.name}${left === Infinity ? '' : ` (${left} left)`}`, this.bait.blurb, 2.4);
  }
  aimTo(y) { this.aimY = clamp(y, 252, 408); }
  openLedger() {
    if (['idle', 'landed', 'dayend'].includes(this.phase)) {
      this.returnPhase = this.phase;
      this.phase = 'ledger';
    }
  }
  closeLedger() { if (this.phase === 'ledger') this.phase = this.returnPhase; }

  press() {
    this.held = true;
    switch (this.phase) {
      case 'title': this.startDay(); break;
      case 'idle':
        this.phase = 'charging'; this.power = 0; this.powerDir = 1;
        break;
      case 'waiting': this.strikeEarly(); break;
      case 'bite': this.hookFish(); break;
      case 'landed': this.afterCatch(); break;
      case 'dayend': this.startDay(); break;
      default: break; // charging/fight read `held` directly
    }
  }
  release() {
    const wasHeld = this.held;
    this.held = false;
    if (this.phase === 'charging' && wasHeld) this.throwCast();
  }

  // Where a cast of the current power would land.
  castTarget(power = this.power) {
    const metres = 9 + power * (this.handling.castRange - 9);
    const x = DOCK.rodTip.x + metres * PX_PER_METRE;
    // aim row is the player's alone; power only sets the distance, so a
    // spot is hit by matching power to its range at its own row.
    const y = clamp(this.aimY, 248, 414);
    let best = null;
    for (const spot of SPOTS) {
      const q = spotQuality(spot, x, y);
      if (!best || q > best.quality) best = { spotId: spot.id, quality: q };
    }
    return { x, y, metres, quality: best.quality, spotId: best.spotId };
  }

  throwCast() {
    if (this.baitStock[this.baitId] <= 0) { this.baitId = 'worm'; }
    if (this.baitStock[this.baitId] !== Infinity) this.baitStock[this.baitId]--;
    this.casts++;
    this.landing = this.castTarget();
    this.castFrom = { ...DOCK.rodTip };
    this.castT = 0;
    this.phase = 'casting';
    this.bobber.visible = true;
    this.emit('cast');
  }

  // How inviting the landed bait is: spot quality, hour and bait all count.
  attraction() {
    const spotId = this.landing.quality > 0.18 ? this.landing.spotId : this.spotId;
    let best = 0;
    for (const s of SPECIES) {
      const w = s.rarity * (s.spots[spotId] ?? 0.5) * (s.times[this.phaseName] ?? 1)
        * (s.baits[this.baitId] ?? 1);
      if (w > best) best = w;
    }
    return (0.35 + this.landing.quality) * Math.min(1.6, best / 26);
  }

  beginWait() {
    this.phase = 'waiting';
    this.waitT = 0;
    const a = this.attraction();
    this.biteAt = clamp(this.rng.range(2.6, 6.4) / Math.max(0.3, a), 1.6, 11);
    this.nibbles = [];
    const fakes = this.rng.int(0, 2);
    for (let i = 0; i < fakes; i++) {
      this.nibbles.push(this.rng.range(0.25, 0.8) * this.biteAt);
    }
    this.nibbles.sort((x, y) => x - y);
    this.shadow.alpha = 0;
    this.emit('plop');
    this.splash(this.landing.x, this.landing.y, 10, 0.8);
    if (this.landing.quality > 0.55) this.say('Right in the heart of it', '', 1.6);
    else if (this.landing.quality < 0.18) this.say('Open water…', 'Fish gather at the marked spots. Match power to distance.', 2.6);
  }

  pickSpecies() {
    const spotId = this.landing.quality > 0.18 ? this.landing.spotId : null;
    const entries = SPECIES.map((s) => {
      const spotW = spotId ? (s.spots[spotId] ?? 0.4) : 0.55;
      const w = s.rarity * spotW * (s.times[this.phaseName] ?? 1)
        * (s.baits[this.baitId] ?? 1) * (0.45 + this.landing.quality);
      return [s, w];
    });
    return this.rng.weighted(entries) ?? SPECIES[0];
  }

  strikeEarly() {
    // Striking at a nibble (or at nothing) pulls the bait away. Reading the
    // bobber, not mashing, is the skill.
    this.lost++;
    this.phase = 'idle';
    this.bobber.visible = false;
    this.splash(this.landing.x, this.landing.y, 8, 0.7);
    this.say('Too soon!', 'That was only a nibble. Strike when the bobber plunges under.', 3);
    this.emit('splash');
  }

  startBite() {
    this.pending = this.pickSpecies();
    this.phase = 'bite';
    this.biteT = 0;
    this.bobber.dip = 1;
    this.splash(this.landing.x, this.landing.y, 16, 1);
    this.emit('bite');
  }

  hookFish() {
    const s = this.pending ?? this.pickSpecies();
    const sizeT = Math.pow(this.rng.next(), 1.35);       // big ones are rare
    const kg = lerp(s.kg[0], s.kg[1], sizeT);
    const cm = Math.round(lerp(s.cm[0], s.cm[1], sizeT));
    const value = Math.max(2, Math.round(kg * s.coinsPerKg * (0.9 + sizeT * 0.5)));
    const metres = Math.max(15, this.landing.metres);
    this.fish = {
      species: s, kg, cm, value, sizeT,
      distance: metres, startDistance: metres,
      tension: 34, overT: 0, slackT: 0,
      stamina: s.strength * (0.75 + sizeT * 0.9),
      mood: 'run', moodT: 0, moodFor: this.rng.range(1.1, 1.9),
      telegraph: 0, leapT: -9, x: this.landing.x, y: this.landing.y, angle: 0,
      reelClickT: 0,
    };
    this.phase = 'fight';
    this.bobber.visible = false;
    this.emit('hook');
    this.splash(this.landing.x, this.landing.y, 22, 1.25);
    this.say('Hooked!', 'Hold to reel. Ease off when it surges — watch the tension.', 2.6);
  }

  loseFish(reason) {
    this.lost++;
    this.fish = null;
    this.phase = 'idle';
    this.bobber.visible = false;
    if (reason === 'snap') { this.say('The line snapped!', 'Ease off during a surge. Stronger line forgives more.', 3.4); this.emit('snap'); }
    if (reason === 'slip') { this.say('The hook slipped free', 'Too much slack while it ran. Keep gentle pressure on.', 3.4); this.emit('splash'); }
    if (reason === 'miss') { this.say('It spat the hook', 'Strike the moment the bobber plunges.', 3); }
    this.checkDayEnd();
  }

  landFish() {
    const f = this.fish;
    const record = {
      speciesId: f.species.id, name: f.species.name,
      kg: Math.round(f.kg * 100) / 100, cm: f.cm, value: f.value,
      spotId: this.landing.spotId, clock: Math.round(this.clock),
      trophy: f.sizeT > 0.82,
    };
    this.catches.push(record);
    this.coins += f.value;
    this.dayValue += f.value;
    this.lastCatch = record;
    this.fish = null;
    this.phase = 'landed';
    this.emit('fanfare');
    this.splash(DOCK.x + 150, 372, 26, 1.3);
  }

  afterCatch() {
    if (!this.checkDayEnd()) this.phase = 'idle';
  }
  checkDayEnd() {
    if (this.clock >= DAY_END && !['fight', 'bite'].includes(this.phase)) {
      this.phase = 'dayend';
      this.bobber.visible = false;
      this.emit('fanfare');
      return true;
    }
    return false;
  }

  // ---- per-frame update ----------------------------------------------------
  update(dt) {
    if (this.paused) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    if (!['title', 'ledger', 'dayend'].includes(this.phase)) {
      this.clock += CLOCK_RATE * dt;
      if (this.phase === 'idle') this.checkDayEnd();
    }
    // ambient life
    this.birdT -= dt;
    if (this.birdT <= 0) { this.birdT = this.rng.range(4, 11); if (this.phaseName !== 'dusk') this.emit('bird'); }
    for (const r of this.ripples) { r.r += 26 * dt; r.alpha -= 0.32 * dt; }
    this.ripples = this.ripples.filter((r) => r.alpha > 0.01);
    for (const p of this.particles) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 330 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    if (this.message && this.time > this.message.until) this.message = null;

    switch (this.phase) {
      case 'charging': {
        this.power += this.powerDir * dt * 0.82;
        if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        break;
      }
      case 'casting': {
        this.castT += dt / 0.85;
        const t = Math.min(1, this.castT);
        this.bobber.x = lerp(this.castFrom.x, this.landing.x, t);
        this.bobber.y = lerp(this.castFrom.y, this.landing.y, t) - Math.sin(t * Math.PI) * 118;
        if (this.castT >= 1) { this.bobber.x = this.landing.x; this.bobber.y = this.landing.y; this.beginWait(); }
        break;
      }
      case 'waiting': {
        this.waitT += dt;
        // a fish shadow drifts in as the bite approaches
        const near = clamp(this.waitT / this.biteAt, 0, 1);
        this.shadow.alpha = near * 0.5;
        this.shadow.x = this.landing.x + Math.sin(this.time * 0.7) * 46 * (1 - near) + (1 - near) * 90;
        this.shadow.y = this.landing.y + 16 + Math.cos(this.time * 0.9) * 7;
        // nibble dips: small, quick, tempting
        this.bobber.dip = Math.max(0, this.bobber.dip - dt * 3.2);
        while (this.nibbles.length && this.waitT >= this.nibbles[0]) {
          this.nibbles.shift();
          this.nibbleT = this.time;
          this.bobber.dip = 0.42;
          this.ripple(this.landing.x, this.landing.y, 0.7);
          this.emit('nibble');
        }
        if (this.waitT >= this.biteAt) this.startBite();
        break;
      }
      case 'bite': {
        this.biteT += dt;
        this.bobber.dip = 1;
        if (this.biteT > this.handling.hookWindow) this.loseFish('miss');
        break;
      }
      case 'fight': this.updateFight(dt); break;
      default: break;
    }
    // idle bobber rests by the dock
    if (this.phase === 'idle' || this.phase === 'charging') {
      this.bobber.visible = this.phase === 'charging';
      this.bobber.x = DOCK.rodTip.x + 22;
      this.bobber.y = 358 + Math.sin(this.time * 1.7) * 2;
      this.bobber.dip = 0;
    }
    if (this.phase === 'waiting' || this.phase === 'bite') {
      this.bobber.x = this.landing.x;
      this.bobber.y = this.landing.y + Math.sin(this.time * 2.1) * 1.6 + this.bobber.dip * 13;
    }
  }

  updateFight(dt) {
    const f = this.fish;
    if (!f) return;
    const s = f.species;
    const tired = clamp(1 - f.stamina / (s.strength * 1.65), 0, 1);
    // mood cycle: calm -> (telegraph) -> surge/run -> rest, shaped by style
    f.moodT += dt;
    if (f.moodT >= f.moodFor) {
      f.moodT = 0;
      const roll = this.rng.next();
      if (f.mood === 'surge' || f.mood === 'run') {
        f.mood = 'rest'; f.moodFor = this.rng.range(0.9, 1.7) + tired * 0.9;
      } else if (s.fight === 'surger' && roll < 0.72 - tired * 0.3) {
        f.mood = 'telegraph'; f.moodFor = 0.48;
      } else if (s.fight === 'jumper' && roll < 0.5) {
        f.mood = 'leap'; f.moodFor = 0.72; f.leapT = this.time;
        this.splash(f.x, f.y, 18, 1.1); this.emit('splash');
      } else if (roll < 0.62 - tired * 0.25) {
        f.mood = 'run'; f.moodFor = this.rng.range(0.9, 1.8);
      } else {
        f.mood = 'calm'; f.moodFor = this.rng.range(0.8, 1.6);
      }
    }
    if (f.mood === 'telegraph' && f.moodT >= f.moodFor - dt) {
      f.mood = 'surge'; f.moodT = 0;
      f.moodFor = this.rng.range(0.85, 1.35) * (1 - tired * 0.35);
      this.emit('drag');
    }
    const surging = f.mood === 'surge';
    const running = f.mood === 'run' || f.mood === 'leap';
    const pull = (surging ? 5.4 : running ? 2.7 : f.mood === 'calm' ? 0.7 : 0.15)
      * s.strength * (1 - tired * 0.55);

    if (this.held) {
      const wind = this.handling.reelSpeed * (1 - f.tension / 260) * (surging ? 0.25 : 1);
      f.distance = Math.max(0, f.distance - wind * dt);
      f.tension += (24 + s.strength * 20 + (surging ? 52 : running ? 22 : 0)) * dt;
      if (f.tension > 32 && f.tension < 92) f.stamina -= dt * (0.34 + f.tension / 240);
      f.reelClickT -= dt;
      if (f.reelClickT <= 0) { f.reelClickT = clamp(0.16 - f.tension / 900, 0.045, 0.16); this.emit('reel'); }
    } else {
      f.tension -= this.handling.tensionShed * dt;
      f.distance = Math.min(f.startDistance + 9, f.distance + pull * dt);
      f.stamina -= dt * 0.05;
    }
    if (surging && !this.held) f.distance = Math.min(f.startDistance + 9, f.distance + pull * 0.6 * dt);
    f.tension = clamp(f.tension, 0, this.handling.tensionLimit);
    f.stamina = Math.max(0, f.stamina);

    // failure reads: over-tension snaps, slack during a run slips the hook
    if (f.tension >= 100) {
      f.overT += dt;
      if (f.overT > this.handling.snapGrace) return this.loseFish('snap');
    } else f.overT = Math.max(0, f.overT - dt * 2);
    if (f.tension < 9 && (surging || running)) {
      f.slackT += dt;
      if (f.slackT > 1.15) return this.loseFish('slip');
    } else f.slackT = Math.max(0, f.slackT - dt * 2);

    // where the fish is drawn: along the line, thrashing near the surface
    const t = clamp(f.distance / f.startDistance, 0, 1.15);
    f.x = lerp(DOCK.x + 168, this.landing.x, t) + Math.sin(this.time * 3.1) * (surging ? 13 : 6);
    const leap = f.mood === 'leap' ? Math.sin(clamp(f.moodT / f.moodFor, 0, 1) * Math.PI) : 0;
    f.y = lerp(368, this.landing.y, t) + Math.sin(this.time * 4.3) * 3 - leap * 74;
    f.angle = Math.sin(this.time * (surging ? 9 : 5)) * (surging ? 0.34 : 0.16) - leap * 0.5;
    if (this.rng.chance(dt * (surging ? 9 : 2.4))) this.splash(f.x, f.y + 8, 5, 0.8);
    if (f.distance <= 2.2) this.landFish();
  }
}
