// Fish picking: which species can bite at a spot and hour, and how big
// the one on the line is. Weight is rarity-weighted (a heavy fish is rare);
// value follows weight so a big fish is worth more.

import { FISH } from './config.js';

// Species that can bite right now (spot + game hour), with bait modifiers
// applied as weights. Returns null when nothing is in season.
export function availableSpecies(spotId, hour, baitEffect, rng) {
  const entries = [];
  for (const sp of FISH) {
    if (!sp.spots.includes(spotId)) continue;
    if (!sp.hours.includes(hour)) continue;
    let w = sp.weightRarity;
    if (sp.rarity === '稀有') w *= baitEffect.rare ?? 1;
    if (sp.rarity === '传说') w *= baitEffect.legend ?? 1;
    entries.push([sp, w]);
  }
  if (entries.length === 0) return null;
  return rng.weighted(entries);
}

// Roll one fish of a species: weight (kg, 2 decimals) and value (coins).
// Value tracks weight inside the species range, with a little jitter.
export function rollFish(species, rng) {
  const [wMin, wMax] = species.weight;
  const [vMin, vMax] = species.value;
  // rarity-weighted weight: square the roll so heavy fish are uncommon
  const t = Math.pow(rng.next(), 1.6);
  const weight = Math.round((wMin + (wMax - wMin) * t) * 100) / 100;
  const frac = (weight - wMin) / Math.max(0.001, wMax - wMin);
  const jitter = rng.range(-0.06, 0.06);
  const value = Math.max(vMin, Math.round(vMin + (vMax - vMin) * Math.min(1, Math.max(0, frac + jitter))));
  return { species, weight, value, stars: starsFor(species, frac) };
}

// Star rating from the weight percentile inside the species range.
export function starsFor(species, frac) {
  if (species.stars >= 4) return frac > 0.75 ? 4 : 3;
  if (species.stars === 3) return frac > 0.7 ? 4 : 3;
  if (species.stars === 2) return frac > 0.7 ? 3 : 2;
  return frac > 0.7 ? 2 : 1;
}

// A small helper for the log/shop: total value of a list of caught fish.
export function totalValue(caught) {
  return caught.reduce((sum, f) => sum + f.value, 0);
}
