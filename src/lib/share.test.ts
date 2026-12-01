import { describe, expect, it } from "vitest";
import { demoShipment, vehicles } from "./data";
import { pack, violations } from "./packer";
import { applyRules, type Rule } from "./rules";
import { decodeShare, encodeShare, type Shared } from "./share";

const vehicle = vehicles.find((v) => v.id === "40hc")!;
const rules: Rule[] = [{ kind: "unloadFirst", city: "Berlin" }, { kind: "doorGap", m: 0.5 }];
const { shipment, limits } = applyRules(demoShipment, rules);
const plan = pack(shipment.items, vehicle, limits);
const shared: Shared = {
  base: demoShipment,
  rules,
  vehicle,
  plan,
  locked: [plan.placed[3].id],
  from: { name: "Dana Mercer", workspace: "Northwind Freight" },
  at: Date.UTC(2026, 10, 14),
};

describe("share links", () => {
  it("carry the plan exactly", async () => {
    const back = (await decodeShare(await encodeShare(shared)))!;
    expect(back.base).toEqual(demoShipment);
    expect(back.rules).toEqual(rules);
    expect(back.vehicle).toBe(vehicle);
    expect(back.locked).toEqual(shared.locked);
    expect(back.from).toEqual(shared.from);
    expect(back.at).toBe(shared.at);
    expect(back.plan.placed.map((b) => b.id)).toEqual(plan.placed.map((b) => b.id));
    back.plan.placed.forEach((b, i) => {
      const a = plan.placed[i];
      for (const k of ["x", "y", "z", "l", "w", "h"] as const) expect(b[k]).toBeCloseTo(a[k], 4);
      expect([b.stop, b.kg, b.noStack]).toEqual([a.stop, a.kg, a.noStack]);
    });
    expect(back.plan.utilisation).toBeCloseTo(plan.utilisation, 6);
    expect(back.plan.weight).toBeCloseTo(plan.weight, 6);
    expect(back.plan.strategy).toBe(plan.strategy);
    expect(violations(back.plan.placed, vehicle)).toEqual([]);
  });

  it("stay short enough to paste", async () => {
    expect((await encodeShare(shared)).length).toBeLessThan(6000);
  });

  it("reject damaged links", async () => {
    const code = await encodeShare(shared);
    expect(await decodeShare(code.slice(0, code.length / 2))).toBeNull();
    expect(await decodeShare("not-a-plan")).toBeNull();
    expect(await decodeShare("")).toBeNull();
  });
});
