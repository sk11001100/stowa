import { describe, expect, it } from "vitest";
import { demoShipment } from "../data";
import { answerToRule } from "./command";

// The model's answer is only a kind, a name and a number; resolving them is plain code.
describe("turning the AI's answer into a rule", () => {
  const read = (kind: string, target = "", number = 0, unit = "") =>
    answerToRule({ kind, target, number, unit } as Parameters<typeof answerToRule>[0], demoShipment);

  it("resolves names against the manifest and converts units", () => {
    expect(read("unloadFirst", "berlin")).toEqual({ rule: { kind: "unloadFirst", city: "Berlin" } });
    expect(read("noStack", "the washing machines")).toEqual({ rule: { kind: "noStack", sku: "WMC-0865" } });
    expect(read("maxHeight", "", 180, "cm")).toEqual({ rule: { kind: "maxHeight", m: 1.8 } });
    expect(read("payload", "", 9, "t")).toEqual({ rule: { kind: "payload", kg: 9000 } });
  });

  it("refuses targets that aren't in the shipment and answers it can't use", () => {
    expect(read("unloadFirst", "Madrid")).toEqual({ error: "No drop matches “Madrid”." });
    expect(read("maxHeight", "", 0, "m")).toBeNull();
    expect(read("none")).toBeNull();
  });
});
