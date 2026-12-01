// Builds the three sample packing lists in public/samples: a PDF export, an Excel order and a photographed delivery note.
// They are committed; rerun with `node scripts/make-samples.mjs` after changing them. Needs Microsoft Edge or Chrome installed.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import * as XLSX from "xlsx";

const out = "public/samples";
mkdirSync(out, { recursive: true });

// 1. PDF exported from a freight forwarder's system. Must stay in step with demoShipment in src/lib/data.ts.
const pdfRows = [
  ["SOF-3S22", "Sofa crate, 3-seat", 6, 2200, 950, 900, "95", "3 Poznań", ""],
  ["WMC-0865", "Washing machine", 16, 650, 650, 900, "72", "3 Poznań", "Keep upright"],
  ["MAT-1600", "Mattress roll", 12, 1000, 450, 450, "approx. 30–35", "3 Poznań", ""],
  ["TIL-6040", "Ceramic tiles, pallet", 8, 1200, 800, 1000, "680", "2 Berlin", ""],
  ["CHR-0707", "Office chair", 20, 700, 700, 750, "18", "2 Berlin", ""],
  ["GLS-1814", "Glass panel crate", 4, 1800, 300, 1400, "140", "1 Hamburg", "Fragile · this side up"],
  ["TBL-1910", "Oak table, flat-pack", 10, 1900, 1000, 250, "60", "1 Hamburg", ""],
  ["CTN-0604", "Decor carton", 40, 60, 40, 40, "14", "1 Hamburg", ""],
];

const pdfHtml = `<!doctype html><meta charset="utf-8"><style>
  @page { size: A4 landscape; margin: 16mm 14mm; }
  body { font: 10pt/1.35 Arial, sans-serif; color: #111; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 8px; }
  h1 { font-size: 20pt; margin: 0 0 4px; letter-spacing: .04em; }
  .co { color: #555; font-size: 9pt; }
  .meta { text-align: right; font-size: 9.5pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 14px; white-space: nowrap; }
  th { text-align: left; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .03em; background: #eef1f4; padding: 6px 8px; }
  td { padding: 6px 8px; border-bottom: 1px solid #dde1e6; }
  .n { text-align: right; }
  tfoot td { font-weight: bold; border-top: 2px solid #111; border-bottom: none; }
  .foot { margin-top: 22px; color: #555; font-size: 8.5pt; }
</style>
<div class="top">
  <div><h1>PACKING LIST</h1><div class="co">Nordline Freight B.V. · Europaweg 875 · Maasvlakte Rotterdam</div></div>
  <div class="meta">Shipment ref: SH-2041<br>Origin: Rotterdam (NLRTM)<br>Issued: 12 Nov 2026</div>
</div>
<table>
  <thead><tr><th>SKU</th><th>Description</th><th class="n">Qty</th><th class="n">L (mm)</th><th class="n">W (mm)</th><th class="n">H (mm)</th><th class="n">Weight / unit (kg)</th><th>Drop</th><th>Remarks</th></tr></thead>
  <tbody>${pdfRows
    .map((r) => `<tr>${r.map((v, i) => `<td class="${i >= 2 && i <= 6 ? "n" : ""}">${v}</td>`).join("")}</tr>`)
    .join("")}</tbody>
  <tfoot><tr><td>Total</td><td></td><td class="n">116</td><td></td><td></td><td></td><td class="n">≈ 9,630</td><td></td><td></td></tr></tfoot>
</table>
<p class="foot">Goods to be loaded in reverse drop order. Weights are gross. Prepared by J. de Vries, Nordline Freight.</p>`;

// 2. Excel order from a retailer: centimetres, pounds, weight per line, and one row nobody filled in properly.
const sheet = XLSX.utils.aoa_to_sheet([
  ["PURCHASE ORDER · PACKING DETAILS"],
  ["Order no: PO-7719"],
  ["Ship from: Hamburg"],
  [],
  ["Item no.", "Description", "Pcs", "Dimensions L×W×H (cm)", "Total G.W. (lbs)", "Deliver to", "Remarks"],
  ["ELC-4410", '55" LED TV, boxed', 24, "135 × 22 × 85", 1270, "Lyon", "FRAGILE"],
  ["FRG-1860", "Fridge-freezer", 10, "70 × 70 × 190", 1984, "Lyon", ""],
  ["BKE-2000", "E-bike, boxed", 12, "150 × 30 × 80", 688, "Lyon", "This side up"],
  ["MWV-0230", "Microwave oven", 30, "55 × 45 × 35", 1058, "Paris", ""],
  ["SPK-0912", "Speaker set", 40, "50 × 40 × 40", 1058, "Paris", ""],
  ["CBL-0101", "Cable reel", 8, "60 × 60 × 60", "~400", "Paris", "Heavy"],
  ["PAL-0007", "Mixed pallet", 2, "see attached", 1100, "Paris", ""],
]);
sheet["!cols"] = [10, 22, 6, 22, 16, 12, 14].map((wch) => ({ wch }));
for (const cell of Object.values(sheet)) if (typeof cell === "object" && cell?.t === "n" && cell.v > 999) cell.z = "#,##0";
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, sheet, "Packing");
writeFileSync(`${out}/order_PO-7719.xlsx`, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));

// 3. Photo of a printed delivery note: slightly rotated paper, read by OCR.
const scanRows = [
  [10, "Steel shelving kit", "200 x 50 x 15", 38],
  [6, "Garden bench", "150 x 60 x 45", 22],
  [14, "Paint buckets, pallet", "120 x 80 x 110", 540],
  [20, "Lawn mower", "85 x 55 x 50", 31],
  [8, "Framed mirror", "120 x 10 x 90", 15],
  [30, "Tool box", "60 x 30 x 30", 9],
];
const scanHtml = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; background: #6f675d; display: grid; place-items: center; height: 100vh; }
  .paper { width: 760px; padding: 44px 48px; background: linear-gradient(170deg, #fbf8f1, #efe9dc); box-shadow: 0 18px 40px rgba(0,0,0,.45);
    transform: rotate(-0.5deg); font: 17px/1.45 "Courier New", monospace; color: #1d1b18; }
  h1 { font: bold 17px "Courier New", monospace; letter-spacing: .2em; margin: 0 0 6px; }
  .meta { display: flex; justify-content: space-between; margin-bottom: 22px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font: bold 15px Arial, sans-serif; padding: 6px 4px 10px; }
  /* No rule lines between rows: on a tilted photo they run through the digits and wreck OCR. */
  td { padding: 9px 4px 10px; }
  .sig { margin-top: 30px; }
</style>
<div class="paper">
  <h1>DELIVERY NOTE</h1>
  <div>Delivery note no: DN-58213</div>
  <div class="meta"><span>From: Antwerp</span><span>Deliver to: Warsaw</span></div>
  <table>
    <tr><th>Qty</th><th>Description</th><th>Dimensions (cm)</th><th>Weight each (kg)</th></tr>
    ${scanRows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}
    <tr><td><b>Total</b></td><td>88 pcs</td><td></td><td></td></tr>
  </table>
  <div class="sig">Received by: ______________________</div>
</div>`;

const browser = await chromium.launch({ channel: process.env.BROWSER ?? "msedge" });
const page = await browser.newPage();
await page.setContent(pdfHtml);
await page.pdf({ path: `${out}/packing_list_RTM-2041.pdf`, format: "A4", landscape: true, printBackground: true });

const photo = await browser.newPage({ viewport: { width: 900, height: 780 }, deviceScaleFactor: 1.1 });
await photo.setContent(scanHtml);
await photo.screenshot({ path: `${out}/delivery_note_DN-58213.jpg`, type: "jpeg", quality: 82 });
await browser.close();

console.log(`wrote 3 samples to ${out}`);
