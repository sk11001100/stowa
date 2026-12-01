import type { Shipment } from "../data";
import { linesFromRows } from "../extract/lines";
import { parseSheet, type Line } from "../extract/parse";
import { loadEngine, type AiProgress } from "./engine";

// The model only turns prose into table rows, copying each phrase as written ("about 640 kg each").
// Units, totals, confidence and handling flags are then worked out by the same parser as every other file,
// so a small model never has to do arithmetic.

const HEADER = ["Description", "Qty", "Dimensions", "Weight", "Destination", "Remarks"];

const schema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          description: { type: "string" },
          quantity: { type: "string" },
          size: { type: "string" },
          weight: { type: "string" },
          destination: { type: "string" },
          handling: { type: "string" },
        },
        required: ["description", "quantity", "size", "weight", "destination", "handling"],
      },
    },
  },
  required: ["items"],
};

const SYSTEM = `You turn shipping requests into a cargo table.
Make one entry per kind of goods. Copy facts exactly as written, including units and words like "each", "per", "total", "about":
- description: what the goods are, e.g. "pallets of floor tiles"
- quantity: how many units, e.g. "6"
- size: length x width x height with the unit, e.g. "120x80x95 cm"
- weight: as written, e.g. "about 640 kg each" or "1,100 lbs total"
- destination: the city it goes to
- handling: notes like "fragile", "keep upright"
Never invent numbers. Use "" when something is not stated.`;

export type AiRow = { description: string; quantity: string; size: string; weight: string; destination: string; handling: string };

// The model's rows become a table, read by the same parser as files. The start of the original text goes
// first so the parser can still find the reference and origin in it.
export function shipmentFromRows(text: string, rows: AiRow[], source: string) {
  const lines: Line[] = [
    ...text
      .split(/\r?\n/)
      .slice(0, 30)
      .map((t) => ({ cells: t.trim() ? [{ text: t.trim(), x0: -1, x1: -1 }] : [] })),
    ...linesFromRows([HEADER, ...rows.map((r) => [r.description, r.quantity, r.size, r.weight, r.destination, r.handling])]),
  ];
  const shipment = parseSheet({ lines, format: "text", source });
  // The parser quietly passes over rows without any number, like notes in a file; here every row is cargo, so say so.
  const unread = rows.filter((r) => r.description.trim() && !/\d/.test(Object.values(r).join(" ")));
  return { ...shipment, skipped: [...shipment.skipped, ...unread.map((r) => `${r.description.trim()}: no size given`)] };
}

export async function readWithAi(text: string, source: string, onProgress: (p: AiProgress) => void): Promise<Shipment> {
  const engine = await loadEngine(onProgress);
  const start = performance.now();
  onProgress({ ratio: 1, text: "Reading the text" });
  const reply = await engine.chat.completions.create({
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: text.slice(0, 6000) },
    ],
    temperature: 0,
    max_tokens: 1500,
    response_format: { type: "json_object", schema: JSON.stringify(schema) },
  });

  let rows: AiRow[] = [];
  try {
    rows = (JSON.parse(reply.choices[0]?.message.content ?? "{}") as { items?: AiRow[] }).items ?? [];
  } catch {
    throw new Error("The AI's answer couldn't be read. Try again, or shorten the text.");
  }

  const shipment = shipmentFromRows(text, rows, source);
  if (!shipment.items.length) throw new Error("The AI found no cargo with sizes in this text.");
  return { ...shipment, ai: true, readMs: Math.round(performance.now() - start) };
}
