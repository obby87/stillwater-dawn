// The ledger and the tackle shop: what the day was worth, and spending it.
// Kept apart from the simulation so the bookkeeping (totals, best fish,
// ratings, prices) can be self-tested without a fight.

import { BAITS, GEAR, baitById, gearById, speciesById } from './species.js';
import { spotById, clockText } from './lake.js';

// Rows for the catch ledger, newest last, with running totals.
export function ledgerRows(game) {
  let value = 0, kg = 0;
  return game.catches.map((c, i) => {
    value += c.value; kg += c.kg;
    return {
      n: i + 1, name: c.name, kg: c.kg, cm: c.cm, value: c.value,
      spot: spotById(c.spotId)?.name ?? c.spotId,
      clock: clockText(c.clock), trophy: c.trophy,
      runningValue: value, runningKg: Math.round(kg * 100) / 100,
    };
  });
}

export function dayTotals(game) {
  const kg = game.catches.reduce((sum, c) => sum + c.kg, 0);
  const best = game.catches.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
  const kinds = new Set(game.catches.map((c) => c.speciesId)).size;
  return {
    count: game.catches.length,
    kg: Math.round(kg * 100) / 100,
    value: game.dayValue,
    coins: game.coins,
    best,
    kinds,
    casts: game.casts,
    lost: game.lost,
  };
}

// End-of-day rating: worth, variety and a trophy all count.
export function dayRating(game) {
  const t = dayTotals(game);
  let score = t.value + t.kinds * 18 + (t.best?.trophy ? 60 : 0) + t.count * 6;
  if (t.count === 0) return { stars: 0, label: 'The lake kept its secrets', score };
  if (score >= 620) return { stars: 5, label: 'A day they will sing about', score };
  if (score >= 430) return { stars: 4, label: 'A heavy creel, well earned', score };
  if (score >= 270) return { stars: 3, label: 'A fine day on the water', score };
  if (score >= 140) return { stars: 2, label: 'Supper, and a story', score };
  return { stars: 1, label: 'A quiet day, honestly fished', score };
}

// Everything buyable right now, in display order: bait bundles, then gear.
export function shopItems(game) {
  const items = [];
  for (const bait of BAITS) {
    if (bait.price === 0) continue;
    items.push({
      kind: 'bait', id: bait.id, name: `${bait.name} x5`, price: bait.price * 5,
      detail: `${bait.blurb} (have ${game.baitStock[bait.id]})`,
      affordable: game.coins >= bait.price * 5,
    });
  }
  for (const gear of GEAR) {
    const level = game.gear[gear.id];
    if (level >= 2) {
      items.push({
        kind: 'gear', id: gear.id, name: gear.levels[2], price: null,
        detail: `${gear.name}: best there is. ${gear.blurb}`, affordable: false, maxed: true,
      });
    } else {
      items.push({
        kind: 'gear', id: gear.id, name: gear.levels[level + 1], price: gear.costs[level],
        detail: `${gear.name} upgrade. ${gear.blurb}`,
        affordable: game.coins >= gear.costs[level],
      });
    }
  }
  return items;
}

// Buy one shop item by kind+id. Returns {ok, message}; never spends on fail.
export function buyItem(game, kind, id) {
  if (kind === 'bait') {
    const bait = baitById(id);
    const price = bait.price * 5;
    if (!bait || bait.price === 0) return { ok: false, message: 'Worms are dug free.' };
    if (game.coins < price) return { ok: false, message: `Need ${price} coins for ${bait.name}.` };
    game.coins -= price;
    game.baitStock[id] += 5;
    return { ok: true, message: `Bought 5 ${bait.name} for ${price} coins.` };
  }
  if (kind === 'gear') {
    const gear = gearById(id);
    const level = game.gear[id];
    if (!gear || level >= 2) return { ok: false, message: 'Already the best there is.' };
    const price = gear.costs[level];
    if (game.coins < price) return { ok: false, message: `Need ${price} coins for the ${gear.levels[level + 1]}.` };
    game.coins -= price;
    game.gear[id] = level + 1;
    return { ok: true, message: `${gear.levels[level + 1]} in hand. ${gear.blurb}` };
  }
  return { ok: false, message: 'Nothing by that name in the tackle box.' };
}

export function speciesTally(game) {
  const tally = new Map();
  for (const c of game.catches) {
    const row = tally.get(c.speciesId) ?? { name: speciesById(c.speciesId).name, count: 0, value: 0 };
    row.count++; row.value += c.value;
    tally.set(c.speciesId, row);
  }
  return [...tally.values()].sort((a, b) => b.value - a.value);
}
