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

/** What to put on one side, starting from what is already loaded. */
export type PlatePlan = {
  /** Plates on one side, from the inside (first loaded) to the outside. */
  stack: number[];
  /** How many plates of the previous stack stay where they are (from the inside). */
  keep: number;
  /** Plates to take off (outermost first), per side. */
  remove: number[];
  /** Plates to add on the outside, in order, per side. */
  add: number[];
};

/** Big 15,9 kg plates are awkward: count one as two extra moves, so they're used only when needed. */
const BIG = 15.9;
const BIG_COST = 2;
const TOL = 0.26; // per side: loads closer than ~0.5 kg in total count as the same

function subsetsOf(pool: number[]): number[][] {
  const out: number[][] = [];
  const n = pool.length;
  for (let mask = 0; mask < 1 << n; mask++) out.push(pool.filter((_, i) => mask & (1 << i)));
  return out;
}

/**
 * Rack pins hold plenty of plates, but a pile of small ones is a pain: at most two
 * 1 kg, two 2 kg and four 5 kg per side. 10 kg plates are used only when the
 * lighter ones aren't enough (they count as 2,5 moves).
 */
const RACK_MAX: Record<number, number> = { 5: 4, 2: 2, 1: 2 };
const TEN_COST = 1.5;

/** Ways to add `rest` kg on a rack pin that already holds `kept`, fewest plates first. */
function rackFills(rest: number, kept: number[]): number[][] {
  const r = Math.round(rest);
  if (r < 0 || Math.abs(r - rest) > TOL) return [];
  const room = (p: number) => (RACK_MAX[p] ?? 99) - kept.filter((x) => x === p).length;
  const out: number[][] = [];
  for (let c5 = 0; c5 <= room(5); c5++)
    for (let c2 = 0; c2 <= room(2); c2++)
      for (let c1 = 0; c1 <= room(1); c1++) {
        const left = r - 5 * c5 - 2 * c2 - c1;
        if (left < 0 || left % 10) continue;
        out.push([...Array(left / 10).fill(10), ...Array(c5).fill(5), ...Array(c2).fill(2), ...Array(c1).fill(1)]);
      }
  return out.sort((a, b) => a.length - b.length);
}

/**
 * Plates for `kg` (total) changing as little as possible from `prev` (one side,
 * inside → outside): only the outermost plates come off, new ones go on the outside.
 * With no previous load it simply builds the load, avoiding the 15,9 kg plates if it can.
 */
export function planPlates(rig: PlateRig, kg: number, prev: number[] | null, bigFirst = false): PlatePlan | null {
  if (rig === 'none' || kg <= 0) return null;
  const side = kg / 2;
  // lat machine: the 15,9 kg plate always goes on first, whenever the load allows it
  const bigBase = bigFirst && rig === 'powertec' && side >= BIG - TOL;
  const before = prev ?? [];
  let best: (PlatePlan & { cost: number; plates: number; err: number }) | null = null;
  for (let k = before.length; k >= 0; k--) {
    const kept = before.slice(0, k);
    const rest = side - kept.reduce((a, b) => a + b, 0);
    if (rest < -TOL) continue;
    if (bigBase && k > 0 && kept[0] !== BIG) continue;
    let options: number[][];
    if (rig === 'rack') {
      options = rackFills(rest, kept);
    } else {
      const pool = [...POWERTEC_SIDE];
      for (const p of kept) pool.splice(pool.indexOf(p), 1);
      options = subsetsOf(pool).filter((s) => Math.abs(s.reduce((a, b) => a + b, 0) - rest) <= TOL);
    }
    if (bigBase && k === 0) options = options.filter((o) => o.includes(BIG));
    for (const opt of options) {
      const add = [...opt].sort((a, b) => b - a);
      const remove = before.slice(k).reverse();
      const cost =
        remove.length +
        add.length +
        (rig === 'rack' ? TEN_COST * add.filter((p) => p === 10).length : bigBase ? 0 : BIG_COST * add.filter((p) => p === BIG).length);
      const err = Math.abs(add.reduce((a, b) => a + b, 0) - rest);
      const plates = k + add.length;
      if (
        !best ||
        cost < best.cost ||
        (cost === best.cost && (err < best.err - 0.01 || (Math.abs(err - best.err) <= 0.01 && plates < best.plates)))
      )
        best = { stack: [...kept, ...add], keep: k, remove, add, cost, plates, err };
    }
  }
  // that load can't be built with the 15,9 at the bottom: plan it the normal way
  if (!best) return bigBase ? planPlates(rig, kg, prev, false) : null;
  const { stack, keep, remove, add } = best;
  return { stack, keep, remove, add };
}

/**
 * Plates set by set: each load starts from the previous one (the first from an empty bar).
 * Returns one plan per load, in order.
 */
export function planSequence(rig: PlateRig, kgs: number[], bigFirst = false): (PlatePlan | null)[] {
  const out: (PlatePlan | null)[] = [];
  let prev: number[] | null = null;
  for (const kg of kgs) {
    const plan = planPlates(rig, kg, prev, bigFirst);
    out.push(plan);
    if (plan) prev = plan.stack;
    else if (kg <= 0) prev = null;
  }
  return out;
}

/** Plates moved (off + on) to go from `prev` to the plan. */
export const movesOf = (p: PlatePlan) => p.remove.length + p.add.length;

/**
 * − / + starting from the plates on the bar: the nearest load in that direction
 * that needs at most 3 moves (e.g. add one plate, or swap the outer ones), so you
 * don't have to unload everything. If none is close, the plain next load.
 */
export function stepFromStack(rig: PlateRig, kg: number, dir: 1 | -1, step: number, stack: number[] | null, bigFirst = false): number {
  const plain = stepKg(rig, kg, dir, step);
  if (rig === 'none' || !stack?.length) return plain;
  const loads = loadsFor(rig)
    .map((l) => l.kg)
    .filter((x) => (dir > 0 ? x > kg + 0.05 : x < kg - 0.05));
  if (dir < 0) loads.reverse();
  // look a few loads ahead (up to ~6 kg away), take the first easy one
  const sum = (p: PlatePlan | null) => (p ? p.stack.reduce((a, b) => a + b, 0) * 2 : kg);
  const here = sum(planPlates(rig, kg, stack, bigFirst));
  for (const target of loads.slice(0, 8)) {
    if (Math.abs(target - kg) > 6.5) break;
    const plan = planPlates(rig, target, stack, bigFirst);
    // skip totals that end up with the same plates as now (e.g. 69 vs 69,5)
    if (!plan || Math.abs(sum(plan) - here) < 0.6) continue;
    if (bigFirst && rig === 'powertec' && target >= 2 * BIG && plan.stack[0] !== BIG) continue;
    if (movesOf(plan) <= 3 && (bigFirst || !plan.add.includes(BIG)) && (rig !== 'rack' || !plan.add.includes(10))) return target;
  }
  return dir < 0 && !loads.length ? 0 : plain;
}

/** Lat machine on the Powertec: the 15,9 kg plate goes on first. */
export const bigFirstOf = (ex: Pick<Exercise, 'id' | 'name'>) => ex.id === 'lat' || /\blat\b|pulldown/i.test(ex.name);
