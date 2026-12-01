import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { demoShipment, type Stop } from "../data";
import { linesFromRows, linesFromText } from "./lines";
import { parseNumber, parseSheet } from "./parse";
import { ocrLines, pdfLines, spreadsheetLines } from "./read";

const sheet = (rows: unknown[][]) => parseSheet({ lines: linesFromRows(rows), format: "excel", source: "test.xlsx" });
const header = ["Description", "Qty", "Dimensions (cm)", "Weight each (kg)"];

describe("numbers", () => {
  it.each([
    ["1,270", 1270],
    ["1.234,5", 1234.5],
    ["1,234.5", 1234.5],
    ["0,65", 0.65],
    ["12 kg", 12],
    ["n/a", null],
  ])("reads %s", (text, value) => expect(parseNumber(text)).toBe(value));
});

describe("parser", () => {
  it("finds the header below title rows and stops at the total", () => {
    const { items } = sheet([["Packing list"], [], header, ["Chair", 4, "50 x 50 x 90", 9], ["Total", 4]]);
    expect(items).toEqual([{ sku: "CHA-001", name: "Chair", qty: 4, l: 0.5, w: 0.5, h: 0.9, kg: 9, stop: 1 }]);
  });

  it("converts pounds and splits a line total into units", () => {
    const { items } = sheet([["Item", "Pcs", "L×W×H (in)", "Total weight (lbs)"], ["Desk", 2, "40 x 20 x 30", 100]]);
    expect(items[0]).toMatchObject({ l: 1.016, w: 0.508, h: 0.762, kg: 22.7 });
  });

  it("flags doubtful values instead of silently guessing", () => {
    const { items } = sheet([
      ["Description", "Qty", "Dimensions", "Weight each (kg)"],
      ["Lamp", 3, "40 x 40 x 60", "approx. 4-6"],
    ]);
    expect(items[0].kg).toBe(5);
    expect(items[0].reviews).toEqual([
      { field: "dims", confidence: 0.8, note: "No unit given, read as cm" },
      { field: "kg", confidence: 0.71, note: "Source says “approx. 4-6 kg”" },
    ]);
  });

  it("guesses whether an unlabelled weight is per unit or per line, and says so", () => {
    const { items } = sheet([
      ["Description", "Qty", "Dimensions (cm)", "Weight (kg)"],
      ["Carton", 100, "40 x 30 x 30", 800],
    ]);
    expect(items[0].kg).toBe(8);
    expect(items[0].reviews?.[0].note).toBe("Read as the weight of the whole line");
  });

  it("estimates a missing weight with low confidence", () => {
    const { items } = sheet([["Description", "Qty", "Dimensions (cm)", "Remarks"], ["Box", 1, "100 x 100 x 100", ""]]);
    expect(items[0]).toMatchObject({ kg: 200, reviews: [{ field: "kg", confidence: 0.4 }] });
  });

  it("infers handling from words in the description and remarks", () => {
    const { items } = sheet([
      [...header, "Remarks"],
      ["Mirror", 1, "100 x 5 x 80", 12, ""],
      ["Crate", 1, "100 x 50 x 80", 40, "This side up"],
      ["Dishwasher", 1, "60 x 60 x 85", 45, ""],
    ]);
    expect(items.map((i) => [i.fragile ?? false, i.upright ?? false])).toEqual([[true, false], [false, true], [false, true]]);
  });

  it("orders stops by the number written in the file, else by first mention", () => {
    const numbered = sheet([[...header, "Drop"], ["A", 1, "50x50x50", 5, "2 Lyon"], ["B", 1, "50x50x50", 5, "1 Paris"]]);
    expect(numbered.stops.map((s) => [s.id, s.city, s.code])).toEqual([[1, "Paris", "FRPAR"], [2, "Lyon", "FRLYS"]]);
    expect(numbered.items.map((i) => i.stop)).toEqual([2, 1]);

    const plain = sheet([[...header, "Destination"], ["A", 1, "50x50x50", 5, "Lyon"], ["B", 1, "50x50x50", 5, "Paris"]]);
    expect(plain.stops.map((s) => s.city)).toEqual(["Lyon", "Paris"]);
  });

  it("lets a weight cell that says each or total override the header", () => {
    const { items } = sheet([
      ["Description", "Qty", "Dimensions (cm)", "Weight"],
      ["Tiles", 6, "120x80x95", "about 640 kg each"],
      ["Paper", 10, "40x30x25", "1,100 lbs total"],
    ]);
    expect(items.map((i) => i.kg)).toEqual([640, 49.9]);
    expect(items[0].reviews).toEqual([{ field: "kg", confidence: 0.95, note: "Source says “about 640 kg each”" }]);
    expect(items[1].reviews).toBeUndefined();
  });

  it("reads rows pasted from a spreadsheet without AI", () => {
    const shipment = parseSheet({
      lines: linesFromText("Description\tQty\tL×W×H (cm)\tKg each\nChair\t4\t50 x 50 x 90\t9\n"),
      format: "text",
      source: "Pasted text",
    });
    expect(shipment.items).toEqual([{ sku: "CHA-001", name: "Chair", qty: 4, l: 0.5, w: 0.5, h: 0.9, kg: 9, stop: 1 }]);
  });

  it("matches headers a scan misread by one letter", () => {
    const { items } = sheet([["aty", "Descriptlon", "Dimensions (cm)", "Weighteach (kg)"], [3, "Chair", "50 x 50 x 90", 9]]);
    expect(items[0]).toMatchObject({ name: "Chair", qty: 3, kg: 9 });
  });

  it("lists rows it could not read instead of dropping them", () => {
    const { items, skipped } = sheet([header, ["Pallet", 2, "see attached", 400], ["Chair", 4, "50 x 50 x 90", 9]]);
    expect(items).toHaveLength(1);
    expect(skipped).toEqual(["Pallet  2  see attached  400"]);
  });

  it("finds nothing in a file without a cargo table", () => {
    expect(sheet([["Dear customer,"], ["thank you for your order 12345."]]).items).toEqual([]);
  });
});

describe("sample files", () => {
  const file = (name: string) => readFileSync(`public/samples/${name}`);

  it("reads the PDF packing list into exactly the demo shipment", async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL("node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs").href;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(file("packing_list_RTM-2041.pdf")) }).promise;
    const shipment = parseSheet({ lines: await pdfLines(doc), format: "pdf", source: "packing_list_RTM-2041.pdf" });

    expect(shipment).toMatchObject({ ref: demoShipment.ref, origin: demoShipment.origin, skipped: [] });
    // ETAs come from the booking, not the packing list.
    const stop = ({ id, city, code, color }: Stop) => ({ id, city, code, color });
    expect(shipment.stops.map(stop)).toEqual(demoShipment.stops.map(stop));
    expect(shipment.items).toEqual(demoShipment.items);
  });

  it("reads the Excel order: centimetres, pounds per line, two drops, one unreadable row", () => {
    const data = file("order_PO-7719.xlsx");
    const lines = spreadsheetLines(XLSX, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    const shipment = parseSheet({ lines, format: "excel", source: "order_PO-7719.xlsx" });

    expect(shipment).toMatchObject({ ref: "PO-7719", origin: "Hamburg" });
    expect(shipment.stops.map((s) => s.city)).toEqual(["Lyon", "Paris"]);
    expect(shipment.skipped).toHaveLength(1);
    expect(shipment.items.map((i) => [i.sku, i.qty, i.l, i.w, i.h, i.kg, i.stop])).toEqual([
      ["ELC-4410", 24, 1.35, 0.22, 0.85, 24, 1],
      ["FRG-1860", 10, 0.7, 0.7, 1.9, 90, 1],
      ["BKE-2000", 12, 1.5, 0.3, 0.8, 26, 1],
      ["MWV-0230", 30, 0.55, 0.45, 0.35, 16, 2],
      ["SPK-0912", 40, 0.5, 0.4, 0.4, 12, 2],
      ["CBL-0101", 8, 0.6, 0.6, 0.6, 22.7, 2],
    ]);
    expect(shipment.items.find((i) => i.sku === "ELC-4410")).toMatchObject({ fragile: true });
    expect(shipment.items.find((i) => i.sku === "FRG-1860")).toMatchObject({ upright: true });
    expect(shipment.items.find((i) => i.sku === "CBL-0101")?.reviews?.[0].note).toBe("Source says “~400 lb”");
  });

  it("reads the photographed delivery note with OCR", { timeout: 60_000 }, async () => {
    const { createWorker, PSM } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, { langPath: "node_modules/@tesseract.js-data/eng/4.0.0_best_int", cacheMethod: "none" });
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const { data } = await worker.recognize(file("delivery_note_DN-58213.jpg"), {}, { blocks: true });
    await worker.terminate();
    const shipment = parseSheet({ lines: ocrLines(data), format: "scan", source: "delivery_note_DN-58213.jpg" });

    expect(shipment).toMatchObject({ ref: "DN-58213", origin: "Antwerp" });
    expect(shipment.stops.map((s) => s.city)).toEqual(["Warsaw"]);
    expect(shipment.items.map((i) => [i.name, i.qty, i.l, i.w, i.h, i.kg])).toEqual([
      ["Steel shelving kit", 10, 2, 0.5, 0.15, 38],
      ["Garden bench", 6, 1.5, 0.6, 0.45, 22],
      ["Paint buckets, pallet", 14, 1.2, 0.8, 1.1, 540],
      ["Lawn mower", 20, 0.85, 0.55, 0.5, 31],
      ["Framed mirror", 8, 1.2, 0.1, 0.9, 15],
      ["Tool box", 30, 0.6, 0.3, 0.3, 9],
    ]);
  });
});
