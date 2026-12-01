// A fixed oblique view for flat previews of a load: the length runs right and slightly down, the width
// runs left and down, height runs up. The viewer looks from the doors, the near side and above.

const rad = (deg: number) => (deg * Math.PI) / 180;
const LEN = { x: Math.cos(rad(16)), y: Math.sin(rad(16)) };
const WID = { x: -Math.cos(rad(38)), y: Math.sin(rad(38)) };
const EPS = 1e-6;

export type Cuboid = { x: number; y: number; z: number; l: number; w: number; h: number };
export type Point = [number, number];

export const project = (x: number, y: number, z: number): Point => [x * LEN.x + z * WID.x, x * LEN.y + z * WID.y - y];

// The three faces the viewer sees, as screen polygons.
export function faces({ x, y, z, l, w, h }: Cuboid) {
  const p = project;
  return {
    top: [p(x, y + h, z), p(x + l, y + h, z), p(x + l, y + h, z + w), p(x, y + h, z + w)],
    side: [p(x, y, z + w), p(x + l, y, z + w), p(x + l, y + h, z + w), p(x, y + h, z + w)],
    end: [p(x + l, y, z), p(x + l, y, z + w), p(x + l, y + h, z + w), p(x + l, y + h, z)],
  };
}

function screenBounds({ x, y, z, l, w, h }: Cuboid) {
  return {
    left: x * LEN.x + (z + w) * WID.x,
    right: (x + l) * LEN.x + z * WID.x,
    top: x * LEN.y + z * WID.y - (y + h),
    bottom: (x + l) * LEN.y + (z + w) * WID.y - y,
  };
}

// True if `a` lies wholly on the far side of a plane from `b`, false if `b` does, null if they overlap.
function behind(a: Cuboid, b: Cuboid): boolean | null {
  if (a.x + a.l <= b.x + EPS) return true;
  if (b.x + b.l <= a.x + EPS) return false;
  if (a.y + a.h <= b.y + EPS) return true;
  if (b.y + b.h <= a.y + EPS) return false;
  if (a.z + a.w <= b.z + EPS) return true;
  if (b.z + b.w <= a.z + EPS) return false;
  return null;
}

// Painter's order: each box comes after every box it may cover on screen.
export function drawOrder<T extends Cuboid>(boxes: T[]): T[] {
  const bounds = boxes.map(screenBounds);
  const after = boxes.map(() => [] as number[]);
  const waitingFor = boxes.map(() => 0);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = bounds[i];
      const b = bounds[j];
      if (a.right <= b.left + EPS || b.right <= a.left + EPS || a.bottom <= b.top + EPS || b.bottom <= a.top + EPS) continue;
      const order = behind(boxes[i], boxes[j]);
      if (order === null) continue;
      const [first, second] = order ? [i, j] : [j, i];
      after[first].push(second);
      waitingFor[second]++;
    }
  }

  const depth = (b: Cuboid) => b.x + b.y + b.z;
  const ready = boxes.map((_, i) => i).filter((i) => waitingFor[i] === 0);
  const out: T[] = [];
  const done = new Set<number>();
  while (out.length < boxes.length) {
    // A cycle can only come from boxes that touch on screen without overlapping; break it by depth.
    if (!ready.length) ready.push(boxes.map((_, i) => i).filter((i) => !done.has(i)).sort((a, b) => depth(boxes[a]) - depth(boxes[b]))[0]);
    ready.sort((a, b) => depth(boxes[a]) - depth(boxes[b]));
    const i = ready.shift()!;
    if (done.has(i)) continue;
    done.add(i);
    out.push(boxes[i]);
    for (const k of after[i]) if (--waitingFor[k] === 0 && !done.has(k)) ready.push(k);
  }
  return out;
}

// The smallest rectangle around the vehicle's outline, with a margin, as an SVG viewBox.
export function viewBox(l: number, w: number, h: number, margin = 0.3) {
  const corners = [0, l].flatMap((x) => [0, h].flatMap((y) => [0, w].map((z) => project(x, y, z))));
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const minX = Math.min(...xs) - margin;
  const minY = Math.min(...ys) - margin;
  return `${minX.toFixed(3)} ${minY.toFixed(3)} ${(Math.max(...xs) + margin - minX).toFixed(3)} ${(Math.max(...ys) + margin - minY).toFixed(3)}`;
}

export const polygon = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" ");

// Darken (f < 1) or lighten (f > 1) a #rrggbb colour.
export function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => Math.round(f <= 1 ? c * f : c + (255 - c) * (f - 1));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(channel);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
