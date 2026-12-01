import type { Color, PDFDocument, PDFFont, PDFPage } from "pdf-lib";
import { colorOf, countUnits, type Shipment, type Vehicle } from "./data";
import { drawOrder, faces, project, shade, type Point } from "./iso";
import { violations, type Placed, type Plan } from "./packer";
import { ruleLabel, type Rule } from "./rules";
import { fmtInt, fmtKg, fmtM, fmtPct } from "./utils";

// The printable load sheet: a vector A4 PDF made in the browser, so exporting needs no server.
// Page 1 is the summary a dispatcher signs off, page 2 the plan views and manifest,
// then the loading sequence box by box for the people at the dock.

export type SheetInput = {
  // The shipment with typed rules applied, as the plan was packed from it.
  shipment: Shipment;
  rules: Rule[];
  vehicle: Vehicle;
  plan: Plan;
  locked: string[];
  by?: string;
  at: number;
};

export type Fonts = { regular: ArrayBuffer; bold: ArrayBuffer };

const W = 595.28;
const H = 841.89;
const M = 40;
const CW = W - 2 * M;
const BOTTOM = H - 52;

const INK = "#16181d";
const MUTED = "#5d636d";
const FAINT = "#989ea7";
const LINE = "#e1e2e5";
const PANEL = "#f5f5f2";
const ACCENT = "#c4861c";
const BAD = "#c23b3b";
const OK = "#2c8a57";

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const sheetName = (ref: string) => `load-sheet-${ref.replace(/[^\w-]+/g, "-")}.pdf`;

async function fetchFonts(): Promise<Fonts> {
  const get = (name: string) => fetch(`/vendor/fonts/${name}`).then((r) => r.arrayBuffer());
  const [regular, bold] = await Promise.all([get("LiberationSans-Regular.ttf"), get("LiberationSans-Bold.ttf")]);
  return { regular, bold };
}

type TextOptions = { size?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center"; max?: number };
type ShapeOptions = { fill?: string; stroke?: string; width?: number; opacity?: number; dash?: number[] };

// Drawing helpers in page coordinates measured from the top left, like the layout reads.
class Sheet {
  pages: PDFPage[] = [];
  page!: PDFPage;

  constructor(
    private doc: PDFDocument,
    private regular: PDFFont,
    private bold: PDFFont,
    private rgb: (hex: string) => Color,
  ) {}

  add() {
    this.page = this.doc.addPage([W, H]);
    this.pages.push(this.page);
  }

  width(s: string, size = 9, bold = false) {
    return (bold ? this.bold : this.regular).widthOfTextAtSize(s, size);
  }

  fit(s: string, max: number, size: number, bold = false) {
    if (this.width(s, size, bold) <= max) return s;
    let t = s;
    while (t.length > 1 && this.width(`${t}…`, size, bold) > max) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  }

  text(s: string, x: number, y: number, { size = 9, bold = false, color = INK, align = "left", max }: TextOptions = {}) {
    const t = max ? this.fit(s, max, size, bold) : s;
    const w = this.width(t, size, bold);
    const dx = align === "right" ? -w : align === "center" ? -w / 2 : 0;
    this.page.drawText(t, { x: x + dx, y: H - y, size, font: bold ? this.bold : this.regular, color: this.rgb(color) });
    return w;
  }

  // Small spaced capitals for section labels.
  label(s: string, x: number, y: number, color = FAINT, align: "left" | "right" = "left") {
    const size = 6.8;
    const gap = 0.9;
    const chars = s.toUpperCase().split("");
    const total = chars.reduce((sum, c) => sum + this.width(c, size, true) + gap, -gap);
    let cx = align === "right" ? x - total : x;
    for (const c of chars) {
      this.page.drawText(c, { x: cx, y: H - y, size, font: this.bold, color: this.rgb(color) });
      cx += this.width(c, size, true) + gap;
    }
  }

  path(d: string, { fill, stroke, width = 0.6, opacity, dash }: ShapeOptions) {
    this.page.drawSvgPath(d, {
      x: 0,
      y: H,
      ...(fill ? { color: this.rgb(fill), opacity } : {}),
      ...(stroke ? { borderColor: this.rgb(stroke), borderWidth: width, borderOpacity: opacity, borderDashArray: dash } : { borderWidth: 0 }),
    });
  }

  rect(x: number, y: number, w: number, h: number, opts: ShapeOptions, r = 0) {
    const d = r
      ? `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
      : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    this.path(d, opts);
  }

  line(x1: number, y1: number, x2: number, y2: number, color = LINE, width = 0.6, dash?: number[]) {
    this.page.drawLine({ start: { x: x1, y: H - y1 }, end: { x: x2, y: H - y2 }, thickness: width, color: this.rgb(color), dashArray: dash });
  }

  dot(x: number, y: number, r: number, fill: string, stroke?: string) {
    this.page.drawCircle({ x, y: H - y, size: r, color: this.rgb(fill), ...(stroke && { borderColor: this.rgb(stroke), borderWidth: 0.6 }) });
  }

  logo(x: number, y: number, size: number) {
    const s = size / 24;
    const at = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, a, b) => `${x + Number(a) * s} ${y + Number(b) * s}`);
    this.path(at("M12 2.5 L20.5 7.25 L12 12 L3.5 7.25 Z"), { fill: ACCENT });
    this.path(at("M3.5 7.25 L3.5 16.75 L12 21.5 L20.5 16.75 L20.5 7.25 M12 12 L12 21.5"), { stroke: INK, width: 1.6 * s, opacity: 0.55 });
  }
}

const pts = (points: Point[], map: (p: Point) => Point) =>
  points.map((p, i) => {
    const [x, y] = map(p);
    return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join("") + "Z";

function header(sheet: Sheet, input: SheetInput, compact: boolean) {
  const { shipment, at } = input;
  sheet.logo(M, compact ? 30 : 32, compact ? 15 : 19);
  sheet.text("Stowa", M + (compact ? 20 : 25), compact ? 42 : 46, { size: compact ? 10 : 12, bold: true });
  if (compact) {
    sheet.text(shipment.ref, W - M, 42, { size: 10, bold: true, align: "right" });
    sheet.label("Load sheet", W - M - sheet.width(shipment.ref, 10, true) - 10, 41.5, FAINT, "right");
  } else {
    sheet.label("Load sheet", W - M, 40, FAINT, "right");
    sheet.text(`Generated ${date.format(at)}`, W - M, 52, { size: 8, color: MUTED, align: "right" });
  }
  sheet.line(M, compact ? 54 : 64, W - M, compact ? 54 : 64);
}

function route(sheet: Sheet, shipment: Shipment, top: number) {
  const nodes = [{ city: shipment.origin, sub: "Origin", color: null as string | null, n: 0 }, ...shipment.stops.map((s, i) => ({ city: s.city, sub: [s.code, s.eta].filter(Boolean).join(" · "), color: s.color, n: i + 1 }))];
  const span = nodes.length > 1 ? (CW - 100) / (nodes.length - 1) : 0;
  const y = top + 16;
  sheet.label("Route · unload in this order", M, top);
  sheet.line(M + 6, y, M + 6 + span * (nodes.length - 1), y, "#c9cbd0", 0.8);
  nodes.forEach((node, i) => {
    const x = M + 6 + span * i;
    if (node.color) {
      sheet.dot(x, y, 6.5, node.color, shade(node.color, 0.55));
      sheet.text(String(node.n), x, y + 2.5, { size: 7, bold: true, align: "center" });
    } else {
      sheet.dot(x, y, 4, "#ffffff", INK);
    }
    sheet.text(node.city, x - 6, y + 20, { size: 10, bold: true, max: span - 8 || 120 });
    sheet.text(node.sub, x - 6, y + 31, { size: 8, color: MUTED, max: span - 8 || 120 });
  });
}

function figures(sheet: Sheet, { vehicle, plan, shipment }: SheetInput, top: number) {
  const capacity = vehicle.l * vehicle.w * vehicle.h;
  const units = countUnits(shipment.items);
  const over = plan.unplaced.reduce((s, u) => s + u.count, 0);
  const long = plan.cogOffset.long * vehicle.l;
  const lat = plan.cogOffset.lat * vehicle.w;
  const balanced = Math.abs(plan.cogOffset.long) < 0.1 && Math.abs(plan.cogOffset.lat) < 0.05;
  const cells: { label: string; value: string; detail: string; tone?: string }[] = [
    { label: "Space used", value: fmtPct(plan.utilisation), detail: `${plan.volume.toFixed(1)} of ${capacity.toFixed(1)} m³` },
    { label: "Gross weight", value: fmtKg(plan.weight), detail: `${fmtPct(plan.weight / vehicle.payload, 0)} of ${fmtInt(vehicle.payload)} kg payload` },
    { label: "Units loaded", value: `${plan.placed.length} / ${units}`, detail: over ? `${over} don't fit` : "Everything is loaded", tone: over ? BAD : OK },
    {
      label: "Balance",
      value: plan.placed.length ? (balanced ? "Balanced" : long < 0 ? "Nose-heavy" : "Door-heavy") : "—",
      detail: `${fmtM(Math.abs(long))} m to ${long < 0 ? "nose" : "doors"}, ${fmtM(Math.abs(lat))} m ${lat < 0 ? "left" : "right"}`,
      tone: balanced ? OK : ACCENT,
    },
  ];
  const h = 58;
  const cw = CW / cells.length;
  sheet.rect(M, top, CW, h, { stroke: LINE, width: 0.8 }, 6);
  cells.forEach((c, i) => {
    const x = M + cw * i;
    if (i) sheet.line(x, top + 10, x, top + h - 10);
    sheet.label(c.label, x + 12, top + 16);
    sheet.text(c.value, x + 12, top + 36, { size: 15, bold: true, max: cw - 20 });
    sheet.text(c.detail, x + 12, top + 49, { size: 7.5, color: c.tone ?? MUTED, max: cw - 20 });
  });
  return top + h;
}

// The load in the same oblique view as the app's previews, looking in from the doors.
function isoDrawing(sheet: Sheet, { vehicle, plan, shipment }: SheetInput, x: number, top: number, w: number, h: number) {
  const { l, w: vw, h: vh } = vehicle;
  sheet.rect(x, top, w, h, { fill: PANEL }, 8);
  sheet.label("The load, seen from the doors", x + 14, top + 18);
  shipment.stops.forEach((s, i) => {
    const lx = x + 14 + i * 92;
    sheet.rect(lx, top + 27, 7, 7, { fill: s.color, stroke: shade(s.color, 0.55), width: 0.4 }, 1.5);
    sheet.text(`${i + 1}  ${s.city}`, lx + 11, top + 33.5, { size: 8, color: MUTED, max: 78 });
  });

  const corners = [0, l].flatMap((cx) => [0, vh].flatMap((cy) => [0, vw].map((cz) => project(cx, cy, cz))));
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const area = { x: x + 24, y: top + 50, w: w - 48, h: h - 74 };
  const s = Math.min(area.w / (maxX - minX), area.h / (maxY - minY));
  const ox = area.x + (area.w - (maxX - minX) * s) / 2 - minX * s;
  const oy = area.y + (area.h - (maxY - minY) * s) / 2 - minY * s;
  const map = ([px, py]: Point): Point => [ox + px * s, oy + py * s];
  const at = (cx: number, cy: number, cz: number) => project(cx, cy, cz);
  const edge = (a: Point, b: Point, color: string, width: number, opacity = 1) => {
    const [p, q] = [map(a), map(b)];
    sheet.path(`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`, { stroke: color, width, opacity });
  };

  sheet.path(pts([at(0, 0, 0), at(l, 0, 0), at(l, 0, vw), at(0, 0, vw)], map), { fill: "#e6e6e2" });
  sheet.path(pts([at(0, 0, 0), at(l, 0, 0), at(l, vh, 0), at(0, vh, 0)], map), { fill: "#eceef2" });
  sheet.path(pts([at(0, 0, 0), at(0, 0, vw), at(0, vh, vw), at(0, vh, 0)], map), { fill: "#e4e7ed" });
  for (const [a, b] of [[at(0, vh, 0), at(l, vh, 0)], [at(0, vh, 0), at(0, vh, vw)], [at(0, 0, 0), at(0, vh, 0)], [at(0, 0, vw), at(0, vh, vw)]] as [Point, Point][]) {
    edge(a, b, INK, 0.5, 0.25);
  }

  for (const b of drawOrder(plan.placed)) {
    const color = colorOf(shipment.stops, b.stop);
    const f = faces(b);
    const line = { stroke: shade(color, 0.35), width: 0.3 };
    sheet.path(pts(f.side, map), { fill: shade(color, 0.78), ...line });
    sheet.path(pts(f.end, map), { fill: shade(color, 0.62), ...line });
    sheet.path(pts(f.top, map), { fill: shade(color, 1.12), ...line });
  }

  for (const [a, b] of [[at(0, 0, vw), at(l, 0, vw)], [at(0, vh, vw), at(l, vh, vw)], [at(0, vh, vw), at(0, vh, 0)]] as [Point, Point][]) {
    edge(a, b, INK, 0.6, 0.45);
  }
  sheet.path(pts([at(l, 0, 0), at(l, vh, 0), at(l, vh, vw), at(l, 0, vw)], map), { stroke: ACCENT, width: 1.4 });

  const [nx, ny] = map(at(0, 0, vw));
  sheet.text("NOSE", nx - 4, ny + 12, { size: 7, bold: true, color: FAINT, align: "right" });
  const [dx, dy] = map(at(l, 0, vw / 2));
  sheet.text("DOORS", dx + 6, dy + 12, { size: 7, bold: true, color: ACCENT });
}

// A flat view of the load: from above (length by width) or from the side (length by height).
function flatView(sheet: Sheet, { vehicle, plan, shipment }: SheetInput, kind: "top" | "side", x: number, top: number, w: number) {
  const { l } = vehicle;
  const depth = kind === "top" ? vehicle.w : vehicle.h;
  const s = (w - 60) / l;
  const h = depth * s + 52;
  const ox = x + 30;
  const oy = top + 30;
  sheet.rect(x, top, w, h, { fill: PANEL }, 8);
  sheet.label(kind === "top" ? "From above" : "From the near side", x + 14, top + 18);

  const box = (b: Placed) =>
    kind === "top" ? { bx: ox + b.x * s, by: oy + b.z * s, bw: b.l * s, bh: b.w * s } : { bx: ox + b.x * s, by: oy + (depth - b.y - b.h) * s, bw: b.l * s, bh: b.h * s };
  // Above: higher boxes cover lower ones. Side: nearer boxes cover farther ones.
  const order = plan.placed.slice().sort(kind === "top" ? (a, b) => a.y + a.h - (b.y + b.h) : (a, b) => a.z + a.w - (b.z + b.w));

  sheet.rect(ox, oy, l * s, depth * s, { fill: "#ffffff", stroke: "#b9bcc2", width: 0.7 });
  for (const b of order) {
    const { bx, by, bw, bh } = box(b);
    const color = colorOf(shipment.stops, b.stop);
    sheet.rect(bx + 0.25, by + 0.25, bw - 0.5, bh - 0.5, { fill: kind === "top" ? shade(color, 1.05) : shade(color, 0.85), stroke: shade(color, 0.4), width: 0.3 });
  }
  sheet.line(ox + l * s, oy - 3, ox + l * s, oy + depth * s + 3, ACCENT, 2);

  if (kind === "top" && plan.placed.length) {
    const cx = ox + plan.cog.x * s;
    const cy = oy + plan.cog.z * s;
    sheet.line(ox + (l / 2) * s, oy, ox + (l / 2) * s, oy + depth * s, INK, 0.4, [2, 2]);
    sheet.line(ox, oy + (depth / 2) * s, ox + l * s, oy + (depth / 2) * s, INK, 0.4, [2, 2]);
    sheet.dot(cx, cy, 5, ACCENT, "#ffffff");
    sheet.text("CoG", cx + 7, cy - 5, { size: 7, bold: true, color: INK });
  }

  // A metre scale along the bottom edge.
  for (let m = 0; m <= Math.floor(l); m++) {
    const tx = ox + m * s;
    sheet.line(tx, oy + depth * s + 4, tx, oy + depth * s + (m % 5 ? 6 : 8), "#9da2aa", 0.5);
    if (m % 2 === 0 && (l - m) * s > 50) sheet.text(`${m}`, tx, oy + depth * s + 15, { size: 6, color: FAINT, align: "center" });
  }
  sheet.text("NOSE", ox - 6, oy + (depth * s) / 2 + 2.5, { size: 6.5, bold: true, color: FAINT, align: "right" });
  sheet.text("DOORS", ox + l * s + 6, oy + (depth * s) / 2 + 2.5, { size: 6.5, bold: true, color: ACCENT });
  sheet.text("m from nose", ox + l * s, oy + depth * s + 15, { size: 6, color: FAINT, align: "right" });
  return top + h;
}

function unloadTable(sheet: Sheet, { vehicle, plan, shipment }: SheetInput, top: number) {
  const cols = [
    { label: "Drop", x: M },
    { label: "ETA", x: M + 170 },
    { label: "Units", x: M + 270, right: true },
    { label: "Weight", x: M + 340, right: true },
    { label: "Volume", x: M + 410, right: true },
    { label: "Sits from the doors", x: W - M, right: true },
  ];
  sheet.label("Unload plan", M, top);
  let y = top + 18;
  cols.forEach((c) => sheet.label(c.label, c.x, y, FAINT, c.right ? "right" : "left"));
  y += 6;
  sheet.line(M, y, W - M, y);
  shipment.stops.forEach((stop, i) => {
    const boxes = plan.placed.filter((b) => b.stop === stop.id);
    const zone = boxes.length
      ? `${fmtM(Math.min(...boxes.map((b) => vehicle.l - b.x - b.l)), 1)}–${fmtM(Math.max(...boxes.map((b) => vehicle.l - b.x)), 1)} m`
      : "—";
    const row = y + 14;
    sheet.dot(M + 6, row - 3, 6, stop.color, shade(stop.color, 0.55));
    sheet.text(String(i + 1), M + 6, row - 0.5, { size: 7, bold: true, align: "center" });
    sheet.text(stop.city, M + 18, row, { size: 9.5, bold: true, max: 90 });
    sheet.text(stop.code, M + 20 + Math.min(90, sheet.width(stop.city, 9.5, true)) + 5, row, { size: 8, color: FAINT });
    sheet.text(stop.eta ?? "—", cols[1].x, row, { size: 9, color: MUTED });
    sheet.text(String(boxes.length), cols[2].x, row, { size: 9, align: "right" });
    sheet.text(fmtKg(boxes.reduce((s, b) => s + b.kg, 0)), cols[3].x, row, { size: 9, align: "right" });
    sheet.text(`${boxes.reduce((s, b) => s + b.l * b.w * b.h, 0).toFixed(1)} m³`, cols[4].x, row, { size: 9, align: "right" });
    sheet.text(zone, cols[5].x, row, { size: 9, align: "right" });
    y += 20;
    sheet.line(M, y, W - M, y);
  });
  return y;
}

type Note = { text: string; tone: string };

function notes(input: SheetInput): Note[] {
  const { shipment, rules, plan, locked, vehicle } = input;
  const name = (sku: string) => shipment.items.find((i) => i.sku === sku)?.name ?? sku;
  const out: Note[] = [];
  for (const reason of ["space", "payload"] as const) {
    const left = plan.unplaced.filter((u) => u.reason === reason);
    if (!left.length) continue;
    const count = left.reduce((sum, u) => sum + u.count, 0);
    const why = reason === "payload" ? "over the payload limit" : "no space left";
    out.push({ text: `${count} unit${count > 1 ? "s" : ""} not loaded, ${why}: ${left.map((u) => `${name(u.sku)} ×${u.count}`).join(", ")}`, tone: BAD });
  }
  if (locked.length) {
    const issues = violations(plan.placed, vehicle).length;
    out.push({
      text: `${locked.length} box${locked.length > 1 ? "es" : ""} placed by hand${issues ? `, ${issues} loading rule${issues > 1 ? "s" : ""} broken: check before loading` : ""}`,
      tone: issues ? BAD : MUTED,
    });
  }
  for (const item of shipment.items) {
    for (const r of item.reviews ?? []) out.push({ text: `Check ${item.name} ${r.field === "kg" ? "weight" : r.field === "dims" ? "size" : "quantity"}: ${r.note}`, tone: ACCENT });
  }
  for (const rule of rules) out.push({ text: `Rule: ${ruleLabel(rule, shipment)}`, tone: MUTED });
  const names = (pick: (i: (typeof shipment.items)[number]) => boolean | undefined) => shipment.items.filter(pick).map((i) => i.name).join(", ");
  for (const [label, list] of [
    ["Fragile, nothing on top", names((i) => i.fragile)],
    ["This side up", names((i) => i.upright)],
    ["Do not stack on", names((i) => i.noStack && !i.fragile)],
  ]) {
    if (list) out.push({ text: `${label}: ${list}`, tone: MUTED });
  }
  return out;
}

const handling = (i: { fragile?: boolean; upright?: boolean; noStack?: boolean }) =>
  [i.fragile && "Fragile", i.upright && "This side up", i.noStack && !i.fragile && "Do not stack"].filter(Boolean) as string[];

function signOff(sheet: Sheet, top: number) {
  const fields = ["Loaded by", "Checked by", "Seal number", "Date and time"];
  const gap = 10;
  const w = (CW - gap * (fields.length - 1)) / fields.length;
  fields.forEach((f, i) => {
    const x = M + i * (w + gap);
    sheet.rect(x, top, w, 44, { stroke: LINE, width: 0.8 }, 5);
    sheet.label(f, x + 10, top + 14);
    sheet.line(x + 10, top + 34, x + w - 10, top + 34, "#c9cbd0", 0.5);
  });
}

function sequence(sheet: Sheet, input: SheetInput) {
  const { plan, shipment, locked } = input;
  const cols = {
    step: M + 18,
    item: M + 30,
    sku: M + 196,
    nose: M + 296,
    left: M + 344,
    floor: M + 392,
    size: M + 414,
    kg: W - M,
  };
  const ROW = 13;
  let y = 0;
  let lastStop: number | null = null;

  const start = (first: boolean) => {
    sheet.add();
    header(sheet, input, true);
    y = 82;
    sheet.text(first ? "Loading sequence" : "Loading sequence, continued", M, y, { size: 13, bold: true });
    if (first) {
      sheet.text(
        `Load in this order, from the nose toward the doors. Positions are in metres, to the box corner nearest the nose, the left wall and the floor.`,
        M,
        y + 15,
        { size: 8, color: MUTED, max: CW },
      );
      y += 8;
    }
    y += 22;
    sheet.label("#", cols.step, y, FAINT, "right");
    sheet.label("Item", cols.item, y);
    sheet.label("SKU", cols.sku, y);
    sheet.label("Nose", cols.nose, y, FAINT, "right");
    sheet.label("Left", cols.left, y, FAINT, "right");
    sheet.label("Floor", cols.floor, y, FAINT, "right");
    sheet.label("L × W × H", cols.size, y);
    sheet.label("kg", cols.kg, y, FAINT, "right");
    y += 5;
    sheet.line(M, y, W - M, y, "#c9cbd0", 0.7);
    lastStop = null;
  };

  start(true);
  plan.placed.forEach((b, i) => {
    const stop = shipment.stops.find((s) => s.id === b.stop);
    const groupBreak = b.stop !== lastStop;
    if (y + ROW + (groupBreak ? 18 : 0) > BOTTOM) start(false);
    if (b.stop !== lastStop) {
      y += 15;
      const count = plan.placed.filter((q) => q.stop === b.stop).length;
      const color = stop?.color ?? "#8d939c";
      sheet.rect(M, y - 9, CW, 13, { fill: color, opacity: 0.16 }, 3);
      sheet.dot(M + 8, y - 2.5, 3, color, shade(color, 0.55));
      sheet.text(stop ? `Stop ${shipment.stops.indexOf(stop) + 1} · ${stop.city}` : "Unassigned", M + 16, y, { size: 8, bold: true });
      sheet.text(`${count} units, unloaded ${stop ? ordinal(shipment.stops.indexOf(stop) + 1) : "last"}`, W - M - 6, y, { size: 7.5, color: MUTED, align: "right" });
      lastStop = b.stop;
      y += 3;
    }
    y += ROW;
    const item = shipment.items.find((it) => it.sku === b.sku);
    if (i % 2 === 1) sheet.rect(M, y - 9.5, CW, ROW, { fill: "#f7f7f5" });
    sheet.text(String(i + 1), cols.step, y, { size: 8, color: MUTED, align: "right" });
    if (locked.includes(b.id)) sheet.dot(cols.item - 5, y - 2.8, 1.8, ACCENT);
    sheet.text(`${item?.name ?? b.sku} #${b.unit + 1}`, cols.item, y, { size: 8, max: cols.sku - cols.item - 8 });
    sheet.text(b.sku, cols.sku, y, { size: 7.5, color: MUTED });
    sheet.text(fmtM(b.x), cols.nose, y, { size: 8, align: "right" });
    sheet.text(fmtM(b.z), cols.left, y, { size: 8, align: "right" });
    sheet.text(fmtM(b.y), cols.floor, y, { size: 8, align: "right" });
    sheet.text(`${b.l.toFixed(2)} × ${b.w.toFixed(2)} × ${b.h.toFixed(2)}`, cols.size, y, { size: 8, color: MUTED });
    sheet.text(fmtKg(b.kg).replace(" kg", ""), cols.kg, y, { size: 8, align: "right" });
  });
  if (locked.length) {
    y += 16;
    sheet.dot(M + 3, y - 2.8, 1.8, ACCENT);
    sheet.text("Placed by hand in the planner.", M + 10, y, { size: 7.5, color: MUTED });
  }
}

const ordinal = (n: number) => (n === 1 ? "first" : n === 2 ? "second" : n === 3 ? "third" : `${n}th`);

function manifest(sheet: Sheet, { shipment, plan }: SheetInput, top: number) {
  const cols = { sku: M, item: M + 58, drop: M + 178, loaded: M + 266, size: M + 280, kg: M + 398, care: M + 410 };
  sheet.label("Manifest", M, top);
  let y = top + 18;
  sheet.label("SKU", cols.sku, y);
  sheet.label("Item", cols.item, y);
  sheet.label("Drop", cols.drop, y);
  sheet.label("Loaded", cols.loaded, y, FAINT, "right");
  sheet.label("Unit size, m", cols.size, y);
  sheet.label("Total kg", cols.kg, y, FAINT, "right");
  sheet.label("Handling", cols.care, y);
  y += 5;
  sheet.line(M, y, W - M, y, "#c9cbd0", 0.7);
  for (const item of shipment.items) {
    if (y + 16 > BOTTOM) break;
    y += 15;
    const loaded = plan.placed.filter((b) => b.sku === item.sku);
    const stop = shipment.stops.find((s) => s.id === item.stop);
    sheet.text(item.sku, cols.sku, y, { size: 8, color: MUTED });
    sheet.text(item.name, cols.item, y, { size: 8.5, bold: true, max: cols.drop - cols.item - 8 });
    sheet.dot(cols.drop + 3, y - 2.8, 2.6, stop?.color ?? "#8d939c");
    sheet.text(stop?.city ?? "—", cols.drop + 10, y, { size: 8, color: MUTED, max: cols.loaded - cols.drop - 50 });
    sheet.text(`${loaded.length} / ${item.qty}`, cols.loaded, y, { size: 8.5, align: "right", color: loaded.length < item.qty ? BAD : INK });
    sheet.text(`${item.l.toFixed(2)} × ${item.w.toFixed(2)} × ${item.h.toFixed(2)}`, cols.size, y, { size: 8, color: MUTED });
    sheet.text(fmtInt(Math.round(loaded.reduce((s, b) => s + b.kg, 0))), cols.kg, y, { size: 8.5, align: "right" });
    sheet.text(handling(item).join(" · ") || "—", cols.care, y, { size: 7.5, color: MUTED, max: W - M - cols.care });
    sheet.line(M, y + 5, W - M, y + 5, "#eeeff1", 0.5);
  }
}

export async function loadSheet(input: SheetInput, fonts?: Fonts): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, { default: fontkit }, { regular, bold }] = await Promise.all([import("pdf-lib"), import("@pdf-lib/fontkit"), fonts ?? fetchFonts()]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const toRgb = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };
  const sheet = new Sheet(doc, await doc.embedFont(regular, { subset: true }), await doc.embedFont(bold, { subset: true }), toRgb);
  const { shipment, vehicle, by, at } = input;

  doc.setTitle(`Load sheet ${shipment.ref}`);
  doc.setSubject(`${shipment.origin} to ${shipment.stops.map((s) => s.city).join(", ")} in a ${vehicle.name}`);
  doc.setAuthor(by ?? "Stowa");
  doc.setCreator("Stowa");
  doc.setProducer("Stowa load planner");
  doc.setCreationDate(new Date(at));

  // Page 1: the summary.
  sheet.add();
  header(sheet, input, false);
  sheet.text(shipment.ref, M, 100, { size: 26, bold: true });
  sheet.text([by, `from ${shipment.source}`].filter(Boolean).join(" · "), M, 116, { size: 8.5, color: MUTED, max: CW - 220 });
  sheet.label("Equipment", W - M, 84, FAINT, "right");
  sheet.text(vehicle.name, W - M, 100, { size: 12, bold: true, align: "right" });
  sheet.text(`${vehicle.l} × ${vehicle.w} × ${vehicle.h} m inside`, W - M, 114, { size: 8.5, color: MUTED, align: "right" });

  route(sheet, shipment, 146);
  let y = figures(sheet, input, 214);
  isoDrawing(sheet, input, M, y + 14, CW, 236);
  y = unloadTable(sheet, input, y + 14 + 236 + 22);

  const signTop = BOTTOM - 44;
  const list = notes(input);
  const room = Math.max(1, Math.floor((signTop - 16 - (y + 40)) / 12) + 1);
  sheet.label("Notes and checks", M, y + 24);
  if (!list.length) sheet.text("Nothing to flag. Every unit is loaded and every loading rule is met.", M + 10, y + 40, { size: 8.5, color: OK });
  const shown = list.length > room ? list.slice(0, room - 1) : list;
  shown.forEach((n, i) => {
    sheet.dot(M + 3, y + 37.2 + i * 12, 1.6, n.tone);
    sheet.text(n.text, M + 10, y + 40 + i * 12, { size: 8.5, color: n.tone === MUTED ? INK : n.tone, max: CW - 10 });
  });
  if (shown.length < list.length) sheet.text(`and ${list.length - shown.length} more`, M + 10, y + 40 + shown.length * 12, { size: 8.5, color: MUTED });
  signOff(sheet, signTop);

  // Page 2: plan views and the manifest.
  sheet.add();
  header(sheet, input, true);
  sheet.text("Plan views", M, 82, { size: 13, bold: true });
  y = flatView(sheet, input, "top", M, 96, CW);
  y = flatView(sheet, input, "side", M, y + 10, CW);
  manifest(sheet, input, y + 30);

  // Then the sequence.
  sequence(sheet, input);

  const total = sheet.pages.length;
  sheet.pages.forEach((page, i) => {
    sheet.page = page;
    sheet.line(M, H - 34, W - M, H - 34);
    sheet.text(`${shipment.ref} · ${vehicle.name}`, M, H - 22, { size: 7, color: FAINT });
    sheet.text("Check the physical load against this sheet before departure.", W / 2, H - 22, { size: 7, color: FAINT, align: "center" });
    sheet.text(`Page ${i + 1} of ${total}`, W - M, H - 22, { size: 7, color: FAINT, align: "right" });
  });

  return doc.save();
}

