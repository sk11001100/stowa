"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Cpu, Lock, RefreshCw, X } from "lucide-react";
import { useMemo } from "react";
import { countUnits, vehicles } from "@/lib/data";
import { violations } from "@/lib/packer";
import { ruleLabel } from "@/lib/rules";
import { findStop, usePlanner } from "@/lib/store";
import { cn, fmtInt, fmtKg, fmtM, fmtPct } from "@/lib/utils";

export function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4 last:border-b-0">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Meter({ value, max, label, detail }: { value: number; max: number; label: string; detail: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="text-muted">{label}</span>
        <span className="font-mono tnum text-fg">{detail}</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-white/60 transition-[width] duration-700 ease-out"
          style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  );
}

function VehiclePicker() {
  const current = usePlanner((s) => s.vehicle.id);
  const setVehicle = usePlanner((s) => s.setVehicle);
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {vehicles.map((v) => (
        <button
          key={v.id}
          onClick={() => setVehicle(v.id)}
          className={cn(
            "rounded-xl border p-2.5 text-left transition-all",
            v.id === current
              ? "border-accent/50 bg-accent/[0.08] shadow-[inset_0_0_20px_-8px] shadow-accent/40"
              : "border-line hover:border-line-strong hover:bg-white/[0.03]",
          )}
        >
          <div className={cn("font-mono text-[13px]", v.id === current ? "text-accent" : "text-fg")}>{v.short}</div>
          <div className="mt-0.5 truncate text-[10.5px] text-faint">
            {v.l}×{v.w}×{v.h}
          </div>
        </button>
      ))}
    </div>
  );
}

export function Utilisation() {
  const plan = usePlanner((s) => s.plan);
  const v = usePlanner((s) => s.vehicle);
  const stops = usePlanner((s) => s.shipment.stops);
  const units = usePlanner((s) => countUnits(s.shipment.items));
  const capacity = v.l * v.w * v.h;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-end justify-between">
          <span className="font-mono text-[40px] font-light leading-none tracking-tight tnum">
            {(plan.utilisation * 100).toFixed(1)}
            <span className="ml-0.5 text-xl text-muted">%</span>
          </span>
          <span className="pb-1 font-mono text-[11px] text-muted tnum">
            {plan.volume.toFixed(1)} / {capacity.toFixed(1)} m³
          </span>
        </div>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
          {stops
            .slice()
            .reverse()
            .map((stop) => {
              const vol = plan.placed.filter((b) => b.stop === stop.id).reduce((s, b) => s + b.l * b.w * b.h, 0);
              return (
                <div
                  key={stop.id}
                  className="h-full transition-[width] duration-700 ease-out first:rounded-l-full"
                  style={{ width: `${(vol / capacity) * 100}%`, background: stop.color }}
                />
              );
            })}
        </div>
      </div>
      <Meter value={plan.weight} max={v.payload} label="Payload" detail={`${fmtKg(plan.weight)} / ${fmtInt(v.payload / 1000)} t`} />
      <Meter
        value={plan.placed.length}
        max={units}
        label="Units placed"
        detail={`${plan.placed.length} / ${units}`}
      />
      <Engine />
    </div>
  );
}

function Engine() {
  const plan = usePlanner((s) => s.plan);
  const packing = usePlanner((s) => s.packing);

  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 text-[11px]">
      <Cpu className={cn("size-3.5 shrink-0", packing ? "animate-pulse-soft text-accent" : "text-muted")} />
      {packing ? (
        <span className="text-muted">Comparing packing strategies…</span>
      ) : (
        <span className="min-w-0 truncate text-muted" title={`Winning strategy: ${plan.strategy}`}>
          Best of <span className="font-mono text-fg">{plan.tried}</span> strategies
          <span className="text-faint"> · </span>
          <span className="font-mono text-fg tnum">{plan.ms}</span> ms
          <span className="text-faint"> · all rules met</span>
        </span>
      )}
    </div>
  );
}

export function Balance() {
  const plan = usePlanner((s) => s.plan);
  const v = usePlanner((s) => s.vehicle);
  const step = usePlanner((s) => s.step);
  const stops = usePlanner((s) => s.shipment.stops);
  const long = plan.cogOffset.long * v.l;
  const lat = plan.cogOffset.lat * v.w;
  const ok = Math.abs(plan.cogOffset.long) < 0.1 && Math.abs(plan.cogOffset.lat) < 0.05;

  return (
    <div>
      <svg
        viewBox={`-0.1 -0.1 ${v.l + 0.2} ${v.w + 0.2}`}
        className="w-full"
        style={{ aspectRatio: `${v.l + 0.2} / ${v.w + 0.2}` }}
      >
        <rect x={0} y={0} width={v.l} height={v.w} rx={0.06} fill="rgb(255 255 255 / 0.025)" stroke="rgb(255 255 255 / 0.18)" strokeWidth={0.03} />
        {plan.placed.slice(0, step).map((b) => (
          <rect
            key={b.id}
            x={b.x + 0.02}
            y={b.z + 0.02}
            width={b.l - 0.04}
            height={b.w - 0.04}
            rx={0.03}
            fill={findStop(stops, b.stop).color}
            fillOpacity={0.22}
          />
        ))}
        <line x1={v.l / 2} y1={0} x2={v.l / 2} y2={v.w} stroke="rgb(255 255 255 / 0.25)" strokeWidth={0.02} strokeDasharray="0.08 0.08" />
        <line x1={0} y1={v.w / 2} x2={v.l} y2={v.w / 2} stroke="rgb(255 255 255 / 0.25)" strokeWidth={0.02} strokeDasharray="0.08 0.08" />
        <line x1={v.l} y1={0.05} x2={v.l} y2={v.w - 0.05} stroke="#f5b544" strokeWidth={0.07} strokeLinecap="round" />
        {plan.placed.length > 0 && (
          <g className="transition-transform duration-700" style={{ transform: `translate(${plan.cog.x}px, ${plan.cog.z}px)` }}>
            <circle r={0.32} fill="#f5b544" fillOpacity={0.15} />
            <circle r={0.14} fill="#f5b544" stroke="#08090b" strokeWidth={0.04} />
          </g>
        )}
      </svg>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-faint">
        <span>NOSE</span>
        <span className="text-accent/80">DOORS</span>
      </div>

      {plan.tried === 0 ? (
        <div className="mt-3 rounded-lg border border-line px-2.5 py-2 text-[12px] text-faint">Balance appears once packed</div>
      ) : (
        <div
          className={cn(
            "mt-3 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[12px]",
            ok ? "border-ok/20 bg-ok/[0.06]" : "border-accent/25 bg-accent/[0.07]",
          )}
        >
          {ok ? (
            <CheckCircle2 className="mt-px size-3.5 shrink-0 text-ok" />
          ) : (
            <AlertTriangle className="mt-px size-3.5 shrink-0 text-accent" />
          )}
          <div className="min-w-0">
            <div className={ok ? "text-ok" : "text-accent"}>{ok ? "Balanced load" : long < 0 ? "Nose-heavy" : "Door-heavy"}</div>
            <div className="mt-0.5 font-mono text-[10.5px] text-muted tnum">
              {fmtM(Math.abs(long))} m {long < 0 ? "toward nose" : "toward doors"} · {fmtM(Math.abs(lat))} m {lat < 0 ? "left" : "right"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Overflow() {
  const plan = usePlanner((s) => s.plan);
  const current = usePlanner((s) => s.vehicle.id);
  const setVehicle = usePlanner((s) => s.setVehicle);
  const items = usePlanner((s) => s.shipment.items);
  if (plan.unplaced.length === 0) return null;
  const total = plan.unplaced.reduce((s, u) => s + u.count, 0);
  const suggestion = vehicles.find((v) => v.id === (current === "40hc" ? "trailer" : "40hc"))!;

  return (
    <div className="mx-4 mt-4 animate-rise rounded-xl border border-bad/25 bg-bad/[0.06] p-3">
      <div className="flex items-center gap-2 text-[12px] font-medium text-bad">
        <AlertTriangle className="size-3.5" />
        {total} units didn&apos;t fit
      </div>
      <ul className="mt-2 space-y-1 text-[11.5px]">
        {plan.unplaced.map((u) => (
          <li key={u.sku} className="flex justify-between text-muted">
            <span className="truncate">
              {items.find((i) => i.sku === u.sku)?.name ?? u.sku}
              {u.reason === "payload" && <span className="text-faint"> · over payload</span>}
            </span>
            <span className="font-mono text-fg">×{u.count}</span>
          </li>
        ))}
      </ul>
      <button
        onClick={() => setVehicle(suggestion.id)}
        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line-strong py-1.5 text-[12px] text-fg transition-colors hover:bg-white/5"
      >
        Try {suggestion.name} <ArrowRight className="size-3.5" />
      </button>
    </div>
  );
}

// Typed rules in force, boxes fixed by hand, and anything a hand-placed box breaks.
function Rules() {
  const rules = usePlanner((s) => s.rules);
  const shipment = usePlanner((s) => s.shipment);
  const locked = usePlanner((s) => s.locked);
  const plan = usePlanner((s) => s.plan);
  const vehicle = usePlanner((s) => s.vehicle);
  const packing = usePlanner((s) => s.packing);
  const { removeRule, repack, unlockAll } = usePlanner.getState();
  const issues = useMemo(() => (locked.length && !packing ? violations(plan.placed, vehicle) : []), [locked.length, packing, plan.placed, vehicle]);
  const name = (message: string) => {
    const box = plan.placed.find((b) => message.startsWith(b.id));
    const item = box && shipment.items.find((i) => i.sku === box.sku);
    return item ? message.replace(box.id, `${item.name} #${box.unit + 1}`) : message;
  };

  return (
    <div className="space-y-2.5">
      {rules.length === 0 && locked.length === 0 && (
        <p className="text-[11.5px] leading-relaxed text-faint">
          Type a rule in the bar below, like “Max stack height 1.8 m”. Select a box to drag it or lock it in place.
        </p>
      )}
      {rules.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {rules.map((rule, i) => (
            <li key={i} className="flex animate-rise items-center gap-1.5 rounded-full border border-accent/30 bg-accent/[0.07] py-0.5 pl-2.5 pr-1 text-[11.5px] text-fg">
              {ruleLabel(rule, shipment)}
              <button onClick={() => removeRule(i)} aria-label="Remove rule" className="rounded-full p-0.5 text-faint transition-colors hover:bg-white/10 hover:text-fg">
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {locked.length > 0 && (
        <div className="rounded-lg border border-line p-2.5">
          <div className="flex items-center gap-1.5 text-[12px]">
            <Lock className="size-3.5 text-accent" />
            {locked.length} box{locked.length > 1 ? "es" : ""} locked in place
          </div>
          <div className="mt-2 flex gap-1.5">
            <button
              onClick={repack}
              disabled={packing}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent py-1.5 text-[11.5px] font-medium text-accent-fg transition hover:brightness-110 disabled:opacity-50"
            >
              <RefreshCw className={cn("size-3", packing && "animate-spin")} /> Re-pack around them
            </button>
            <button onClick={unlockAll} className="rounded-md border border-line-strong px-2.5 text-[11.5px] text-muted transition-colors hover:bg-white/5 hover:text-fg">
              Unlock all
            </button>
          </div>
          {issues.length > 0 && (
            <ul className="mt-2 space-y-1 text-[11px] text-bad">
              {issues.slice(0, 3).map((issue) => (
                <li key={issue} className="flex gap-1.5">
                  <AlertTriangle className="mt-px size-3 shrink-0" />
                  {name(issue)}
                </li>
              ))}
              {issues.length > 3 && <li className="pl-[18px] text-faint">and {issues.length - 3} more</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function Stops() {
  const plan = usePlanner((s) => s.plan);
  const stops = usePlanner((s) => s.shipment.stops);
  return (
    <ul className="space-y-2">
      {stops.map((stop) => {
        const boxes = plan.placed.filter((b) => b.stop === stop.id);
        return (
          <li key={stop.id} className="flex items-center gap-2.5 text-[12px]">
            <span className="grid size-5 place-items-center rounded-md font-mono text-[10px] text-black/80" style={{ background: stop.color }}>
              {stop.id}
            </span>
            <span className="text-fg">{stop.city}</span>
            <span className="ml-auto font-mono text-[11px] text-muted tnum">
              {boxes.length} u · {fmtKg(boxes.reduce((s, b) => s + b.kg, 0))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function PlanPanel() {
  const plan = usePlanner((s) => s.plan);
  return (
    <aside className="panel scroll-thin absolute bottom-3 right-3 top-3 z-10 hidden w-[300px] animate-rise overflow-y-auto [animation-delay:120ms] md:block">
      <Section title="Vehicle">
        <VehiclePicker />
      </Section>
      <Overflow />
      <Section title="Rules">
        <Rules />
      </Section>
      <Section title="Space" aside={<span className="font-mono text-[10.5px] text-faint">{fmtPct(plan.utilisation, 0)} used</span>}>
        <Utilisation />
      </Section>
      <Section title="Balance">
        <Balance />
      </Section>
      <Section title="Unload order">
        <Stops />
      </Section>
    </aside>
  );
}
