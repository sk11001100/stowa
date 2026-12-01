import { stopColors, type Item, type Review, type Shipment, type Stop } from "../data";

// Turns the text of a packing list into a shipment. Every reader (Excel, PDF, OCR) produces lines of
// positioned cells; this finds the header row, maps columns by position, reads values in any common unit
// and scores how sure it is about each one, so people only check what is doubtful.

export type Cell = { text: string; x0: number; x1: number; confidence?: number };
export type Line = { cells: Cell[] };
export type Sheet = { lines: Line[]; format: Shipment["format"]; source: string };

type Field = "sku" | "name" | "qty" | "dims" | "l" | "w" | "h" | "kg" | "stop" | "notes";

const SYNONYMS: Record<Field, string[]> = {
  sku: ["sku", "item no", "item number", "item code", "art no", "article no", "part no", "product code", "code", "ref", "item #"],
  name: ["description", "desc", "goods", "product", "commodity", "contents", "name", "article", "item"],
  qty: ["qty", "quantity", "pcs", "pieces", "units", "pkgs", "packages", "ctns", "cartons", "count", "no of pkgs"],
  dims: ["dimensions", "dims", "size", "measurements", "l x w x h", "lxwxh", "l w h"],
  l: ["length", "len", "l"],
  w: ["width", "wid", "w", "breadth"],
  h: ["height", "hgt", "h"],
  kg: ["gross weight", "weight", "gross wt", "wt", "g w", "gw", "kg", "lbs", "lb", "net weight", "n w"],
  stop: ["destination", "deliver to", "drop", "stop", "consignee", "ship to", "unload", "delivery"],
  notes: ["remarks", "notes", "handling", "comments", "instructions", "marks"],
};

type Unit = "mm" | "cm" | "m" | "in";
const TO_METRES: Record<Unit, number> = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254 };
const LB = 0.45359237;

const CITY_CODES: Record<string, string> = {
  hamburg: "DEHAM", berlin: "DEBER", munich: "DEMUC", "poznań": "PLPOZ", poznan: "PLPOZ", warsaw: "PLWAW", gdansk: "PLGDN",
  rotterdam: "NLRTM", amsterdam: "NLAMS", antwerp: "BEANR", brussels: "BEBRU", lyon: "FRLYS", paris: "FRPAR",
  prague: "CZPRG", vienna: "ATVIE", milan: "ITMIL", madrid: "ESMAD", london: "GBLON",
};

const FRAGILE = /fragile|glass|mirror|porcelain|crystal|handle with care|\btv\b|television|monitor/i;
const UPRIGHT = /this side up|keep upright|upright|do not tilt|\btsu\b|washing machine|washer|dryer|fridge|refrigerator|freezer|dishwasher|pallet/i;

// How sure the reader is in each kind of guess.
const CONF = {
  range: 0.75,
  approx: 0.95,
  unitGuessed: 0.8,
  unitSwapped: 0.78,
  weightPerUnitGuessed: 0.8,
  weightMissing: 0.4,
  qtyMissing: 0.6,
  ocrDoubt: 0.8,
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/[^a-z0-9#×ąćęłńóśźż]+/g, " ")
    .trim();

// True when a and b differ by at most one inserted, deleted or changed letter.
function oneEditApart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
}

function headerField(text: string): Field | null {
  const t = norm(text);
  if (!t) return null;
  const tokens = t.split(" ");
  let best: { field: Field; score: number } | null = null;
  for (const [field, words] of Object.entries(SYNONYMS) as [Field, string[]][]) {
    for (const word of words) {
      const base =
        t === word ? 3
        : t.startsWith(word + " ") || t.endsWith(" " + word) ? 2
        : word.length > 3 && t.includes(word) ? 1
        // Scans misread letters ("Qty" as "aty"), so a single-word header may be one letter off.
        : word.length >= 3 && !word.includes(" ") && tokens.some((tok) => oneEditApart(tok, word)) ? 0.5
        : 0;
      // On a tie the longer synonym wins, so "G.W." is weight rather than width.
      const score = base && base + word.length / 100;
      if (score && (!best || score > best.score)) best = { field, score };
    }
  }
  // "L×W×H" style headers name the combined size column.
  if (/\bl\s*[x×*]\s*w\s*[x×*]\s*h\b/i.test(text)) return "dims";
  return best?.field ?? null;
}

function unitIn(text: string): Unit | null {
  const t = text.toLowerCase();
  if (/\bmm\b/.test(t)) return "mm";
  if (/\bcm\b/.test(t)) return "cm";
  if (/\binch(es)?\b|\bin\b|"/.test(t)) return "in";
  if (/\bm\b|\bmetres?\b|\bmeters?\b/.test(t)) return "m";
  return null;
}

const weightUnitIn = (text: string): "kg" | "lb" | null =>
  /\blbs?\b|pounds/i.test(text) ? "lb" : /\bkgs?\b|kilo/i.test(text) ? "kg" : null;

// Weight columns say whether they hold the weight of one unit or of the whole line.
const weightBasis = (text: string): "unit" | "total" | null =>
  /total|ttl|line/i.test(text) ? "total" : /per|each|unit|\/\s*(pc|pcs|ctn|pkg|unit)/i.test(text) ? "unit" : null;

export function parseNumber(raw: string): number | null {
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return null;
  if (s.includes(".") && s.includes(",")) {
    // The last separator is the decimal one: 1,234.5 or 1.234,5
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

type Reading = { value: number; confidence: number; doubt?: string };

// Reads "35", "approx. 30–35", "~400", "1,270 lbs"; ranges become their midpoint.
function readValue(text: string): Reading | null {
  const range = text.match(/(\d[\d.,]*)\s*(?:-|–|—|to)\s*(\d[\d.,]*)/);
  const approx = /approx|ca\.|circa|~|≈|about|est/i.test(text);
  if (range) {
    const a = parseNumber(range[1]);
    const b = parseNumber(range[2]);
    if (a !== null && b !== null) {
      return { value: (a + b) / 2, confidence: CONF.range * (approx ? CONF.approx : 1), doubt: "range" };
    }
  }
  const value = parseNumber(text.match(/\d[\d.,]*/)?.[0] ?? "");
  if (value === null) return null;
  return approx ? { value, confidence: CONF.approx, doubt: "approx" } : { value, confidence: 1 };
}

const readDims = (text: string) =>
  text
    .split(/\s*[x×*]\s*|\s{2,}|\s*\/\s*/i)
    .map((part) => parseNumber(part))
    .filter((n): n is number => n !== null && n > 0);

const round = (n: number, digits = 3) => Math.round(n * 10 ** digits) / 10 ** digits;

type Column = { field: Field; from: number; to: number; text: string };

function findHeader(lines: Line[]) {
  let best: { index: number; columns: Column[]; score: number } | null = null;
  lines.slice(0, 40).forEach((line, index) => {
    const cells = [...line.cells].sort((a, b) => a.x0 - b.x0);
    const fields = cells.map((c) => headerField(c.text));
    const found = new Set(fields.filter(Boolean));
    const score = found.size + (found.has("qty") ? 1 : 0) + (found.has("dims") || found.has("l") ? 1 : 0);
    if (found.size < 3 || (best && score <= best.score)) return;

    // A column runs from halfway after the previous header to halfway before the next one.
    const columns: Column[] = [];
    cells.forEach((c, i) => {
      const field = fields[i];
      if (!field || columns.some((col) => col.field === field)) return;
      const prev = cells[i - 1];
      const next = cells[i + 1];
      columns.push({
        field,
        from: prev ? (prev.x1 + c.x0) / 2 : -Infinity,
        to: next ? (c.x1 + next.x0) / 2 : Infinity,
        text: c.text,
      });
    });
    best = { index, columns, score };
  });
  return best as { index: number; columns: Column[]; score: number } | null;
}

function cellsByField(line: Line, columns: Column[]) {
  const out = new Map<Field, { text: string; confidence: number }>();
  for (const cell of line.cells) {
    const mid = (cell.x0 + cell.x1) / 2;
    const col = columns.find((c) => mid >= c.from && mid < c.to);
    if (!col) continue;
    const prev = out.get(col.field);
    out.set(col.field, {
      text: prev ? `${prev.text} ${cell.text}` : cell.text,
      confidence: Math.min(prev?.confidence ?? 1, cell.confidence ?? 1),
    });
  }
  return out;
}

function cityCode(city: string) {
  return CITY_CODES[city.toLowerCase()] ?? city.normalize("NFD").replace(/[^a-zA-Z]/g, "").slice(0, 5).toUpperCase();
}

// "3 Poznań", "Stop 2 – Berlin" or just "Berlin".
function readStop(text: string): { order: number | null; city: string } {
  const m = text.trim().match(/^(?:stop|drop)?\s*#?(\d+)\s*[-–·.:)]*\s*(.*)$/i);
  if (m && m[2]) return { order: Number(m[1]), city: m[2].trim() };
  return { order: null, city: text.trim() };
}

const meta = (text: string, pattern: RegExp) => text.match(pattern)?.[1]?.replace(/\(.*?\)/g, "").trim();

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function parseSheet(sheet: Sheet): Omit<Shipment, "readMs"> {
  const allText = sheet.lines.map((l) => l.cells.map((c) => c.text).join("  ")).join("\n");
  const header = findHeader(sheet.lines);
  const ref =
    meta(allText, /(?:shipment|order|invoice|delivery note|packing list|reference|ref)\s*(?:no\.?|number|#)?\s*[:#]?\s*([A-Z]{1,4}-?\d{3,}[A-Z0-9-]*)/i) ??
    `IMP-${String(hash(sheet.source) % 10000).padStart(4, "0")}`;
  const origin = meta(allText, /(?:origin|ship(?:ped)? from|port of loading|from)\s*:\s*([^\n,]+?)(?:\s{2,}|\n|$)/i) ?? "Origin";
  const shipTo = meta(allText, /(?:deliver(?:y)? to|ship to|destination|consignee)\s*:\s*([^\n,]+?)(?:\s{2,}|\n|$)/i);

  const items: Item[] = [];
  const skipped: string[] = [];
  const stopNames: { order: number | null; city: string }[] = [];
  if (!header) return { ref, origin, source: sheet.source, format: sheet.format, stops: [], items, skipped };

  const { columns } = header;
  const col = (f: Field) => columns.find((c) => c.field === f);
  const dimsUnit = unitIn(col("dims")?.text ?? col("l")?.text ?? "") ?? unitIn(allText.match(/dimensions?[^\n]*/i)?.[0] ?? "");
  const kgColumn = col("kg")?.text ?? "";
  const kgUnit = weightUnitIn(kgColumn) ?? "kg";
  const kgBasis = weightBasis(kgColumn);

  for (const line of sheet.lines.slice(header.index + 1)) {
    const text = line.cells.map((c) => c.text).join("  ").trim();
    if (!text) continue;
    if (/^(grand\s+)?total|^sum\b|^subtotal/i.test(text)) break;
    const cells = cellsByField(line, columns);
    if (!/\d/.test(text)) continue;

    const reviews: Review[] = [];
    const doubt = (field: Review["field"], confidence: number, note: string) => reviews.push({ field, confidence: round(confidence, 2), note });

    const name = cells.get("name")?.text.trim() || cells.get("sku")?.text.trim();
    let dims = cells.get("dims") ? readDims(cells.get("dims")!.text) : [];
    if (!dims.length && cells.get("l") && cells.get("w") && cells.get("h")) {
      dims = [cells.get("l")!, cells.get("w")!, cells.get("h")!].map((c) => parseNumber(c.text) ?? NaN);
    }
    if (!name || dims.length !== 3 || dims.some((n) => !Number.isFinite(n) || n <= 0)) {
      skipped.push(text.replace(/\s{2,}/g, "  "));
      continue;
    }

    // Dimensions: trust the stated unit unless the numbers clearly belong to another one.
    const dimsText = cells.get("dims")?.text ?? "";
    const stated = unitIn(dimsText) ?? dimsUnit;
    const max = Math.max(...dims);
    let unit: Unit = stated ?? (max > 300 ? "mm" : max > 3 ? "cm" : "m");
    if (!stated) {
      doubt("dims", CONF.unitGuessed, `No unit given, read as ${unit}`);
    } else if (stated === "mm" && max < 100) {
      unit = "cm";
      doubt("dims", CONF.unitSwapped, "Size reads as cm in a mm column");
    } else if (stated === "cm" && max > 400) {
      unit = "mm";
      doubt("dims", CONF.unitSwapped, "Size reads as mm in a cm column");
    } else if (stated === "m" && max > 20) {
      unit = "cm";
      doubt("dims", CONF.unitSwapped, "Size reads as cm in a metre column");
    }
    const [l, w, h] = dims.map((n) => round(n * TO_METRES[unit]));
    const dimsConf = Math.min(cells.get("dims")?.confidence ?? 1, cells.get("l")?.confidence ?? 1, cells.get("h")?.confidence ?? 1);
    if (dimsConf < CONF.ocrDoubt) doubt("dims", dimsConf, "Hard to read in the scan");

    // Quantity.
    const qtyCell = cells.get("qty");
    const qtyRead = qtyCell ? readValue(qtyCell.text) : null;
    const qty = qtyRead ? Math.max(1, Math.round(qtyRead.value)) : 1;
    if (!qtyRead) doubt("qty", CONF.qtyMissing, "No quantity given, assumed 1");
    else if (qtyCell!.confidence < CONF.ocrDoubt) doubt("qty", qtyCell!.confidence, "Hard to read in the scan");

    // Weight, per unit, in kilograms.
    const kgCell = cells.get("kg");
    const kgRead = kgCell ? readValue(kgCell.text) : null;
    const volume = l * w * h;
    let kg: number;
    if (!kgRead) {
      kg = Math.max(1, Math.round(volume * 200));
      doubt("kg", CONF.weightMissing, "No weight given, estimated from size");
    } else {
      const cellUnit = weightUnitIn(kgCell!.text) ?? kgUnit;
      let value = kgRead.value * (cellUnit === "lb" ? LB : 1);
      // "640 kg each" or "1,100 lbs total" in the cell beats whatever the header says.
      let basis = weightBasis(kgCell!.text) ?? kgBasis;
      if (!basis && qty > 1) {
        // Undeclared basis: pick the reading that gives a believable density for one unit.
        const plausible = (k: number) => Math.abs(Math.log(k / volume / 300));
        basis = plausible(value / qty) < plausible(value) ? "total" : "unit";
        doubt("kg", CONF.weightPerUnitGuessed, basis === "total" ? "Read as the weight of the whole line" : "Read as the weight of one unit");
      }
      if (basis === "total") value /= qty;
      kg = round(value, 1);
      if (kgRead.doubt) doubt("kg", kgRead.confidence, `Source says “${kgCell!.text.trim()}${weightUnitIn(kgCell!.text) ? "" : ` ${cellUnit}`}”`);
      if (kgCell!.confidence < CONF.ocrDoubt) doubt("kg", kgCell!.confidence, "Hard to read in the scan");
    }

    // Delivery stop.
    const stopText = cells.get("stop")?.text ?? shipTo ?? "Destination";
    const stop = readStop(stopText);
    let index = stopNames.findIndex((s) => s.city.toLowerCase() === stop.city.toLowerCase());
    if (index < 0) index = stopNames.push(stop) - 1;

    const flagsText = `${name} ${cells.get("notes")?.text ?? ""}`;
    const sku = cells.get("sku")?.text.trim().replace(/\s+/g, "") || `${name.replace(/[^a-zA-Z]/g, "").slice(0, 3).toUpperCase()}-${String(items.length + 1).padStart(3, "0")}`;

    items.push({
      sku: items.some((i) => i.sku === sku) ? `${sku}-${items.length + 1}` : sku,
      name: name.replace(/\s+/g, " "),
      qty,
      l,
      w,
      h,
      kg,
      stop: index,
      ...(FRAGILE.test(flagsText) && { fragile: true }),
      ...(UPRIGHT.test(flagsText) && { upright: true }),
      ...(reviews.length && { reviews }),
    });
  }

  // Stops are numbered in unload order: as written in the file, otherwise in order of first mention.
  const ordered = stopNames
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => (a.order ?? 99 + a.i) - (b.order ?? 99 + b.i))
    .slice(0, stopColors.length);
  const stops: Stop[] = ordered.map((s, n) => ({ id: n + 1, city: s.city, code: cityCode(s.city), color: stopColors[n] }));
  const last = stops.length;
  for (const item of items) {
    const n = ordered.findIndex((s) => s.i === item.stop);
    item.stop = n >= 0 ? n + 1 : last;
  }

  return { ref, origin, source: sheet.source, format: sheet.format, stops, items, skipped };
}
