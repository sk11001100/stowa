// Units: metres and kilograms. Vehicle length runs along x, width along z.

export type VehicleId = "20ft" | "40ft" | "40hc" | "trailer";

export type Vehicle = {
  id: VehicleId;
  name: string;
  short: string;
  l: number;
  w: number;
  h: number;
  payload: number;
};

export const vehicles: Vehicle[] = [
  { id: "20ft", name: "20ft Dry", short: "20′ DV", l: 5.9, w: 2.35, h: 2.39, payload: 28200 },
  { id: "40ft", name: "40ft Dry", short: "40′ DV", l: 12.03, w: 2.35, h: 2.39, payload: 26700 },
  { id: "40hc", name: "40ft High Cube", short: "40′ HC", l: 12.03, w: 2.35, h: 2.69, payload: 26500 },
  { id: "trailer", name: "Curtainsider", short: "13.6 m", l: 13.6, w: 2.45, h: 2.7, payload: 24000 },
];

// Stop 1 is unloaded first, so it is loaded last and sits nearest the doors.
export type StopId = number;

export type Stop = {
  id: StopId;
  city: string;
  code: string;
  color: string;
  eta?: string;
};

export const stopColors = ["#5cc8ff", "#ff7a8a", "#a78bfa", "#6ee7b7", "#fb923c"];

// Cargo for a drop that isn't in the list is shown in neutral grey.
export const colorOf = (stops: Stop[], id: StopId) => stops.find((s) => s.id === id)?.color ?? "#8d939c";

export type Review = { field: "qty" | "dims" | "kg"; confidence: number; note: string };

export type Item = {
  sku: string;
  name: string;
  qty: number;
  l: number;
  w: number;
  h: number;
  kg: number;
  stop: StopId;
  fragile?: boolean;
  upright?: boolean;
  // Sturdy but must not carry anything, set by a typed rule.
  noStack?: boolean;
  // Values the reader was unsure about, for a person to check.
  reviews?: Review[];
};

export type Shipment = {
  ref: string;
  origin: string;
  source: string;
  format: "pdf" | "excel" | "csv" | "scan" | "text";
  readMs: number;
  // Set when the on-device AI turned free text into rows.
  ai?: boolean;
  stops: Stop[];
  items: Item[];
  // Lines that looked like cargo but could not be read.
  skipped: string[];
};

// The demo shipment is what the reader gets from public/samples/packing_list_RTM-2041.pdf; a test keeps them in step.
export const demoShipment: Shipment = {
  ref: "SH-2041",
  origin: "Rotterdam",
  source: "packing_list_RTM-2041.pdf",
  format: "pdf",
  readMs: 140,
  stops: [
    { id: 1, city: "Hamburg", code: "DEHAM", color: stopColors[0], eta: "Tue 09:30" },
    { id: 2, city: "Berlin", code: "DEBER", color: stopColors[1], eta: "Tue 16:00" },
    { id: 3, city: "Poznań", code: "PLPOZ", color: stopColors[2], eta: "Wed 11:00" },
  ],
  items: [
    { sku: "SOF-3S22", name: "Sofa crate, 3-seat", qty: 6, l: 2.2, w: 0.95, h: 0.9, kg: 95, stop: 3 },
    { sku: "WMC-0865", name: "Washing machine", qty: 16, l: 0.65, w: 0.65, h: 0.9, kg: 72, stop: 3, upright: true },
    { sku: "MAT-1600", name: "Mattress roll", qty: 12, l: 1.0, w: 0.45, h: 0.45, kg: 32.5, stop: 3, reviews: [{ field: "kg", confidence: 0.71, note: "Source says “approx. 30–35 kg”" }] },
    { sku: "TIL-6040", name: "Ceramic tiles, pallet", qty: 8, l: 1.2, w: 0.8, h: 1.0, kg: 680, stop: 2, upright: true },
    { sku: "CHR-0707", name: "Office chair", qty: 20, l: 0.7, w: 0.7, h: 0.75, kg: 18, stop: 2 },
    { sku: "GLS-1814", name: "Glass panel crate", qty: 4, l: 1.8, w: 0.3, h: 1.4, kg: 140, stop: 1, fragile: true, upright: true },
    { sku: "TBL-1910", name: "Oak table, flat-pack", qty: 10, l: 1.9, w: 1.0, h: 0.25, kg: 60, stop: 1 },
    { sku: "CTN-0604", name: "Decor carton", qty: 40, l: 0.6, w: 0.4, h: 0.4, kg: 14, stop: 1, reviews: [{ field: "dims", confidence: 0.78, note: "Size reads as cm in a mm column" }] },
  ],
  skipped: [],
};

export const countUnits = (items: Item[]) => items.reduce((s, i) => s + i.qty, 0);
