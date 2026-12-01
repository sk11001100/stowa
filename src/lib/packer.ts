import type { Item, StopId, Vehicle } from "./data";

// Extreme-point 3D bin packing with real loading rules:
// - later stops load first, so earlier stops can be unloaded without moving anything
// - a box needs most of its base supported, nothing stacks on fragile cargo, heavy never rests on light
// - "this side up" items only turn around the vertical axis, everything else may lie on any face
// - the payload limit is respected
// Several strategies run and the fullest, best balanced plan wins. It is deterministic, so plans are repeatable.

export type Placed = {
  id: string;
  sku: string;
  unit: number;
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
  kg: number;
  stop: StopId;
  // Nothing may rest on it: fragile, or marked "do not stack".
  noStack: boolean;
};

// Limits from typed rules and boxes a person fixed in place. Limits shrink the space boxes may use,
// but utilisation is still measured against the whole vehicle.
export type PackOptions = {
  locked?: Placed[];
  maxHeight?: number;
  doorGap?: number;
  payload?: number;
};

export type Plan = {
  placed: Placed[];
  unplaced: { sku: string; count: number; reason: "space" | "payload" }[];
  volume: number;
  utilisation: number;
  weight: number;
  cog: { x: number; y: number; z: number };
  // Offset of the centre of gravity from the vehicle centre, as a fraction of length / width.
  cogOffset: { long: number; lat: number };
  strategy: string;
  // How many strategies were compared, and how long that took. Zero for a plan that hasn't been packed yet.
  tried: number;
  ms: number;
};

type Point = { x: number; y: number; z: number };
type Box = Point & { l: number; w: number; h: number };
type Dims = [l: number, w: number, h: number];

type Strategy = {
  name: string;
  // Order of units within one stop.
  order: (a: Item, b: Item) => number;
  // Which free corner to fill first: deepest wall first, or floor first.
  fill: "wall" | "floor";
  // Which orientation to try first at a corner.
  turn: "flat" | "short";
};

const EPS = 1e-6;
const MIN_SUPPORT = 0.75;
// A box may rest on another that weighs a little less, never on one that is much lighter.
const MAX_LOAD_RATIO = 1.25;
const BALANCED_LAT = 0.01;

const vol = (i: Item) => i.l * i.w * i.h;
const orders: Record<string, Strategy["order"]> = {
  volume: (a, b) => vol(b) - vol(a) || b.kg - a.kg,
  weight: (a, b) => b.kg - a.kg || vol(b) - vol(a),
  base: (a, b) => b.l * b.w - a.l * a.w || b.h - a.h,
  height: (a, b) => b.h - a.h || vol(b) - vol(a),
};

const strategies: Strategy[] = Object.entries(orders).flatMap(([key, order]) =>
  (["wall", "floor"] as const).flatMap((fill) =>
    (["flat", "short"] as const).map((turn) => ({ name: `${key}·${fill}·${turn}`, order, fill, turn })),
  ),
);

const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - EPS && b0 < a1 - EPS;
const near = (a: number, b: number) => Math.abs(a - b) < EPS;

const intersects = (a: Box, b: Box) =>
  overlaps(a.x, a.x + a.l, b.x, b.x + b.l) &&
  overlaps(a.y, a.y + a.h, b.y, b.y + b.h) &&
  overlaps(a.z, a.z + a.w, b.z, b.z + b.w);

const footprint = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.z + a.w, b.z + b.w) - Math.max(a.z, b.z));

function orientations(item: Item, turn: Strategy["turn"]): Dims[] {
  const { l, w, h } = item;
  const all: Dims[] = item.upright
    ? [[l, w, h], [w, l, h]]
    : [[l, w, h], [w, l, h], [l, h, w], [h, l, w], [w, h, l], [h, w, l]];
  const unique = all.filter((d, i) => all.findIndex((e) => near(e[0], d[0]) && near(e[1], d[1]) && near(e[2], d[2])) === i);
  // Flat keeps the centre of mass low. Short uses the least container length, which builds tight walls.
  return unique.sort(turn === "flat" ? (a, b) => a[2] - b[2] || a[0] - b[0] : (a, b) => a[0] - b[0] || a[2] - b[2]);
}

function supported(box: Box, kg: number, placed: Placed[]) {
  if (box.y < EPS) return true;
  let area = 0;
  for (const q of placed) {
    if (!near(q.y + q.h, box.y)) continue;
    const a = footprint(box, q);
    if (a < EPS) continue;
    if (q.noStack || kg > q.kg * MAX_LOAD_RATIO) return false;
    area += a;
  }
  return area >= MIN_SUPPORT * box.l * box.w;
}

// A box is blocked if cargo for a later stop sits between it and the doors.
function blocked(box: Box, stop: StopId, placed: Placed[]) {
  return placed.some(
    (q) =>
      q.stop > stop &&
      q.x >= box.x + box.l - EPS &&
      overlaps(box.y, box.y + box.h, q.y, q.y + q.h) &&
      overlaps(box.z, box.z + box.w, q.z, q.z + q.w),
  );
}

// Slide a new corner back along an axis until it meets a box or a wall, so corners sit on real surfaces.
function project(p: Point, axis: "x" | "y" | "z", placed: Placed[]): Point {
  let to = 0;
  for (const q of placed) {
    const inX = p.x >= q.x - EPS && p.x < q.x + q.l - EPS;
    const inY = p.y >= q.y - EPS && p.y < q.y + q.h - EPS;
    const inZ = p.z >= q.z - EPS && p.z < q.z + q.w - EPS;
    if (axis === "x" && inY && inZ && q.x + q.l <= p.x + EPS) to = Math.max(to, q.x + q.l);
    if (axis === "y" && inX && inZ && q.y + q.h <= p.y + EPS) to = Math.max(to, q.y + q.h);
    if (axis === "z" && inX && inY && q.z + q.w <= p.z + EPS) to = Math.max(to, q.z + q.w);
  }
  return { ...p, [axis]: to };
}

function corners(b: Placed, placed: Placed[]): Point[] {
  const right = { x: b.x + b.l, y: b.y, z: b.z };
  const top = { x: b.x, y: b.y + b.h, z: b.z };
  const side = { x: b.x, y: b.y, z: b.z + b.w };
  return [
    right, top, side,
    project(right, "y", placed), project(right, "z", placed),
    project(top, "x", placed), project(top, "z", placed),
    project(side, "x", placed), project(side, "y", placed),
  ];
}

// Keep only corners that are still free and inside the space, without duplicates.
function freeCorners(points: Point[], placed: Placed[], space: Box) {
  const next = points.filter(
    (p) =>
      p.x < space.l - EPS && p.y < space.h - EPS && p.z < space.w - EPS &&
      !placed.some((q) => p.x >= q.x - EPS && p.x < q.x + q.l - EPS && p.y >= q.y - EPS && p.y < q.y + q.h - EPS && p.z >= q.z - EPS && p.z < q.z + q.w - EPS),
  );
  return next.filter((p, i) => next.findIndex((q) => near(q.x, p.x) && near(q.y, p.y) && near(q.z, p.z)) === i);
}

function run(items: Item[], v: Vehicle, s: Strategy, opts: PackOptions) {
  const locked = (opts.locked ?? []).map((b) => ({ ...b }));
  const lockedIds = new Set(locked.map((b) => b.id));
  const units = items
    .slice()
    .sort((a, b) => b.stop - a.stop || s.order(a, b))
    .flatMap((item) => Array.from({ length: item.qty }, (_, unit) => ({ item, unit })))
    .filter(({ item, unit }) => !lockedIds.has(`${item.sku}-${unit}`));
  const space: Box = { x: 0, y: 0, z: 0, l: v.l - (opts.doorGap ?? 0), w: v.w, h: Math.min(v.h, opts.maxHeight ?? Infinity) };
  const payload = opts.payload ?? v.payload;

  // Locked boxes are already in; packing starts from the corners around them.
  const placed: Placed[] = [];
  let points: Point[] = [{ x: 0, y: 0, z: 0 }];
  for (const b of locked) {
    placed.push(b);
    points = freeCorners([...points, ...corners(b, placed)], placed, { ...space, l: v.l, h: v.h });
  }
  const missing = new Map<string, { count: number; reason: "space" | "payload" }>();
  let weight = locked.reduce((sum, b) => sum + b.kg, 0);
  const rank =
    s.fill === "wall"
      ? (a: Point, b: Point) => a.x - b.x || a.y - b.y || a.z - b.z
      : (a: Point, b: Point) => a.y - b.y || a.x - b.x || a.z - b.z;

  for (const { item, unit } of units) {
    let best: Box | null = null;
    const overweight = weight + item.kg > payload;

    if (!overweight) {
      const turns = orientations(item, s.turn);
      points.sort(rank);
      search: for (const p of points) {
        for (const [l, w, h] of turns) {
          if (p.x + l > space.l + EPS || p.y + h > space.h + EPS || p.z + w > space.w + EPS) continue;
          const box = { ...p, l, w, h };
          if (placed.some((q) => intersects(box, q))) continue;
          if (!supported(box, item.kg, placed) || blocked(box, item.stop, placed)) continue;
          best = box;
          break search;
        }
      }
    }

    if (!best) {
      const m = missing.get(item.sku);
      missing.set(item.sku, { count: (m?.count ?? 0) + 1, reason: overweight ? "payload" : (m?.reason ?? "space") });
      continue;
    }

    const box: Placed = {
      ...best,
      id: `${item.sku}-${unit}`,
      sku: item.sku,
      unit,
      kg: item.kg,
      stop: item.stop,
      noStack: !!item.fragile || !!item.noStack,
    };
    placed.push(box);
    weight += item.kg;
    points = freeCorners([...points, ...corners(box, placed)], placed, space);
  }

  return { placed, missing, lockedIds };
}

function centreOfGravity(placed: Placed[]) {
  const weight = placed.reduce((s, b) => s + b.kg, 0);
  const cog = { x: 0, y: 0, z: 0 };
  for (const b of placed) {
    cog.x += (b.x + b.l / 2) * b.kg;
    cog.y += (b.y + b.h / 2) * b.kg;
    cog.z += (b.z + b.w / 2) * b.kg;
  }
  if (weight > 0) {
    cog.x /= weight;
    cog.y /= weight;
    cog.z /= weight;
  }
  return { weight, cog };
}

// Packing fills from the left wall, which leaves the load leaning left. Slide each free-standing stack
// toward the right into whatever gap it has, rightmost stacks first, until the load is centred.
function centreLaterally(placed: Placed[], v: Vehicle, lockedIds: Set<string>) {
  const parent = placed.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  placed.forEach((a, i) =>
    placed.forEach((b, j) => {
      if (i < j && (near(a.y + a.h, b.y) || near(b.y + b.h, a.y)) && footprint(a, b) > EPS) parent[find(i)] = find(j);
    }),
  );
  const stacks = new Map<number, Placed[]>();
  placed.forEach((b, i) => stacks.set(find(i), [...(stacks.get(find(i)) ?? []), b]));

  const { weight } = centreOfGravity(placed);
  if (!weight) return;
  let moment = placed.reduce((s, b) => s + (b.z + b.w / 2 - v.w / 2) * b.kg, 0);
  const groups = [...stacks.values()]
    .filter((group) => !group.some((b) => lockedIds.has(b.id)))
    .sort((a, b) => Math.max(...b.map((q) => q.z + q.w)) - Math.max(...a.map((q) => q.z + q.w)));
  // A person may have locked a box somewhere the rules don't like; balancing must just not make things worse.
  const before = violations(placed, v).length;

  for (const group of groups) {
    if (moment / weight / v.w > -BALANCED_LAT) break;
    const others = placed.filter((q) => !group.includes(q));
    let gap = Infinity;
    for (const b of group) {
      gap = Math.min(gap, v.w - (b.z + b.w));
      for (const q of others) {
        if (q.z >= b.z + b.w - EPS && overlaps(b.x, b.x + b.l, q.x, q.x + q.l) && overlaps(b.y, b.y + b.h, q.y, q.y + q.h)) {
          gap = Math.min(gap, q.z - (b.z + b.w));
        }
      }
    }
    const kg = group.reduce((s, b) => s + b.kg, 0);
    const shift = Math.min(gap, -moment / kg);
    if (shift < 0.01) continue;
    for (const b of group) b.z += shift;
    // Never trade a loading rule for balance.
    if (violations(placed, v).length > before) {
      for (const b of group) b.z -= shift;
      continue;
    }
    moment += shift * kg;
  }
}

export function violations(placed: Placed[], v: Vehicle): string[] {
  const out: string[] = [];
  placed.forEach((b, i) => {
    if (b.x < -EPS || b.y < -EPS || b.z < -EPS || b.x + b.l > v.l + EPS || b.y + b.h > v.h + EPS || b.z + b.w > v.w + EPS) {
      out.push(`${b.id} is outside the vehicle`);
    }
    for (const q of placed.slice(i + 1)) if (intersects(b, q)) out.push(`${b.id} overlaps ${q.id}`);
    const below = placed.filter((q) => q !== b);
    if (!supported(b, b.kg, below)) out.push(`${b.id} is unsupported, or rests on cargo that must not carry it`);
    if (blocked(b, b.stop, below)) out.push(`${b.id} is blocked by cargo for a later stop`);
  });
  const weight = placed.reduce((s, b) => s + b.kg, 0);
  if (weight > v.payload + EPS) out.push(`payload exceeded by ${weight - v.payload} kg`);
  return out;
}

// Space, weight and balance figures for a set of placed boxes.
function measure(placed: Placed[], v: Vehicle) {
  const volume = placed.reduce((s, b) => s + b.l * b.w * b.h, 0);
  const { weight, cog } = centreOfGravity(placed);
  return {
    placed,
    volume,
    utilisation: volume / (v.l * v.w * v.h),
    weight,
    cog,
    cogOffset: {
      long: weight ? (cog.x - v.l / 2) / v.l : 0,
      lat: weight ? (cog.z - v.w / 2) / v.w : 0,
    },
  };
}

// After a box is moved by hand: same plan, fresh figures and loading order.
export const remeasure = (plan: Plan, placed: Placed[], v: Vehicle): Plan => ({ ...plan, ...measure(loadingOrder(placed), v) });

export const emptyPlan = (v: Vehicle): Plan => ({ ...measure([], v), unplaced: [], strategy: "", tried: 0, ms: 0 });

// Why a box can't go at a spot, or null if it can. Used while dragging; unload order is only warned about.
export function blockedBy(box: Placed, others: Placed[], v: Vehicle): string | null {
  if (box.x < -EPS || box.z < -EPS || box.x + box.l > v.l + EPS || box.z + box.w > v.w + EPS) return "Outside the vehicle";
  if (box.y + box.h > v.h + EPS) return "Too tall to fit here";
  if (others.some((q) => intersects(box, q))) return "Collides with another box";
  if (!supported(box, box.kg, others)) return "Not enough support, or the box below must not carry it";
  return null;
}

// The boxes a box sits directly on.
export const restingOn = (b: Placed, placed: Placed[]) => placed.filter((q) => q !== b && near(q.y + q.h, b.y) && footprint(b, q) > EPS);

// Boxes go in last stop first and from the nose toward the doors, but never before whatever holds them up.
export function loadingOrder(placed: Placed[]): Placed[] {
  const key = (a: Placed, b: Placed) => b.stop - a.stop || a.x - b.x || a.y - b.y || a.z - b.z;
  const below = new Map(placed.map((b) => [b, restingOn(b, placed)]));
  const done = new Set<Placed>();
  const order: Placed[] = [];
  let waiting = placed.slice().sort(key);
  while (waiting.length) {
    // An unsupported box (only possible after a manual move) must not stall the sequence.
    const next = waiting.find((b) => below.get(b)!.every((q) => done.has(q))) ?? waiting[0];
    order.push(next);
    done.add(next);
    waiting = waiting.filter((b) => b !== next);
  }
  return order;
}

// Fullest plan wins; among equally full plans the best balanced one does.
const score = (p: Plan) => p.volume * 1000 - Math.abs(p.cogOffset.long) - Math.abs(p.cogOffset.lat);

export function pack(items: Item[], v: Vehicle, opts: PackOptions = {}): Plan {
  const start = performance.now();
  let best: Plan | null = null;
  for (const s of strategies) {
    const { placed, missing, lockedIds } = run(items, v, s, opts);
    centreLaterally(placed, v, lockedIds);
    const plan: Plan = {
      ...measure(placed, v),
      unplaced: [...missing].map(([sku, m]) => ({ sku, ...m })),
      strategy: s.name,
      tried: strategies.length,
      ms: 0,
    };
    if (!best || score(plan) > score(best) + EPS) best = plan;
  }
  return { ...best!, placed: loadingOrder(best!.placed), ms: Math.round(performance.now() - start) };
}
