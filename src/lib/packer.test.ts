import { describe, expect, it } from "vitest";
import { demoShipment, vehicles, type Item, type Vehicle } from "./data";
import { pack, violations, type Placed } from "./packer";

const manifest = demoShipment.items;
const vehicle = (id: Vehicle["id"]) => vehicles.find((v) => v.id === id)!;
const units = manifest.reduce((s, i) => s + i.qty, 0);
const plans = vehicles.map((v) => ({ v, plan: pack(manifest, v) }));

const box = (id: string, x: number, y: number, z: number, extra: Partial<Placed> = {}): Placed => ({
  id, sku: id, unit: 0, x, y, z, l: 1, w: 1, h: 1, kg: 10, stop: 1, noStack: false, ...extra,
});

describe("rule checker", () => {
  const v = vehicle("20ft");

  it("accepts a valid stack", () => {
    expect(violations([box("a", 0, 0, 0), box("b", 0, 1, 0)], v)).toEqual([]);
  });

  it("catches every kind of broken rule", () => {
    expect(violations([box("a", 0, 0, 0), box("b", 0.5, 0, 0)], v)).toContain("a overlaps b");
    expect(violations([box("a", 5.5, 0, 0)], v)).toContain("a is outside the vehicle");
    expect(violations([box("a", 0, 0.5, 0)], v)[0]).toMatch(/unsupported/);
    expect(violations([box("a", 0, 0, 0, { noStack: true }), box("b", 0, 1, 0)], v)[0]).toMatch(/must not carry/);
    expect(violations([box("a", 0, 0, 0), box("b", 0, 1, 0, { kg: 100 })], v)[0]).toMatch(/must not carry/);
    expect(violations([box("a", 0, 0, 0), box("b", 1, 0, 0, { stop: 2 })], v)).toContain("a is blocked by cargo for a later stop");
    expect(violations([box("a", 0, 0, 0, { kg: 30000 })], v)[0]).toMatch(/payload/);
  });
});

describe.each(plans)("packing into $v.name", ({ v, plan }) => {
  it("breaks no loading rule", () => {
    expect(violations(plan.placed, v)).toEqual([]);
  });

  it("accounts for every unit", () => {
    expect(plan.placed.length + plan.unplaced.reduce((s, u) => s + u.count, 0)).toBe(units);
  });

  it("keeps this-side-up items upright", () => {
    for (const b of plan.placed) {
      const item = manifest.find((i) => i.sku === b.sku)!;
      if (item.upright) expect(b.h).toBe(item.h);
    }
  });

  it("gives a loading sequence where every box goes in after what holds it up", () => {
    plan.placed.forEach((b, i) => {
      expect(violations(plan.placed.slice(0, i + 1), v).filter((m) => m.startsWith(b.id))).toEqual([]);
    });
  });
});

describe("plan quality", () => {
  it("fits the whole shipment in a 40ft dry and a high cube", () => {
    expect(pack(manifest, vehicle("40ft")).unplaced).toEqual([]);
    expect(pack(manifest, vehicle("40hc")).unplaced).toEqual([]);
  });

  it("balances the default high cube load", () => {
    const { cogOffset } = pack(manifest, vehicle("40hc"));
    expect(Math.abs(cogOffset.long)).toBeLessThan(0.1);
    expect(Math.abs(cogOffset.lat)).toBeLessThan(0.05);
  });

  it("fills most of a 20ft when the shipment is too big for it", () => {
    const plan = pack(manifest, vehicle("20ft"));
    expect(plan.unplaced.length).toBeGreaterThan(0);
    expect(plan.utilisation).toBeGreaterThan(0.7);
  });

  it("is deterministic", () => {
    expect(pack(manifest, vehicle("40hc")).placed).toEqual(pack(manifest, vehicle("40hc")).placed);
  });

  it("stops at the payload limit and says why", () => {
    const light = { ...vehicle("40hc"), payload: 2000 };
    const plan = pack(manifest, light);
    expect(plan.weight).toBeLessThanOrEqual(2000);
    expect(plan.unplaced.some((u) => u.reason === "payload")).toBe(true);
  });

  it("leaves locked boxes exactly where they are and packs the rest around them", () => {
    const v = vehicle("40hc");
    const first = pack(manifest, v);
    // Lock two Hamburg boxes moved to the middle of the floor, as if dragged there.
    const locked = first.placed
      .filter((b) => b.sku === "TBL-1910")
      .slice(0, 2)
      .map((b, i) => ({ ...b, x: 6, y: i * b.h, z: 0.2 }));
    const plan = pack(manifest, v, { locked });

    for (const b of locked) expect(plan.placed.find((p) => p.id === b.id)).toEqual(b);
    expect(plan.placed.filter((p) => p.sku === "TBL-1910")).toHaveLength(10);
    // Only the rules the locked boxes themselves break may appear.
    expect(violations(plan.placed, v).every((m) => locked.some((b) => m.startsWith(b.id)))).toBe(true);
  });

  it("keeps under a height limit, clear of a door gap and within a lower payload", () => {
    const v = vehicle("40hc");
    const plan = pack(manifest, v, { maxHeight: 1.8, doorGap: 1, payload: 8000 });
    expect(Math.max(...plan.placed.map((b) => b.y + b.h))).toBeLessThanOrEqual(1.8 + 1e-9);
    expect(Math.max(...plan.placed.map((b) => b.x + b.l))).toBeLessThanOrEqual(v.l - 1 + 1e-9);
    expect(plan.weight).toBeLessThanOrEqual(8000);
    expect(plan.utilisation).toBeLessThan(pack(manifest, v).utilisation);
  });

  it("puts nothing on an item marked do not stack", () => {
    const items = manifest.map((i) => (i.sku === "SOF-3S22" ? { ...i, noStack: true } : i));
    const plan = pack(items, vehicle("40hc"));
    const sofas = plan.placed.filter((b) => b.sku === "SOF-3S22");
    expect(sofas.every((s) => s.noStack)).toBe(true);
    expect(violations(plan.placed, vehicle("40hc"))).toEqual([]);
  });

  it("lays loose items on any face when that is what fits", () => {
    const plank: Item = { sku: "PLK", name: "Plank", qty: 1, l: 3, w: 0.3, h: 0.3, kg: 20, stop: 1 };
    const narrow = { ...vehicle("20ft"), l: 1, w: 1, h: 3.2 };
    expect(pack([plank], narrow).placed[0]).toMatchObject({ h: 3 });
    expect(pack([{ ...plank, upright: true }], narrow).placed).toEqual([]);
  });
});
