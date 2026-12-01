import { demoShipment, stopColors, vehicles, type Shipment, type VehicleId } from "./data";
import { packAsync } from "./pack-client";
import { applyRules, type Rule } from "./rules";
import type { SavedPlan, UsageEvent } from "./workspace";

// The shipments and activity a new demo workspace starts with. All of it is sample data and is marked as such.

const gdansk: Shipment = {
  ref: "GD-3318",
  origin: "Gdańsk",
  source: "booking_GD-3318.csv",
  format: "csv",
  readMs: 9,
  stops: [
    { id: 1, city: "Berlin", code: "DEBER", color: stopColors[0], eta: "Fri 14:00" },
    { id: 2, city: "Leipzig", code: "DELEJ", color: stopColors[1], eta: "Sat 08:30" },
  ],
  items: [
    { sku: "TIL-1208", name: "Floor tiles, pallet", qty: 6, l: 1.2, w: 0.8, h: 0.95, kg: 640, stop: 1, upright: true },
    { sku: "DSK-1608", name: "Office desk, boxed", qty: 15, l: 1.6, w: 0.8, h: 0.12, kg: 38, stop: 1 },
    { sku: "CAB-0945", name: "Glass display cabinet", qty: 4, l: 0.9, w: 0.45, h: 1.9, kg: 70, stop: 2, fragile: true, upright: true },
    { sku: "PAP-4030", name: "Printer paper carton", qty: 30, l: 0.4, w: 0.3, h: 0.25, kg: 12, stop: 2 },
  ],
  skipped: [],
};

const milan: Shipment = {
  ref: "MX-5120",
  origin: "Milan",
  source: "MX-5120_manifest.xlsx",
  format: "excel",
  readMs: 64,
  stops: [
    { id: 1, city: "Lyon", code: "FRLYS", color: stopColors[3], eta: "Mon 07:00" },
    { id: 2, city: "Paris", code: "FRPAR", color: stopColors[4], eta: "Mon 18:30" },
  ],
  items: [
    { sku: "MRB-2013", name: "Marble slab crate", qty: 3, l: 2.0, w: 0.4, h: 1.3, kg: 900, stop: 1, fragile: true, upright: true },
    { sku: "BIK-1425", name: "Bicycle box", qty: 30, l: 1.4, w: 0.25, h: 0.8, kg: 18, stop: 1 },
    { sku: "WIN-1208", name: "Wine, Euro pallet", qty: 10, l: 1.2, w: 0.8, h: 1.1, kg: 720, stop: 2, upright: true },
    {
      sku: "ESP-0655",
      name: "Espresso machine",
      qty: 24,
      l: 0.6,
      w: 0.5,
      h: 0.55,
      kg: 28,
      stop: 2,
      fragile: true,
      reviews: [{ field: "qty", confidence: 0.82, note: "Quantity reads “2 x 12”" }],
    },
  ],
  skipped: ["Pallet wrap, 4 rolls"],
};

const earlier: Shipment = {
  ...demoShipment,
  ref: "SH-2038",
  source: "packing_list_RTM-2038.pdf",
  stops: demoShipment.stops.map((s, i) => ({ ...s, eta: ["Thu 08:00", "Thu 15:30", "Fri 10:00"][i] })),
  items: demoShipment.items.map((item) => ({ ...item, reviews: undefined })),
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const entries: { shipment: Shipment; vehicle: VehicleId; rules: Rule[]; age: number }[] = [
  { shipment: demoShipment, vehicle: "40hc", rules: [], age: 2 * HOUR },
  { shipment: milan, vehicle: "trailer", rules: [], age: 26 * HOUR },
  { shipment: gdansk, vehicle: "20ft", rules: [], age: 3 * DAY + 5 * HOUR },
  {
    shipment: earlier,
    vehicle: "40ft",
    rules: [
      { kind: "unloadFirst", city: "Berlin" },
      { kind: "doorGap", m: 0.5 },
    ],
    age: 6 * DAY + 3 * HOUR,
  },
];

// Small seeded generator, so every new workspace gets the same history.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleUsage(now: number, days = 27): UsageEvent[] {
  const rnd = random(2041);
  const out: UsageEvent[] = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  for (let d = days; d >= 1; d--) {
    const day = new Date(today);
    day.setDate(day.getDate() - d);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const packs = weekend ? Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 9);
    for (let i = 0; i < packs; i++) {
      const at = day.getTime() + (8 + rnd() * 10) * HOUR;
      out.push({ kind: "pack", at, sample: true });
      if (rnd() < 0.3) out.push({ kind: "import", at: at - 5 * 60_000, sample: true });
      if (rnd() < 0.08) out.push({ kind: "ai", at: at - 4 * 60_000, sample: true });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export async function sampleWorkspace(now: number): Promise<{ plans: SavedPlan[]; usage: UsageEvent[] }> {
  const plans = await Promise.all(
    entries.map(async ({ shipment, vehicle, rules, age }, i): Promise<SavedPlan> => {
      const v = vehicles.find((x) => x.id === vehicle)!;
      const { shipment: packed, limits } = applyRules(shipment, rules);
      const plan = await packAsync(packed.items, v, limits);
      const at = now - age;
      return { id: `sample-${i + 1}`, base: shipment, rules, vehicleId: vehicle, plan, locked: [], createdAt: at - 40 * 60_000, updatedAt: at, sample: true };
    }),
  );
  return { plans, usage: sampleUsage(now) };
}
