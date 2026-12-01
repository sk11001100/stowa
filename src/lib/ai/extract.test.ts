import { describe, expect, it } from "vitest";
import { shipmentFromRows, type AiRow } from "./extract";

// The model itself runs only in a browser with WebGPU; these tests cover what happens to its answer.

const email = `Hi team,
please book the following for Friday pickup.
Order ref: GD-3318, origin: Gdansk
- 6 pallets of floor tiles, 120x80x95 cm, about 640 kg each, deliver to Berlin
- 4 glass display cabinets, 90x45x190 cm, 70 kg each. Fragile, keep upright! These go to Leipzig
- 30 cartons of printer paper, 40x30x25 cm, 360 kg in total, Leipzig
- some spare parts, size to follow`;

// What the model is asked to produce: phrases copied as written.
const rows: AiRow[] = [
  { description: "pallets of floor tiles", quantity: "6", size: "120x80x95 cm", weight: "about 640 kg each", destination: "Berlin", handling: "" },
  { description: "glass display cabinets", quantity: "4", size: "90x45x190 cm", weight: "70 kg each", destination: "Leipzig", handling: "Fragile, keep upright" },
  { description: "cartons of printer paper", quantity: "30", size: "40x30x25 cm", weight: "360 kg in total", destination: "Leipzig", handling: "" },
  { description: "spare parts", quantity: "", size: "", weight: "", destination: "", handling: "" },
];

describe("reading the AI's rows", () => {
  const shipment = shipmentFromRows(email, rows, "Pasted text");

  it("converts units and totals itself instead of trusting the model's arithmetic", () => {
    expect(shipment.items.map((i) => [i.name, i.qty, i.l, i.w, i.h, i.kg, i.stop])).toEqual([
      ["pallets of floor tiles", 6, 1.2, 0.8, 0.95, 640, 1],
      ["glass display cabinets", 4, 0.9, 0.45, 1.9, 70, 2],
      ["cartons of printer paper", 30, 0.4, 0.3, 0.25, 12, 2],
    ]);
  });

  it("keeps handling notes, doubts and the meta from the original text", () => {
    expect(shipment).toMatchObject({ ref: "GD-3318", origin: "Gdansk", format: "text" });
    expect(shipment.stops.map((s) => s.city)).toEqual(["Berlin", "Leipzig"]);
    expect(shipment.items[0]).toMatchObject({ upright: true, reviews: [{ field: "kg", confidence: 0.95 }] });
    expect(shipment.items[1]).toMatchObject({ fragile: true, upright: true });
  });

  it("leaves out a line without a size instead of guessing one", () => {
    expect(shipment.skipped).toEqual(["spare parts: no size given"]);
  });
});
