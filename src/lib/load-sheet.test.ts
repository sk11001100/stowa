import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { demoShipment, vehicles } from "./data";
import { loadSheet, sheetName, type Fonts } from "./load-sheet";
import { pack } from "./packer";
import { applyRules, type Rule } from "./rules";

const font = (name: string) => readFileSync(`node_modules/pdfjs-dist/standard_fonts/${name}`).buffer as ArrayBuffer;
const fonts: Fonts = { regular: font("LiberationSans-Regular.ttf"), bold: font("LiberationSans-Bold.ttf") };

const sheet = async (rules: Rule[], vehicleId: (typeof vehicles)[number]["id"]) => {
  const vehicle = vehicles.find((v) => v.id === vehicleId)!;
  const { shipment, limits } = applyRules(demoShipment, rules);
  const plan = pack(shipment.items, vehicle, limits);
  return { plan, bytes: await loadSheet({ shipment, rules, vehicle, plan, locked: [plan.placed[0].id], by: "Northwind Freight", at: Date.UTC(2026, 10, 14, 9) }, fonts) };
};

// Packing and embedding fonts can take a few seconds on a cold, busy test run.
describe("load sheet", { timeout: 30_000 }, () => {
  it("is a PDF with a summary, plan views and the full sequence", async () => {
    const { bytes, plan } = await sheet([{ kind: "unloadFirst", city: "Berlin" }], "40hc");
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(bytes);
    // Summary, plan views, then about fifty sequence rows a page.
    expect(doc.getPageCount()).toBe(2 + Math.ceil(plan.placed.length / 50));
    expect(doc.getTitle()).toBe("Load sheet SH-2041");
    // The text in the PDF is embedded in a subset of the font, so it stays small.
    expect(bytes.length).toBeLessThan(400_000);
    if (process.env.SHEET_OUT) writeFileSync(process.env.SHEET_OUT, bytes);
  });

  it("lists what doesn't fit", async () => {
    const { bytes, plan } = await sheet([], "20ft");
    expect(plan.unplaced.length).toBeGreaterThan(0);
    expect(bytes.length).toBeGreaterThan(10_000);
    if (process.env.SHEET_OUT) writeFileSync(process.env.SHEET_OUT.replace(".pdf", "-20ft.pdf"), bytes);
  });

  it("names the file after the shipment", () => {
    expect(sheetName("SH-2041 copy 2")).toBe("load-sheet-SH-2041-copy-2.pdf");
  });
});
