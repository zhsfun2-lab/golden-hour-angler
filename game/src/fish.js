// Which fish bites, how heavy it is and what it is worth.
// The roll depends on where the bobber landed, what time it is and which bait
// is on the hook, so spots, times and gear all matter.
import { SPECIES, ZONES, phaseAt } from './config.js';
import { range, weightedPick } from './random.js';

export function zoneAt(distance) {
  for (const z of ZONES) if (distance >= z.min && distance < z.max) return z;
  return ZONES[ZONES.length - 1];
}

/**
 * Roll one fish for a bobber at `distance` metres, at clock `minutes`, with the
 * equipped bait's `rare` multiplier. Rarer fish are heavier to fight and worth
 * more; the legendary pike only shows at night in deep water.
 */
export function rollFish(rng, distance, minutes, baitRare) {
  const zone = zoneAt(distance);
  const phase = phaseAt(minutes);
  const candidates = [];
  for (const sp of SPECIES) {
    if (!sp.zones.includes(zone.id)) continue;
    if (!sp.times.includes(phase)) continue;
    // Rarity weights the draw: common fish dominate, rare ones are a treat.
    let weight = sp.rarity === 1 ? 42 : sp.rarity === 2 ? 16 : sp.rarity === 3 ? 5 : 1.6;
    if (sp.rarity >= 3) weight *= baitRare;
    // Deep water tilts the draw toward the bigger species.
    if (zone.id === 'deep' && sp.rarity >= 2) weight *= 1.4;
    candidates.push({ value: sp, weight });
  }
  const species = candidates.length > 0
    ? weightedPick(rng, candidates)
    : SPECIES[0];
  // Weight skews toward the small end: a trophy fish is rare by design.
  const t = Math.pow(rng(), 1.6);
  const weightKg = species.weightKg[0] + t * (species.weightKg[1] - species.weightKg[0]);
  const valueFrac = (weightKg - species.weightKg[0]) / (species.weightKg[1] - species.weightKg[0]);
  const value = Math.max(
    species.value[0],
    Math.round(species.value[0] + valueFrac * (species.value[1] - species.value[0])),
  );
  return {
    species,
    weightKg: Math.round(weightKg * 100) / 100,
    value,
    // Fight length and pull strength grow with the fish.
    distance,
    stamina: 0.55 + valueFrac * 0.9 + species.fight * 0.35,
    pull: species.fight * (0.7 + valueFrac * 0.6),
  };
}

/** A short, readable label for the catch card and the log. */
export function fishLabel(fish) {
  return `${fish.species.name} ${fish.weightKg.toFixed(2)}kg`;
}

/** Stars for the rarity, e.g. "★★☆☆". */
export function rarityStars(species) {
  return '★'.repeat(species.stars) + '☆'.repeat(4 - species.stars);
}
