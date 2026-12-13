// The lake's fish, baits and gear. Every species has its own look, home
// water, favourite hours, bait taste, fight style and price, so where and
// when you cast — and what is on the hook — genuinely changes the day.
//
// spots: reed | log | deep | lily      times: dawn|morning|midday|golden|dusk
// fight: steady | surger | diver | jumper

export const SPECIES = [
  { id: 'minnow', name: 'Dawn Minnow', latin: 'the quick silver',
    body: '#c8d6d2', belly: '#eef3ec', fin: '#8fb0a8', stripe: '#7fa39b', pattern: 'plain',
    kg: [0.08, 0.35], cm: [9, 18], coinsPerKg: 26, strength: 0.35, fight: 'steady',
    spots: { reed: 3, lily: 3, log: 1, deep: 0.4 },
    times: { dawn: 3, morning: 2.4, midday: 1.6, golden: 2, dusk: 1.2 },
    baits: { worm: 2.4, corn: 2, spinner: 0.5, moth: 1 }, rarity: 10 },
  { id: 'perch', name: 'Reed Perch', latin: 'striped ambusher',
    body: '#7fae56', belly: '#e8e3b8', fin: '#d97b3f', stripe: '#3d5c33', pattern: 'bars',
    kg: [0.25, 1.1], cm: [16, 34], coinsPerKg: 34, strength: 0.62, fight: 'steady',
    spots: { reed: 3.4, log: 2, lily: 1.6, deep: 0.6 },
    times: { dawn: 2.2, morning: 3, midday: 1.8, golden: 2.6, dusk: 1.4 },
    baits: { worm: 2.6, corn: 1.2, spinner: 2.2, moth: 1 }, rarity: 9 },
  { id: 'carp', name: 'Glass Carp', latin: 'slow gold of the shallows',
    body: '#c9a45c', belly: '#f0dcab', fin: '#a87f3e', stripe: '#8a6a30', pattern: 'scales',
    kg: [0.8, 3.4], cm: [30, 62], coinsPerKg: 30, strength: 0.95, fight: 'diver',
    spots: { lily: 3.2, reed: 2, log: 1.2, deep: 1 },
    times: { dawn: 2, morning: 2.4, midday: 2.8, golden: 2.2, dusk: 1.2 },
    baits: { worm: 1.6, corn: 3.4, spinner: 0.4, moth: 0.8 }, rarity: 7 },
  { id: 'trout', name: 'Ember Trout', latin: 'sparks in cold water',
    body: '#5d7d8c', belly: '#e9d9c8', fin: '#c96a4a', stripe: '#e08a5a', pattern: 'spots',
    kg: [0.4, 1.9], cm: [24, 48], coinsPerKg: 52, strength: 1.05, fight: 'jumper',
    spots: { deep: 3.2, log: 2.2, reed: 0.8, lily: 0.5 },
    times: { dawn: 3.2, morning: 2.2, midday: 0.9, golden: 2.8, dusk: 1.8 },
    baits: { worm: 1.8, corn: 0.6, spinner: 3.2, moth: 2 }, rarity: 6 },
  { id: 'catfish', name: 'Moss Catfish', latin: 'the log-dweller',
    body: '#5c6650', belly: '#b9bfa4', fin: '#454f3c', stripe: '#39422f', pattern: 'whiskers',
    kg: [1.2, 5.2], cm: [38, 78], coinsPerKg: 38, strength: 1.35, fight: 'diver',
    spots: { log: 3.6, deep: 2, reed: 0.7, lily: 0.8 },
    times: { dawn: 1.6, morning: 1.2, midday: 1, golden: 2, dusk: 3.4 },
    baits: { worm: 3.2, corn: 1, spinner: 0.8, moth: 1.6 }, rarity: 5 },
  { id: 'pike', name: 'Silver Pike', latin: 'a thrown spear',
    body: '#93a8a4', belly: '#e6ece4', fin: '#5f7a72', stripe: '#d7e2d4', pattern: 'pike',
    kg: [0.9, 4.2], cm: [45, 88], coinsPerKg: 56, strength: 1.3, fight: 'surger',
    spots: { reed: 2.6, deep: 2.4, log: 1.8, lily: 1 },
    times: { dawn: 2.6, morning: 2.6, midday: 1.2, golden: 3, dusk: 1.6 },
    baits: { worm: 1.2, corn: 0.4, spinner: 3.6, moth: 1 }, rarity: 4.4 },
  { id: 'koi', name: 'Golden Koi', latin: 'the lake keeps one secret',
    body: '#e8a33d', belly: '#fbe3ae', fin: '#f4c46a', stripe: '#fff3d6', pattern: 'koi',
    kg: [0.7, 2.6], cm: [32, 58], coinsPerKg: 130, strength: 1.15, fight: 'jumper',
    spots: { lily: 3, reed: 1.4, log: 0.6, deep: 0.8 },
    times: { dawn: 2.4, morning: 1.6, midday: 1.4, golden: 3.4, dusk: 1.4 },
    baits: { worm: 1.4, corn: 2.8, spinner: 0.8, moth: 2.2 }, rarity: 1.15 },
  { id: 'eel', name: 'Moon Eel', latin: 'only after the light goes',
    body: '#46586e', belly: '#a9bccd', fin: '#33445a', stripe: '#cfe0ee', pattern: 'eel',
    kg: [0.5, 2.2], cm: [50, 95], coinsPerKg: 72, strength: 1.25, fight: 'surger',
    spots: { deep: 3.4, log: 2.4, reed: 0.5, lily: 0.6 },
    times: { dawn: 0.7, morning: 0.4, midday: 0.25, golden: 1.6, dusk: 4 },
    baits: { worm: 2.2, corn: 0.5, spinner: 1.2, moth: 3.6 }, rarity: 2.6 },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Baits are spent one per cast (worms are dug free, so they never run out).
export const BAITS = [
  { id: 'worm', name: 'Worm', price: 0, stock: Infinity, blurb: 'Dug at dawn. Everything nibbles it.' },
  { id: 'corn', name: 'Sweetcorn', price: 3, stock: 6, blurb: 'Carp and koi cannot leave it alone.' },
  { id: 'spinner', name: 'Spinner lure', price: 6, stock: 4, blurb: 'Flash and thump for trout and pike.' },
  { id: 'moth', name: 'Night moth', price: 5, stock: 4, blurb: 'For whatever rises at dusk.' },
];
export const baitById = (id) => BAITS.find((b) => b.id === id);

// Gear upgrades: three levels each, bought with the day's earnings. Each one
// changes how the cast, the hook or the fight actually feels.
export const GEAR = [
  { id: 'rod', name: 'Rod', levels: ['Willow switch', 'Split-cane rod', 'Carbon rod'],
    costs: [45, 110], blurb: 'Longer casts, a kinder hook window.' },
  { id: 'reel', name: 'Reel', levels: ['Wooden spool', 'Brass reel', 'Smooth-drag reel'],
    costs: [40, 100], blurb: 'Reels faster, sheds tension quicker.' },
  { id: 'line', name: 'Line', levels: ['Cotton thread', 'Braided line', 'Silk-steel line'],
    costs: [35, 90], blurb: 'Forgives more tension before it snaps.' },
];
export const gearById = (id) => GEAR.find((g) => g.id === id);

// Derived handling numbers for a set of gear levels {rod, reel, line} 0..2.
export function handling(gear) {
  return {
    castRange: [46, 58, 70][gear.rod],          // metres at full power
    hookWindow: [0.85, 1.05, 1.3][gear.rod],   // seconds to strike
    reelSpeed: [5.2, 6.6, 8.2][gear.reel],     // metres per second wound in
    tensionShed: [46, 58, 74][gear.reel],      // tension lost per second released
    snapGrace: [0.35, 0.6, 0.95][gear.line],   // seconds over the limit tolerated
    tensionLimit: [100, 108, 118][gear.line],  // meter scale; snap line sits at 100
  };
}
