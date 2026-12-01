"use client";

import { ArrowUpToLine, Check, FileSpreadsheet, FileText, GlassWater, Image as ImageIcon, MessageSquareText, Pencil, Sparkles } from "lucide-react";
import { useState } from "react";
import { countUnits, type Item, type Review } from "@/lib/data";
import { usePlanner } from "@/lib/store";
import { cn, fmtInt, fmtKg, fmtMs } from "@/lib/utils";

const flagged = (reviews: Review[] | undefined, field: Review["field"]) =>
  reviews?.some((r) => r.field === field) && "text-accent underline decoration-dashed underline-offset-2";

function EditRow({ item, onDone }: { item: Item; onDone: () => void }) {
  const updateItem = usePlanner((s) => s.updateItem);
  const [draft, setDraft] = useState({ qty: item.qty, l: item.l, w: item.w, h: item.h, kg: item.kg });
  const valid = Object.values(draft).every((n) => Number.isFinite(n) && n > 0);
  const fields = [
    ["qty", "Qty"],
    ["l", "L m"],
    ["w", "W m"],
    ["h", "H m"],
    ["kg", "kg"],
  ] as const;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        updateItem(item.sku, { ...draft, qty: Math.round(draft.qty) });
        onDone();
      }}
      className="mt-2 rounded-md border border-line-strong bg-black/30 p-2"
    >
      <div className="grid grid-cols-5 gap-1.5">
        {fields.map(([key, label]) => (
          <label key={key} className="min-w-0">
            <span className="mb-0.5 block text-[9.5px] uppercase tracking-wider text-faint">{label}</span>
            <input
              type="number"
              step="any"
              min={0}
              value={draft[key]}
              onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.valueAsNumber }))}
              className="w-full rounded border border-line bg-white/[0.04] px-1.5 py-1 font-mono text-[11.5px] text-fg outline-none tnum focus:border-accent/50"
            />
          </label>
        ))}
      </div>
      <div className="mt-2 flex justify-end gap-1.5 text-[11px]">
        <button type="button" onClick={onDone} className="rounded px-2 py-1 text-muted transition-colors hover:bg-white/5 hover:text-fg">
          Cancel
        </button>
        <button type="submit" disabled={!valid} className="rounded bg-accent px-2 py-1 font-medium text-accent-fg transition disabled:opacity-40">
          Save and repack
        </button>
      </div>
    </form>
  );
}

function Row({ item }: { item: Item }) {
  const hoveredSku = usePlanner((s) => s.hoveredSku);
  const hoveredBoxSku = usePlanner((s) => s.plan.placed.find((b) => b.id === s.hoveredId)?.sku);
  const placed = usePlanner((s) => s.plan.placed.filter((b) => b.sku === item.sku).length);
  const short = usePlanner((s) => s.plan.tried > 0) && placed < item.qty;
  const hoverSku = usePlanner((s) => s.hoverSku);
  const confirmReviews = usePlanner((s) => s.confirmReviews);
  const [editing, setEditing] = useState(false);
  const [checked, setChecked] = useState(false);
  const active = hoveredSku === item.sku || hoveredBoxSku === item.sku;
  const reviews = item.reviews ?? [];
  const worst = reviews.reduce<Review | null>((a, r) => (!a || r.confidence < a.confidence ? r : a), null);

  return (
    <li
      onMouseEnter={() => hoverSku(item.sku)}
      onMouseLeave={() => hoverSku(null)}
      className={cn("group rounded-lg px-2.5 py-2 transition-colors", active ? "bg-white/[0.06]" : "hover:bg-white/[0.03]")}
    >
      <div className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] text-fg">
            <span className="truncate">{item.name}</span>
            {item.fragile && <GlassWater className="size-3 shrink-0 text-bad" aria-label="Fragile" />}
            {item.upright && <ArrowUpToLine className="size-3 shrink-0 text-muted" aria-label="This side up" />}
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                aria-label={`Edit ${item.name}`}
                className="ml-auto shrink-0 rounded p-0.5 text-faint opacity-0 transition hover:text-fg group-hover:opacity-100"
              >
                <Pencil className="size-3" />
              </button>
            )}
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] text-faint">
            <span className={cn(flagged(reviews, "dims"))}>
              {item.l.toFixed(2)}×{item.w.toFixed(2)}×{item.h.toFixed(2)}
            </span>
            <span className="mx-1.5">·</span>
            {item.sku}
          </div>
        </div>
        <span className={cn("font-mono text-[12px] tnum", short ? "text-bad" : "text-muted", flagged(reviews, "qty"))}>
          {short ? `${placed}/${item.qty}` : `×${item.qty}`}
        </span>
        <span className={cn("w-14 text-right font-mono text-[12px] tnum text-fg", flagged(reviews, "kg"))}>{fmtKg(item.kg)}</span>
      </div>

      {editing && <EditRow item={item} onDone={() => setEditing(false)} />}

      {!editing && worst && (
        <div className="mt-2 flex items-center gap-2 rounded-md border border-accent/20 bg-accent/[0.06] py-1.5 pl-2 pr-1 text-[11px]">
          <Sparkles className="size-3 shrink-0 text-accent" />
          <span className="min-w-0 flex-1 truncate text-muted" title={reviews.map((r) => r.note).join("\n")}>
            <span className="font-mono text-accent">{Math.round(worst.confidence * 100)}%</span> · {worst.note}
            {reviews.length > 1 && <span className="text-faint"> · +{reviews.length - 1}</span>}
          </span>
          <button onClick={() => setEditing(true)} className="rounded px-1.5 py-0.5 text-muted transition-colors hover:bg-white/5 hover:text-fg">
            Edit
          </button>
          <button
            onClick={() => {
              confirmReviews(item.sku);
              setChecked(true);
            }}
            className="rounded px-1.5 py-0.5 font-medium text-accent transition-colors hover:bg-accent/15"
          >
            Confirm
          </button>
        </div>
      )}
      {checked && !worst && (
        <div className="mt-1 flex items-center gap-1 text-[10.5px] text-ok">
          <Check className="size-3" /> Checked by you
        </div>
      )}
    </li>
  );
}

const formatIcon = { pdf: FileText, excel: FileSpreadsheet, csv: FileSpreadsheet, scan: ImageIcon, text: MessageSquareText };

export function ManifestPanel() {
  const shipment = usePlanner((s) => s.shipment);
  const setImporting = usePlanner((s) => s.setImporting);
  const { items, stops } = shipment;
  const toReview = items.filter((i) => i.reviews?.length).length;
  const volume = items.reduce((s, i) => s + i.qty * i.l * i.w * i.h, 0);
  const weight = items.reduce((s, i) => s + i.qty * i.kg, 0);
  const Icon = formatIcon[shipment.format];

  return (
    <aside className="panel absolute bottom-3 left-3 top-3 z-10 hidden w-[360px] animate-rise flex-col lg:flex">
      <div className="border-b border-line p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium tracking-tight">Cargo manifest</h2>
          <span className="font-mono text-[11px] text-faint">{shipment.ref}</span>
        </div>

        <button
          onClick={() => setImporting(true)}
          title="Import another packing list as a new shipment"
          className="mt-3 flex w-full items-center gap-3 rounded-xl border border-line bg-white/[0.02] p-2.5 text-left transition-colors hover:border-line-strong hover:bg-white/[0.04]"
        >
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-b from-white/10 to-white/[0.02] ring-1 ring-white/10">
            <Icon className="size-4 text-muted" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-mono text-[12px] text-fg">{shipment.source}</div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
              {shipment.ai && <Sparkles className="size-3 text-accent" />}
              {shipment.ai ? "Read by on-device AI" : `Read in ${fmtMs(shipment.readMs)}`} · {items.length} lines
              {shipment.skipped.length > 0 && <span className="text-accent"> · {shipment.skipped.length} skipped</span>}
            </div>
          </div>
          <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-medium", toReview ? "bg-accent/15 text-accent" : "bg-ok/15 text-ok")}>
            {toReview ? `${toReview} to review` : "Verified"}
          </span>
        </button>
      </div>

      <div className="scroll-thin flex-1 overflow-y-auto px-2 py-2">
        {stops.map((stop) => {
          const group = items.filter((i) => i.stop === stop.id);
          if (!group.length) return null;
          return (
            <section key={stop.id} className="mb-2">
              <header className="sticky top-0 z-10 flex items-center gap-2 bg-[#101216]/90 px-2.5 py-2 backdrop-blur">
                <span className="size-2 rounded-[3px]" style={{ background: stop.color }} />
                <span className="text-[12px] font-medium">{stop.city}</span>
                <span className="font-mono text-[10.5px] text-faint">{stop.code}</span>
                <span className="ml-auto text-[11px] text-faint">
                  Unload {stop.id}
                  {stop.eta && ` · ${stop.eta}`}
                </span>
              </header>
              <ul className="space-y-0.5">
                {group.map((item) => (
                  <Row key={item.sku} item={item} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="grid grid-cols-3 border-t border-line">
        {[
          ["Units", fmtInt(countUnits(items))],
          ["Volume", `${volume.toFixed(1)} m³`],
          ["Weight", fmtKg(weight)],
        ].map(([label, value], i) => (
          <div key={label} className={cn("px-4 py-3", i > 0 && "border-l border-line")}>
            <div className="text-[10.5px] uppercase tracking-wider text-faint">{label}</div>
            <div className="mt-0.5 font-mono text-[13px] tnum text-fg">{value}</div>
          </div>
        ))}
      </div>
    </aside>
  );
}
