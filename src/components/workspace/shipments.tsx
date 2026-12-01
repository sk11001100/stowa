"use client";

import { AlertTriangle, Copy, FileSpreadsheet, FileText, FileUp, ImageIcon, MessageSquareText, Plus, Search, Sparkles, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useNow } from "@/lib/hooks";
import { fmtInt, fmtKg, fmtPct } from "@/lib/utils";
import { LIMITS, ago, summarise, usedThisMonth, useWorkspace, vehicleOf, type SavedPlan } from "@/lib/workspace";
import { IsoLoad } from "./iso-load";
import { NewShipmentDialog } from "./new-shipment";
import { Page } from "./shell";

const formatIcon = { pdf: FileText, excel: FileSpreadsheet, csv: FileSpreadsheet, scan: ImageIcon, text: MessageSquareText };

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 bg-[#0b0c0f] px-4 py-3.5">
      <div className="text-[10.5px] uppercase tracking-[0.14em] text-faint">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-mono text-[22px] font-light leading-none tracking-tight tnum">{value}</span>
        {detail && <span className="font-mono text-[11px] text-faint tnum">{detail}</span>}
      </div>
    </div>
  );
}

function ShipmentCard({ saved, now, onDelete }: { saved: SavedPlan; now: number; onDelete: () => void }) {
  const duplicatePlan = useWorkspace((s) => s.duplicatePlan);
  const full = useWorkspace((s) => s.plans.length >= LIMITS.plans);
  const vehicle = vehicleOf(saved);
  const s = useMemo(() => summarise(saved), [saved]);
  const Icon = formatIcon[saved.base.format];

  return (
    <div className="group relative animate-rise overflow-hidden rounded-2xl border border-line bg-white/[0.015] transition-all hover:border-line-strong hover:bg-white/[0.03] hover:shadow-[0_24px_48px_-24px_rgb(0_0_0/0.8)]">
      <Link href={`/app/plan/${saved.id}`} className="block focus-visible:outline-none" aria-label={`Open ${saved.base.ref}`}>
        <div className="relative aspect-[16/9] border-b border-line bg-[radial-gradient(ellipse_70%_70%_at_55%_50%,#161a22_0%,#0b0d10_100%)]">
          {saved.plan ? (
            <IsoLoad placed={saved.plan.placed} vehicle={vehicle} stops={s.shipment.stops} animate className="absolute inset-0 size-full p-4" />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-[12px] text-faint">Not packed yet · opens and packs</div>
          )}
          <span className="absolute left-3 top-3 rounded-md border border-line bg-black/40 px-1.5 py-0.5 font-mono text-[10.5px] text-muted backdrop-blur">
            {vehicle.short}
          </span>
          {saved.plan && (
            <span className="absolute bottom-3 right-3 font-mono text-[20px] font-light leading-none tracking-tight text-fg tnum">
              {(s.utilisation * 100).toFixed(1)}
              <span className="ml-0.5 text-[12px] text-muted">%</span>
            </span>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[14px] tracking-tight">{saved.base.ref}</span>
            {saved.sample && <span className="rounded-full border border-line px-1.5 py-px text-[10px] text-faint">Sample</span>}
            <span className="ml-auto text-[11px] text-faint">{ago(saved.updatedAt, now)}</span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="size-1.5 rounded-full border border-white/50" />
              {saved.base.origin}
            </span>
            {s.shipment.stops.map((stop) => (
              <span key={stop.city} className="flex items-center gap-2">
                <span className="h-px w-3 bg-white/20" />
                <span className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full" style={{ background: stop.color }} />
                  {stop.city}
                </span>
              </span>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-3 whitespace-nowrap font-mono text-[11px] text-muted tnum">
            <span>{fmtInt(s.units)} units</span>
            <span className="text-faint">·</span>
            <span>{fmtKg(s.weight)}</span>
            <span className="ml-auto flex min-w-0 items-center gap-1.5 font-sans text-faint">
              {saved.base.ai ? <Sparkles className="size-3 shrink-0 text-accent" /> : <Icon className="size-3 shrink-0" />}
              <span className="truncate">{saved.base.source}</span>
            </span>
          </div>

          {(s.overflow > 0 || s.toReview > 0 || saved.rules.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {s.overflow > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-bad/10 px-2 py-0.5 text-bad">
                  <AlertTriangle className="size-3" /> {s.overflow} don&apos;t fit
                </span>
              )}
              {s.toReview > 0 && <span className="rounded-full bg-accent/12 px-2 py-0.5 text-accent">{s.toReview} to review</span>}
              {saved.rules.length > 0 && (
                <span className="rounded-full border border-line px-2 py-0.5 text-muted">
                  {saved.rules.length} rule{saved.rules.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
          )}
        </div>
      </Link>

      <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button
          onClick={() => duplicatePlan(saved.id)}
          disabled={full}
          title={full ? `The demo workspace holds ${LIMITS.plans} shipments` : "Duplicate"}
          aria-label={`Duplicate ${saved.base.ref}`}
          className="grid size-7 place-items-center rounded-md border border-line bg-black/50 text-muted backdrop-blur transition-colors hover:text-fg disabled:opacity-40"
        >
          <Copy className="size-3.5" />
        </button>
        <button
          onClick={onDelete}
          title="Delete"
          aria-label={`Delete ${saved.base.ref}`}
          className="grid size-7 place-items-center rounded-md border border-line bg-black/50 text-muted backdrop-blur transition-colors hover:text-bad"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function NewCard({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="group flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong p-6 text-center transition-all hover:border-accent/50 hover:bg-accent/[0.03] disabled:pointer-events-none disabled:opacity-40"
    >
      <span className="grid size-11 place-items-center rounded-full bg-gradient-to-b from-white/10 to-white/[0.02] ring-1 ring-white/10 transition-colors group-hover:text-accent">
        <FileUp className="size-5" />
      </span>
      <span className="mt-3 text-[13.5px]">Plan a new load</span>
      <span className="mt-1 text-[12px] text-faint">From a PDF, spreadsheet, photo or pasted email</span>
    </button>
  );
}

type Deleted = { plan: SavedPlan; index: number };

export function ShipmentsPage() {
  const plans = useWorkspace((s) => s.plans);
  const usage = useWorkspace((s) => s.usage);
  const workspace = useWorkspace((s) => s.session?.workspace);
  const now = useNow();
  const [query, setQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const full = plans.length >= LIMITS.plans;

  useEffect(() => {
    if (!deleted) return;
    const id = setTimeout(() => setDeleted(null), 6000);
    return () => clearTimeout(id);
  }, [deleted]);

  const sorted = useMemo(() => [...plans].sort((a, b) => b.updatedAt - a.updatedAt), [plans]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((p) =>
      [p.base.ref, p.base.origin, p.base.source, ...p.base.stops.map((s) => s.city), ...p.base.items.map((i) => i.name)].some((t) => t.toLowerCase().includes(q)),
    );
  }, [sorted, query]);

  const packed = plans.filter((p) => p.plan);
  const fill = packed.length ? packed.reduce((s, p) => s + p.plan!.utilisation, 0) / packed.length : 0;
  const units = plans.reduce((s, p) => s + summarise(p).loaded, 0);

  const remove = (plan: SavedPlan) => {
    setDeleted({ plan, index: plans.indexOf(plan) });
    useWorkspace.getState().deletePlan(plan.id);
  };

  return (
    <Page
      title="Shipments"
      detail={
        <>
          {workspace} · saved in this browser
        </>
      }
      actions={
        <>
          <label className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ref, city or item"
              className="h-9 w-60 rounded-lg border border-line-strong bg-black/30 pl-8 pr-3 text-[13px] outline-none placeholder:text-faint focus:border-accent/40"
            />
          </label>
          <button
            onClick={() => setImporting(true)}
            disabled={full}
            title={full ? `The demo workspace holds ${LIMITS.plans} shipments. Delete one to make room.` : undefined}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-fg shadow-[0_0_24px_-6px] shadow-accent/70 transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
          >
            <Plus className="size-4" /> New shipment
          </button>
        </>
      }
    >
      <div className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
        <Stat label="Saved shipments" value={String(plans.length)} detail={`/ ${LIMITS.plans}`} />
        <Stat label="Average fill" value={packed.length ? fmtPct(fill) : "—"} />
        <Stat label="Units loaded" value={fmtInt(units)} />
        <Stat label="Packing runs" value={fmtInt(usedThisMonth(usage, "pack", now))} detail="this month" />
      </div>

      {shown.length === 0 && query ? (
        <div className="rounded-2xl border border-line py-14 text-center text-[13px] text-muted">
          Nothing matches “{query}”.{" "}
          <button onClick={() => setQuery("")} className="text-accent underline-offset-4 hover:underline">
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <ShipmentCard key={p.id} saved={p} now={now} onDelete={() => remove(p)} />
          ))}
          {!query && <NewCard onClick={() => setImporting(true)} disabled={full} />}
        </div>
      )}

      {deleted && (
        <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
          <div className="panel flex animate-rise items-center gap-3 !rounded-full py-1.5 pl-4 pr-1.5 text-[12.5px]">
            Deleted <span className="font-mono">{deleted.plan.base.ref}</span>
            <button
              onClick={() => {
                useWorkspace.getState().restorePlan(deleted.plan, deleted.index);
                setDeleted(null);
              }}
              className="flex h-7 items-center gap-1.5 rounded-full bg-white/[0.07] px-3 text-fg transition-colors hover:bg-white/[0.12]"
            >
              <Undo2 className="size-3.5" /> Undo
            </button>
          </div>
        </div>
      )}

      <NewShipmentDialog open={importing} onClose={() => setImporting(false)} />
    </Page>
  );
}
