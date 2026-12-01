import { vehicles, type Shipment, type VehicleId } from "./data";
import { emptyPlan, remeasure, type Placed, type Plan } from "./packer";
import type { Rule } from "./rules";
import type { Snapshot } from "./store";

// A shared plan travels inside the link's #fragment, which browsers never send to a server:
// sharing needs no backend, and the link is a snapshot of the plan at the moment it was made.

export type Shared = Snapshot & { plan: Plan; from?: { name: string; workspace: string }; at: number };

// Positions and sizes go over the wire in tenths of a millimetre.
const UNIT = 1e4;
const VERSION = 1;

type Wire = {
  v: number;
  b: Shipment;
  r: Rule[];
  h: VehicleId;
  // One row per box: item index, unit, x, y, z, l, w, h, stop, kg, no-stack.
  p: number[][];
  u: Plan["unplaced"];
  s: string;
  t: number;
  m: number;
  k: string[];
  f?: { name: string; workspace: string };
  a: number;
};

const toBase64Url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromBase64Url = (text: string) => {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function encodeShare(shared: Shared): Promise<string> {
  const { base, rules, vehicle, plan, locked, from, at } = shared;
  const index = new Map(base.items.map((item, i) => [item.sku, i]));
  const q = (m: number) => Math.round(m * UNIT);
  const wire: Wire = {
    v: VERSION,
    b: base,
    r: rules,
    h: vehicle.id,
    p: plan.placed
      .filter((b) => index.has(b.sku))
      .map((b) => [index.get(b.sku)!, b.unit, q(b.x), q(b.y), q(b.z), q(b.l), q(b.w), q(b.h), b.stop, b.kg, b.noStack ? 1 : 0]),
    u: plan.unplaced,
    s: plan.strategy,
    t: plan.tried,
    m: plan.ms,
    k: locked,
    ...(from && { f: from }),
    a: at,
  };
  return toBase64Url(await through(new TextEncoder().encode(JSON.stringify(wire)), new CompressionStream("deflate-raw")));
}

// Null for a link that was cut short, edited by hand or made by a newer version.
export async function decodeShare(text: string): Promise<Shared | null> {
  try {
    const wire = JSON.parse(new TextDecoder().decode(await through(fromBase64Url(text), new DecompressionStream("deflate-raw")))) as Wire;
    const vehicle = vehicles.find((v) => v.id === wire.h);
    if (wire.v !== VERSION || !vehicle || !Array.isArray(wire.b?.items) || !Array.isArray(wire.p)) return null;
    const placed: Placed[] = wire.p.map(([i, unit, x, y, z, l, w, h, stop, kg, noStack]) => {
      const sku = wire.b.items[i].sku;
      return { id: `${sku}-${unit}`, sku, unit, x: x / UNIT, y: y / UNIT, z: z / UNIT, l: l / UNIT, w: w / UNIT, h: h / UNIT, stop, kg, noStack: noStack === 1 };
    });
    // Figures are measured afresh; the loading order stays the sender's, which rounding could otherwise reshuffle.
    const plan = { ...remeasure({ ...emptyPlan(vehicle), unplaced: wire.u, strategy: wire.s, tried: wire.t, ms: wire.m }, placed, vehicle), placed };
    return { base: wire.b, rules: wire.r, vehicle, plan, locked: wire.k, from: wire.f, at: wire.a };
  } catch {
    return null;
  }
}

export const shareUrl = (origin: string, code: string) => `${origin}/share#${code}`;

// A link opened by someone without a workspace is held while they sign in, then saved for them.
const HELD = "stowa-held-share";

export function holdShare(code: string) {
  try {
    sessionStorage.setItem(HELD, code);
  } catch {}
}

export async function takeHeldShare(): Promise<Shared | null> {
  try {
    const code = sessionStorage.getItem(HELD);
    sessionStorage.removeItem(HELD);
    return code ? await decodeShare(code) : null;
  } catch {
    return null;
  }
}
