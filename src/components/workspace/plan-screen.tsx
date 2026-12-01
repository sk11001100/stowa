"use client";

import { ArrowLeft, PackageX } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePlanner } from "@/lib/store";
import { useWorkspace, vehicleOf } from "@/lib/workspace";
import { Planner } from "../planner/planner";

const SAVE_MS = 400;

function save(id: string) {
  const s = usePlanner.getState();
  // Mid-pack there is no plan to keep; the shipment is saved unpacked and packed again on opening.
  const plan = s.packing ? { plan: null, locked: [] } : { plan: s.plan, locked: s.locked };
  useWorkspace.getState().savePlan(id, { base: s.base, rules: s.rules, vehicleId: s.vehicle.id, ...plan });
}

// Opens a saved shipment in the planner and saves every change to it.
export function PlanScreen({ id }: { id: string }) {
  const exists = useWorkspace((s) => s.plans.some((p) => p.id === id));
  // The planner renders once this shipment is in it, never with the one opened before.
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    const saved = useWorkspace.getState().plans.find((p) => p.id === id);
    if (!saved) return;
    useWorkspace.getState().opened(id);
    usePlanner.getState().open({ base: saved.base, rules: saved.rules, vehicle: vehicleOf(saved), plan: saved.plan, locked: saved.locked });
    setShown(id);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      save(id);
    };
    const stop = usePlanner.subscribe((s, prev) => {
      const changed = s.base !== prev.base || s.rules !== prev.rules || s.vehicle !== prev.vehicle || s.plan !== prev.plan || s.locked !== prev.locked;
      // A pack in progress is saved when it finishes.
      if (!changed || s.packing) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, SAVE_MS);
    });
    return () => {
      stop();
      if (timer) {
        clearTimeout(timer);
        flush();
      } else if (usePlanner.getState().packing) {
        save(id);
      }
    };
  }, [id, exists]);

  if (!exists) {
    return (
      <div className="grid min-w-0 flex-1 place-items-center p-6">
        <div className="max-w-sm text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-white/[0.04] ring-1 ring-line">
            <PackageX className="size-5 text-muted" />
          </span>
          <h1 className="mt-4 text-[17px] font-medium tracking-tight">This shipment isn&apos;t in your workspace</h1>
          <p className="mt-1.5 text-[13px] text-muted">It may have been deleted, or the link was saved in another browser.</p>
          <Link
            href="/app"
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3.5 text-[13px] transition-colors hover:bg-white/5"
          >
            <ArrowLeft className="size-3.5" /> All shipments
          </Link>
        </div>
      </div>
    );
  }

  return shown === id ? <Planner /> : <div className="min-w-0 flex-1" />;
}
