import { describe, expect, it } from "vitest";
import { demoShipment } from "./data";
import { addRule, applyRules, readRule, type Rule } from "./rules";

const read = (text: string) => readRule(text, demoShipment);

describe("reading typed rules", () => {
  it.each<[string, Rule]>([
    ["Keep Berlin cargo near the doors", { kind: "unloadFirst", city: "Berlin" }],
    ["unload poznan first", { kind: "unloadFirst", city: "Poznań" }],
    ["Stop 3 goes first", { kind: "unloadFirst", city: "Poznań" }],
    ["Don't stack anything on the sofas", { kind: "noStack", sku: "SOF-3S22" }],
    ["nothing on top of the washers", { kind: "noStack", sku: "WMC-0865" }],
    ["Tables can't be stacked on", { kind: "noStack", sku: "TBL-1910" }],
    ["keep the chairs upright", { kind: "upright", sku: "CHR-0707" }],
    ["Mattresses are fragile", { kind: "fragile", sku: "MAT-1600" }],
    ["Max stack height 1.8 m", { kind: "maxHeight", m: 1.8 }],
    ["don't stack higher than 200cm", { kind: "maxHeight", m: 2 }],
    ["Leave 50 cm free at the doors", { kind: "doorGap", m: 0.5 }],
    ["max payload 8 t", { kind: "payload", kg: 8000 }],
    ["weight limit 7,500 kg", { kind: "payload", kg: 7500 }],
  ])("%s", (text, rule) => expect(read(text)).toEqual({ rule }));

  it("explains what it can't do instead of guessing", () => {
    expect(read("Keep the glass near the doors")).toEqual({ error: "Only whole drops can move toward the doors. Try “Unload Hamburg first”." });
    expect(read("Don't stack on the pianos")).toEqual({ error: "No item in the manifest matches “the pianos”." });
    expect(read("make it look nice")).toBeNull();
  });
});

describe("applying rules", () => {
  it("moves a drop to the front of the unload order and keeps its colour", () => {
    const { shipment } = applyRules(demoShipment, [{ kind: "unloadFirst", city: "Berlin" }]);
    expect(shipment.stops.map((s) => [s.id, s.city, s.color])).toEqual([
      [1, "Berlin", demoShipment.stops[1].color],
      [2, "Hamburg", demoShipment.stops[0].color],
      [3, "Poznań", demoShipment.stops[2].color],
    ]);
    expect(shipment.items.find((i) => i.sku === "TIL-6040")?.stop).toBe(1);
    expect(shipment.items.find((i) => i.sku === "GLS-1814")?.stop).toBe(2);
  });

  it("sets item flags and pack limits, and a newer rule replaces an older one", () => {
    let rules: Rule[] = [];
    rules = addRule(rules, { kind: "maxHeight", m: 2 });
    rules = addRule(rules, { kind: "maxHeight", m: 1.8 });
    rules = addRule(rules, { kind: "noStack", sku: "SOF-3S22" });
    const { shipment, limits } = applyRules(demoShipment, rules);
    expect(rules).toHaveLength(2);
    expect(limits).toEqual({ maxHeight: 1.8 });
    expect(shipment.items.find((i) => i.sku === "SOF-3S22")?.noStack).toBe(true);
  });
});
