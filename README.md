# Stillwater Dawn

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/obby87/stillwater-dawn/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/obby87/stillwater-dawn/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A day of fishing for the [make.fun best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).
You fish a quiet lake from first light to dusk: choose a spot, charge the
cast, read the bobber, strike on the plunge, then fight the fish on a line
that snaps if you bully it and slips if you go slack. Every catch is counted
and priced in your ledger, and the day's earnings buy better bait and gear
before the light goes.

## The game

- **Four spots, five hours of light.** Reed Beds, the Fallen Log, the Deep
  Hole and the Lily Shade each hold different fish, and the lake changes
  from dawn through midday and golden hour to dusk — trout rise early, the
  moon eel only comes out at last light, and a golden koi is rumoured
  among the lilies.
- **Eight species, eight fights.** Dawn minnow, reed perch, glass carp,
  ember trout, moss catfish, silver pike, golden koi and moon eel — each
  drawn with its own pattern, weighted by spot, hour and bait, and fighting
  in its own style: steady, surging, diving or leaping.
- **Read, don't mash.** A nibble dips the bobber a little; a bite plunges
  it under with a splash and a ping. Strike early and you spook the fish.
  A shadow drifts in under the surface as the bite approaches.
- **Tension is the fight.** Hold to reel and the meter climbs; a surging
  fish telegraphs itself with a widening ring, then runs — give line or
  cross the SNAP mark and lose it, but go slack during a run and the hook
  slips free. Tiring fish rest longer; the catch lands with a splash, a
  card, and its weight, length and price.
- **A ledger and a tackle shop.** Every catch is logged with species,
  weight, length, spot and hour; the day's worth is always on the HUD.
  Spend coins on sweetcorn, spinner lures and night moths, or upgrade rod
  (cast range, hook window), reel (wind speed, tension shed) and line
  (snap forgiveness) — gear that changes how the cast and fight feel.
- **A whole day, rated.** The clock runs 05:30–19:30, the sun crosses the
  sky, mist burns off and returns, and at dusk the ledger closes with a
  star rating for worth, variety and trophies.
- **Keyboard and mouse.** Hold/release Space or mouse to cast, strike and
  reel; 1–4 pick a spot, B cycles bait, L opens ledger & shop, P pauses,
  M mutes. Aim with the mouse or arrow keys.
- **All original, all synthesised.** Canvas-painted lake, dock, angler and
  fish; WebAudio lake bed, dawn birds, cast whoosh, bobber plop, bite
  ping, reel clicks and drag squeal. No images, no audio files, no network.

## Layout

- `game/index.html` — the page; opens in desktop Chrome and plays offline.
- `game/src/game.js` — simulation: cast, bobber reads, hook, tension fight,
  day clock, catch records.
- `game/src/species.js` — the eight fish, baits, gear and handling numbers.
- `game/src/lake.js` — spots, day phases, sky/water palettes, stage geometry.
- `game/src/render.js` — canvas painting: lake, angler, fish, HUD, title,
  catch card, ledger/shop and day-end screens.
- `game/src/shop.js` — ledger rows, day totals, rating, tackle shop.
- `game/src/input.js`, `game/src/audio.js`, `game/src/rng.js` — controls,
  synthesised sound, seeded randomness.
- `game/src/main.js` — boot and loop, plus `?shot=` screenshot staging and
  `?selftest=1` headless checks.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (cover first): a pike on
  the line at golden hour, the title, a trophy koi counted, the ledger and
  tackle shop showing what the day was worth.

## Run it

```sh
node serve.ts            # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in, locally
```

Node 22.18 or later; no dependencies and nothing to install. MIT licensed.
