import type { Shipment } from "../data";
import { linesFromGlyphs, linesFromRows, linesFromText, type Glyphs } from "./lines";
import { parseSheet, type Line } from "./parse";

// Reads a packing list in the browser. Nothing is uploaded: Excel, PDF and OCR all run on this device,
// with the engines served from this app (see scripts/copy-assets.mjs).

export type Progress = { stage: "open" | "read" | "parse"; ratio?: number };

const FORMATS: [RegExp, Shipment["format"]][] = [
  [/\.(xlsx|xlsm|xls|ods)$/i, "excel"],
  [/\.(csv|tsv|txt)$/i, "csv"],
  [/\.pdf$/i, "pdf"],
  [/\.(png|jpe?g|webp|bmp|gif)$/i, "scan"],
];

export const formatOf = (file: File): Shipment["format"] | null =>
  FORMATS.find(([pattern]) => pattern.test(file.name))?.[1] ??
  (file.type.startsWith("image/") ? "scan" : file.type === "application/pdf" ? "pdf" : null);

type XLSXModule = typeof import("xlsx");
type PdfDocument = import("pdfjs-dist").PDFDocumentProxy;
type OcrPage = import("tesseract.js").Page;

// The three steps below take already-loaded libraries, so tests can run them in Node.

export function spreadsheetLines(XLSX: XLSXModule, data: ArrayBuffer): Line[] {
  const book = XLSX.read(data);
  // Packing lists usually sit on the biggest sheet.
  const rows = book.SheetNames.map((name) =>
    XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], { header: 1, raw: false, defval: "" }),
  ).sort((a, b) => b.length - a.length)[0];
  return linesFromRows(rows ?? []);
}

export async function pdfLines(doc: PdfDocument, onPage: (ratio: number) => void = () => {}): Promise<Line[]> {
  const glyphs: Glyphs[] = [];
  let top = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { height } = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    for (const item of items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const [, , c, d, x, y] = item.transform as number[];
      // PDF y runs upward; pages are stacked top to bottom.
      glyphs.push({ text: item.str, x0: x, x1: x + item.width, y: top + height - y, size: Math.hypot(c, d) || item.height });
    }
    top += height + 100;
    onPage(n / doc.numPages);
  }
  return linesFromGlyphs(glyphs);
}

export function ocrLines(page: OcrPage): Line[] {
  const glyphs: Glyphs[] = [];
  for (const block of page.blocks ?? []) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        // Words take their line's centre and height, so a slightly tilted row stays one line.
        const size = line.bbox.y1 - line.bbox.y0;
        const y = (line.bbox.y0 + line.bbox.y1) / 2;
        for (const word of line.words) {
          glyphs.push({ text: word.text, x0: word.bbox.x0, x1: word.bbox.x1, y, size, confidence: word.confidence / 100 });
        }
      }
    }
  }
  return linesFromGlyphs(glyphs);
}

async function readPdf(file: File, onProgress: (p: Progress) => void) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    return await pdfLines(await task.promise, (ratio) => onProgress({ stage: "read", ratio }));
  } finally {
    await task.destroy();
  }
}

// Tesseract reads best when text lines are about 20 px tall; much larger text makes it misread digits.
const OCR_WIDTH = 1000;
const OCR_LINE_PX = 20;

function scaled(image: ImageBitmap, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function medianLineHeight(page: OcrPage) {
  const heights = (page.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .filter((l) => l.confidence > 60)
    .map((l) => l.bbox.y1 - l.bbox.y0)
    .sort((a, b) => a - b);
  return heights[Math.floor(heights.length / 2)] ?? 0;
}

async function readScan(file: File, onProgress: (p: Progress) => void) {
  const { createWorker, PSM } = await import("tesseract.js");
  const image = await createImageBitmap(file);
  const worker = await createWorker("eng", 1, {
    workerPath: "/vendor/ocr/worker.min.js",
    corePath: "/vendor/ocr",
    langPath: "/vendor/ocr",
    logger: (m) => m.status === "recognizing text" && onProgress({ stage: "read", ratio: m.progress }),
  });
  try {
    // One block keeps each table row on one line instead of splitting the page into columns.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const fit = Math.min(1, OCR_WIDTH / image.width);
    let { data } = await worker.recognize(scaled(image, fit), {}, { blocks: true });
    // A dense page shrunk to fit can leave the text too small; read it again at a size that suits it.
    const height = medianLineHeight(data);
    if (height && height < OCR_LINE_PX * 0.7 && fit < 1) {
      ({ data } = await worker.recognize(scaled(image, Math.min(1, (fit * OCR_LINE_PX) / height)), {}, { blocks: true }));
    }
    return ocrLines(data);
  } finally {
    image.close();
    await worker.terminate();
  }
}

// Pasted text with a table in it needs no AI; returns null when there is no table to find.
export function readPastedTable(text: string): Shipment | null {
  const start = performance.now();
  const shipment = parseSheet({ lines: linesFromText(text), format: "text", source: "Pasted text" });
  return shipment.items.length ? { ...shipment, readMs: Math.round(performance.now() - start) } : null;
}

export async function readPackingList(file: File, onProgress: (p: Progress) => void = () => {}): Promise<Shipment> {
  const start = performance.now();
  const format = formatOf(file);
  if (!format) throw new Error("This file type isn't supported. Use a PDF, an Excel or CSV file, or a photo.");

  onProgress({ stage: "open" });
  const lines =
    format === "excel" || format === "csv"
      ? spreadsheetLines(await import("xlsx"), await file.arrayBuffer())
      : format === "pdf"
        ? await readPdf(file, onProgress)
        : await readScan(file, onProgress);

  onProgress({ stage: "parse" });
  const shipment = parseSheet({ lines, format, source: file.name });
  if (!shipment.items.length) {
    throw new Error(
      lines.length
        ? "No cargo table found. The list needs a header row with columns like description, quantity, size and weight."
        : "No text found in this file. If it's a scan, try a sharper photo.",
    );
  }
  return { ...shipment, readMs: Math.round(performance.now() - start) };
}
