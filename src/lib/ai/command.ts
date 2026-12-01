import type { Shipment } from "../data";
import { findItem, findStop, type Reading, type Rule } from "../rules";
import { loadEngine, type AiProgress } from "./engine";

// For phrasings the rule reader doesn't know. The model only picks a rule type, a target name and a number;
// matching the target to a real drop or item is done in code, as for typed rules.

const KINDS = ["unloadFirst", "noStack", "upright", "fragile", "maxHeight", "doorGap", "payload", "none"] as const;

const schema = {
  type: "object",
  properties: {
    kind: { type: "string", enum: KINDS },
    target: { type: "string" },
    number: { type: "number" },
    unit: { type: "string", enum: ["m", "cm", "mm", "kg", "t", ""] },
  },
  required: ["kind", "target", "number", "unit"],
};

const system = (shipment: Shipment) => `You turn a load planner's instruction into one rule.
Kinds:
- unloadFirst: a drop city should be unloaded first or sit nearest the doors. target = the city.
- noStack: nothing may be stacked on an item. target = the item.
- upright: an item must stay upright. target = the item.
- fragile: an item is fragile. target = the item.
- maxHeight: stacks must not be higher than a height. number + unit.
- doorGap: leave free space at the doors. number + unit.
- payload: total weight limit. number + unit (kg or t).
- none: anything else.
Drops: ${shipment.stops.map((s) => s.city).join(", ")}.
Items: ${shipment.items.map((i) => i.name).join("; ")}.
Use "" and 0 for fields that don't apply.`;

type Answer = { kind: (typeof KINDS)[number]; target: string; number: number; unit: string };

export async function ruleWithAi(text: string, shipment: Shipment, onProgress: (p: AiProgress) => void): Promise<Reading> {
  const engine = await loadEngine(onProgress);
  const reply = await engine.chat.completions.create({
    messages: [
      { role: "system", content: system(shipment) },
      { role: "user", content: text.slice(0, 500) },
    ],
    temperature: 0,
    max_tokens: 120,
    response_format: { type: "json_object", schema: JSON.stringify(schema) },
  });
  const a = JSON.parse(reply.choices[0]?.message.content ?? "{}") as Answer;
  return answerToRule(a, shipment);
}

export function answerToRule(a: Answer, shipment: Shipment): Reading {
  const metres = a.unit === "mm" ? a.number / 1000 : a.unit === "cm" ? a.number / 100 : a.number;
  const item = (make: (sku: string) => Rule): Reading => {
    const found = findItem(a.target, shipment.items);
    return found ? { rule: make(found.sku) } : { error: `No item in the manifest matches “${a.target}”.` };
  };
  switch (a.kind) {
    case "unloadFirst": {
      const stop = findStop(a.target, shipment.stops);
      return stop ? { rule: { kind: "unloadFirst", city: stop.city } } : { error: `No drop matches “${a.target}”.` };
    }
    case "noStack":
    case "upright":
    case "fragile":
      return item((sku) => ({ kind: a.kind as "noStack" | "upright" | "fragile", sku }));
    case "maxHeight":
    case "doorGap":
      return metres > 0 ? { rule: { kind: a.kind, m: metres } } : null;
    case "payload":
      return a.number > 0 ? { rule: { kind: "payload", kg: a.unit === "t" ? a.number * 1000 : a.number } } : null;
    default:
      return null;
  }
}
