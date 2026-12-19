import type { Exercise, PlateRig } from './types';

/**
 * Plates available at the gym. The load is always split in two equal halves
 * (one per side / pin), so the total is 2 × the plates on one side.
 * Not meant to be precise to the gram: totals are rounded to 0.1 kg.
 */

/** Powertec: big-hole plates, one side's worth (the user owns pairs, 8 × 10 kg → 4 per side). */
const POWERTEC_SIDE = [15.9, 11.3, 10, 10, 10, 10, 4.5, 2.3, 1.13];
/** Cable rack, dumbbells and barbell: lots of 10 / 5 / 2 / 1 kg plates. */
const RACK_PLATES = [10, 5, 2, 1];
const RACK_MAX_SIDE = 60;

export type Load = { kg: number; perSide: number[] };

export const RIGS: { id: PlateRig; label: string; hint: string }[] = [
  { id: 'powertec', label: 'Powertec', hint: 'Dischi grandi: 15,9 · 11,3 · 10 · 4,5 · 2,3 · 1,13' },
  { id: 'rack', label: 'Dischi rack', hint: 'Cavi, manubri, bilanciere: dischi da 10 · 5 · 2 · 1' },
  { id: 'none', label: 'Libero', hint: 'Nessun disco: il carico sale dell’incremento scelto' },
];

const r1 = (n: number) => Math.round(n * 10) / 10;

function powertecLoads(): Load[] {
  const best = new Map<number, number[]>();
  const n = POWERTEC_SIDE.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const side = POWERTEC_SIDE.filter((_, i) => mask & (1 << i));
    const kg = r1(2 * side.reduce((a, b) => a + b, 0));
    const prev = best.get(kg);
    if (!prev || side.length < prev.length)
      best.set(
        kg,
        side.sort((a, b) => b - a),
      );
  }
  const all = [...best.entries()].map(([kg, perSide]) => ({ kg, perSide })).sort((a, b) => a.kg - b.kg);
  // two loads less than 0.5 kg apart are the same thing in practice: keep the one with fewer plates
  const out: Load[] = [];
  for (const l of all) {
    const last = out[out.length - 1];
    if (last && l.kg - last.kg < 0.5) {
      if (l.perSide.length < last.perSide.length) out[out.length - 1] = l;
    } else out.push(l);
  }
  return out;
}

function rackLoads(): Load[] {
  const out: Load[] = [];
  for (let side = 1; side <= RACK_MAX_SIDE; side++) {
    const perSide: number[] = [];
    let left = side;
    for (const p of RACK_PLATES) {
      while (left >= p) {
        perSide.push(p);
        left -= p;
      }
    }
    out.push({ kg: side * 2, perSide });
  }
  return out;
}

const cache: Partial<Record<PlateRig, Load[]>> = {};

/** Every total you can load on the rig, lightest first (empty for 'none'). */
export function loadsFor(rig: PlateRig): Load[] {
  if (rig === 'none') return [];
  return (cache[rig] ??= rig === 'powertec' ? powertecLoads() : rackLoads());
}

// Powertec: chest presses, back, Scott curl and squat (not the sissy squat)
const POWERTEC_RE = /powertec|scott|(?<!sissy )squat/i;
// cables, dumbbells and the barbell (deadlift) all take the small rack plates
const RACK_RE = /cav[oi]|corda|rack|pulley|croci|pushdown|tricip|manubr|bilancier|stacc/i;
const BACK_RE = /schiena|dorsal/i;

/**
 * Which plates the exercise uses. An explicit choice wins; otherwise it is
 * guessed from name / equipment / muscles (back work is done on the Powertec).
 */
export function rigOf(ex: Pick<Exercise, 'name' | 'equipment' | 'muscles' | 'plates'>): PlateRig {
  if (ex.plates) return ex.plates;
  const text = `${ex.name} ${ex.equipment}`;
  if (POWERTEC_RE.test(text) || BACK_RE.test(ex.muscles[0] ?? '')) return 'powertec';
  if (RACK_RE.test(text)) return 'rack';
  return 'none';
}

/** Closest load that can actually be built (or null for 'none' / no plates). */
export function nearestLoad(rig: PlateRig, kg: number): Load | null {
  const loads = loadsFor(rig);
  if (!loads.length || kg <= 0) return null;
  return loads.reduce((a, b) => (Math.abs(b.kg - kg) < Math.abs(a.kg - kg) ? b : a));
}

/** Snaps a typed / computed weight to something buildable (0 stays 0). */
export function snapKg(rig: PlateRig, kg: number): number {
  return nearestLoad(rig, kg)?.kg ?? kg;
}

/**
 * Next buildable load above (dir 1) or below (dir -1) the current one.
 * Below the lightest load you get 0 (no plates). With no plates, `step` is used.
 */
export function stepKg(rig: PlateRig, kg: number, dir: 1 | -1, step: number): number {
  const loads = loadsFor(rig);
  if (!loads.length) return Math.max(0, r1(kg + dir * step));
  // a weight you can't build (e.g. an old 82,5) counts as the closest one you can
  const near = nearestLoad(rig, kg);
  if (near && Math.abs(near.kg - kg) < 1.5) kg = near.kg;
  if (dir > 0) return (loads.find((l) => l.kg > kg + 0.05) ?? loads[loads.length - 1]).kg;
  for (let i = loads.length - 1; i >= 0; i--) if (loads[i].kg < kg - 0.05) return loads[i].kg;
  return 0;
}
