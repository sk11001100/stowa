import type { Item, Shipment, Stop } from "./data";
import type { PackOptions } from "./packer";

// Rules people type in the command bar ("Unload Berlin first", "Max stack height 1.8 m").
// Common phrasings are understood here without AI; anything else can go to the on-device AI,
// which answers with the same Rule shape.

export type Rule =
  | { kind: "unloadFirst"; city: string }
  | { kind: "noStack"; sku: string }
  | { kind: "upright"; sku: string }
  | { kind: "fragile"; sku: string }
  | { kind: "maxHeight"; m: number }
  | { kind: "doorGap"; m: number }
  | { kind: "payload"; kg: number };

export type Reading = { rule: Rule } | { error: string } | null;

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const stem = (w: string) => w.replace(/(es|s)$/, "");
const FILLER = new Set(["the", "a", "an", "all", "any", "of", "on", "top", "cargo", "goods", "items", "item", "stuff", "boxes", "box", "units", "anything"]);

const words = (s: string) =>
  plain(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !FILLER.has(w))
    .map(stem);

export function findItem(phrase: string, items: Item[]): Item | null {
  const wanted = words(phrase);
  let best: { item: Item; score: number } | null = null;
  for (const item of items) {
    const own = [...words(item.name), plain(item.sku)];
    // Shared word starts count, so "washers" finds "Washing machine" and "glass" finds "Glass panel crate".
    const score = wanted.filter((w) => own.some((o) => o.startsWith(w.slice(0, 4)) && w.slice(0, 4).length >= 3)).length;
    if (score && (!best || score > best.score)) best = { item, score };
  }
  return best?.item ?? null;
}

export function findStop(phrase: string, stops: Stop[]): Stop | null {
  const t = plain(phrase);
  const numbered = t.match(/\b(?:stop|drop)\s*#?(\d+)/);
  if (numbered) return stops.find((s) => s.id === Number(numbered[1])) ?? null;
  return stops.find((s) => t.includes(plain(s.city)) || t.includes(s.code.toLowerCase())) ?? null;
}

function metres(value: string, unit: string) {
  const n = parseFloat(value.replace(",", "."));
  return unit === "mm" ? n / 1000 : unit === "cm" ? n / 100 : n;
}

export function readRule(text: string, shipment: Shipment): Reading {
  const t = plain(text).trim();
  const item = (phrase: string, make: (sku: string) => Rule): Reading => {
    const found = findItem(phrase, shipment.items);
    return found ? { rule: make(found.sku) } : { error: `No item in the manifest matches “${phrase.trim()}”.` };
  };

  let m: RegExpMatchArray | null;
  if ((m = t.match(/(?:leave|keep|reserve)\s+(?:about\s+)?(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b.*\b(?:door|end)/))) {
    return { rule: { kind: "doorGap", m: metres(m[1], m[2]) } };
  }
  if (/high|height|stack|tall/.test(t) && (m = t.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/))) {
    return { rule: { kind: "maxHeight", m: metres(m[1], m[2]) } };
  }
  if (/payload|weight|heav|load limit|max/.test(t) && (m = t.match(/(\d[\d.,]*)\s*(t|tons?|tonnes?|kg)\b/))) {
    const n = parseFloat(m[1].replace(/,/g, ""));
    return { rule: { kind: "payload", kg: m[2] === "kg" ? n : n * 1000 } };
  }
  if (
    (m = t.match(/(?:unload|deliver|drop|serve)\s+(.+?)\s+first/)) ||
    (m = t.match(/^(.+?)\s+(?:goes|go|comes?|is)\s+first/)) ||
    (m = t.match(/(?:keep|put|load|place)\s+(.+?)\s+(?:near|by|at|next to|close to|nearest)\s+(?:the\s+)?doors?/))
  ) {
    const stop = findStop(m[1], shipment.stops);
    if (stop) return { rule: { kind: "unloadFirst", city: stop.city } };
    return findItem(m[1], shipment.items)
      ? { error: "Only whole drops can move toward the doors. Try “Unload Hamburg first”." }
      : { error: `No drop matches “${m[1]}”.` };
  }
  if (
    (m = t.match(/(?:do not|don'?t|never|no)\s+stack(?:ing)?\s+(?:anything\s+)?(?:on(?:\s+top\s+of)?|over|onto)\s+(.+)/)) ||
    (m = t.match(/nothing\s+(?:on(?:\s+top\s+of)?|over)\s+(.+)/)) ||
    (m = t.match(/^(.+?)\s+(?:can'?t|cannot|must not|mustn'?t|should not|shouldn'?t)\s+(?:be\s+)?(?:stacked\s+on|carry|take)/))
  ) {
    return item(m[1], (sku) => ({ kind: "noStack", sku }));
  }
  if ((m = t.match(/(?:keep|load|ship|stand)\s+(.+?)\s+upright/)) || (m = t.match(/^(.+?)\s+(?:must|should)?\s*(?:stay|be|stand)?\s*upright/))) {
    return item(m[1], (sku) => ({ kind: "upright", sku }));
  }
  if ((m = t.match(/^(.+?)\s+(?:is|are)\s+fragile/)) || (m = t.match(/fragile[:\s]+(.+)/))) {
    return item(m[1], (sku) => ({ kind: "fragile", sku }));
  }
  return null;
}

export function ruleLabel(rule: Rule, shipment: Shipment) {
  const name = (sku: string) => shipment.items.find((i) => i.sku === sku)?.name ?? sku;
  switch (rule.kind) {
    case "unloadFirst":
      return `${rule.city} unloads first`;
    case "noStack":
      return `No stacking on ${name(rule.sku)}`;
    case "upright":
      return `${name(rule.sku)} stays upright`;
    case "fragile":
      return `${name(rule.sku)} is fragile`;
    case "maxHeight":
      return `Stacks up to ${rule.m.toFixed(2)} m`;
    case "doorGap":
      return `${rule.m.toFixed(2)} m free at the doors`;
    case "payload":
      return `Payload up to ${(rule.kg / 1000).toFixed(1)} t`;
  }
}

// A new rule replaces an older one of the same kind for the same target.
export function addRule(rules: Rule[], rule: Rule): Rule[] {
  const target = (r: Rule) => ("sku" in r ? r.sku : "");
  return [...rules.filter((r) => r.kind !== rule.kind || target(r) !== target(rule)), rule];
}

// The shipment as the packer should see it, and the limits to pack within.
export function applyRules(shipment: Shipment, rules: Rule[]): { shipment: Shipment; limits: PackOptions } {
  let stops = shipment.stops;
  let items = shipment.items;
  const limits: PackOptions = {};

  for (const rule of rules) {
    if (rule.kind === "unloadFirst") {
      // The chosen drop becomes stop 1; the others keep their order. Colours stay with their city.
      const first = stops.find((s) => s.city === rule.city);
      if (!first) continue;
      const order = [first, ...stops.filter((s) => s !== first)];
      const renumber = new Map(order.map((s, i) => [s.id, i + 1]));
      stops = order.map((s, i) => ({ ...s, id: i + 1 }));
      items = items.map((i) => ({ ...i, stop: renumber.get(i.stop) ?? i.stop }));
    } else if (rule.kind === "noStack" || rule.kind === "upright" || rule.kind === "fragile") {
      items = items.map((i) => (i.sku === rule.sku ? { ...i, [rule.kind]: true } : i));
    } else if (rule.kind === "maxHeight") {
      limits.maxHeight = rule.m;
    } else if (rule.kind === "doorGap") {
      limits.doorGap = rule.m;
    } else if (rule.kind === "payload") {
      limits.payload = rule.kg;
    }
  }
  return { shipment: { ...shipment, stops, items }, limits };
}
