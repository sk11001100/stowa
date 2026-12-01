"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { countUnits } from "@/lib/data";
import { usePlanner } from "@/lib/store";
import { NewShipmentDialog } from "../workspace/new-shipment";
import { Dock } from "./dock";
import { ManifestPanel } from "./manifest-panel";
import { PlanPanel } from "./plan-panel";
import { Logo } from "./rail";
import { TopBar } from "./top-bar";
import { ViewSwitch, viewKeys } from "./view-switch";

export const LoadScene = dynamic(() => import("../scene/load-scene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center">
      <Logo className="size-8 animate-pulse-soft text-accent/60" />
    </div>
  ),
});

const STEP_MS = 36;

function PackingBadge() {
  const packing = usePlanner((s) => s.packing);
  const units = usePlanner((s) => countUnits(s.shipment.items));
  if (!packing) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center">
      <div className="panel flex animate-rise items-center gap-2.5 !rounded-full py-1.5 pl-2 pr-3.5 text-[12px] text-muted">
        <Logo className="size-4 animate-pulse-soft text-accent" />
        Packing <span className="font-mono text-fg tnum">{units}</span> units…
      </div>
    </div>
  );
}

// Below the large breakpoint the side panels are hidden; this keeps the headline numbers in view.
export function CompactSummary({ hint = "Full manifest on a wider screen" }: { hint?: string }) {
  const plan = usePlanner((s) => s.plan);
  const packing = usePlanner((s) => s.packing);
  const units = usePlanner((s) => countUnits(s.shipment.items));
  if (packing) return null;

  return (
    <div className="panel pointer-events-none absolute right-3 top-3 z-10 animate-rise px-3 py-2 text-right lg:hidden">
      <div className="font-mono text-[20px] font-light leading-none tracking-tight tnum">
        {(plan.utilisation * 100).toFixed(1)}
        <span className="text-[11px] text-muted">%</span>
      </div>
      <div className="mt-1 font-mono text-[10.5px] text-muted tnum">
        {plan.placed.length} / {units} units
      </div>
      <div className="mt-1 text-[10px] text-faint">{hint}</div>
    </div>
  );
}

// Steps the loading sequence while it plays, and the keyboard shortcuts: space plays, 1-4 switch views.
export function usePlayback() {
  const playing = usePlanner((s) => s.playing);
  const advance = usePlanner((s) => s.advance);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(advance, STEP_MS);
    return () => clearInterval(id);
  }, [playing, advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const { togglePlay, setView, importing } = usePlanner.getState();
      if (importing) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (viewKeys[e.key]) {
        setView(viewKeys[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function Planner() {
  const importing = usePlanner((s) => s.importing);
  const setImporting = usePlanner((s) => s.setImporting);
  usePlayback();

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <TopBar />
      <main className="relative flex-1 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_55%_45%,#161a22_0%,#0c0e12_55%,#08090b_100%)]" />
        <LoadScene />
        <PackingBadge />
        <CompactSummary />
        <ManifestPanel />
        <ViewSwitch />
        <PlanPanel />
        <Dock />
      </main>
      <NewShipmentDialog open={importing} onClose={() => setImporting(false)} />
    </div>
  );
}
