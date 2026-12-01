"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { vehicles } from "@/lib/data";
import { cn, fmtInt, fmtPct } from "@/lib/utils";
import { summarise, useWorkspace } from "@/lib/workspace";
import { IsoLoad } from "./iso-load";
import { Page } from "./shell";

export function FleetPage() {
  const plans = useWorkspace((s) => s.plans);
  const defaultVehicle = useWorkspace((s) => s.defaultVehicle);
  const setDefaultVehicle = useWorkspace((s) => s.setDefaultVehicle);

  const byVehicle = useMemo(
    () =>
      vehicles.map((v) => {
        const own = plans.filter((p) => p.vehicleId === v.id).sort((a, b) => b.updatedAt - a.updatedAt);
        const packed = own.filter((p) => p.plan);
        const latest = packed[0];
        return {
          v,
          count: own.length,
          fill: packed.length ? packed.reduce((s, p) => s + p.plan!.utilisation, 0) / packed.length : null,
          latest: latest && { id: latest.id, ref: latest.base.ref, placed: latest.plan!.placed, stops: summarise(latest).shipment.stops },
        };
      }),
    [plans],
  );

  return (
    <Page title="Fleet" detail="Equipment the planner packs into. New shipments start in the default one.">
      <div className="grid gap-4 md:grid-cols-2">
        {byVehicle.map(({ v, count, fill, latest }) => {
          const isDefault = v.id === defaultVehicle;
          return (
            <div key={v.id} className={cn("overflow-hidden rounded-2xl border bg-white/[0.015]", isDefault ? "border-accent/35" : "border-line")}>
              <div className="relative aspect-[16/7] border-b border-line bg-[radial-gradient(ellipse_70%_70%_at_55%_50%,#161a22_0%,#0b0d10_100%)]">
                <IsoLoad placed={latest?.placed ?? []} vehicle={v} stops={latest?.stops ?? []} className="absolute inset-0 size-full p-4" />
                {latest && (
                  <Link
                    href={`/app/plan/${latest.id}`}
                    className="absolute bottom-3 left-3 rounded-md border border-line bg-black/40 px-1.5 py-0.5 font-mono text-[10.5px] text-muted backdrop-blur transition-colors hover:text-fg"
                  >
                    Latest · {latest.ref}
                  </Link>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2">
                  <span className="text-[14.5px] font-medium tracking-tight">{v.name}</span>
                  <span className="font-mono text-[11px] text-faint">{v.short}</span>
                  <span className="ml-auto text-[11.5px] text-faint">
                    {count} shipment{count === 1 ? "" : "s"}
                  </span>
                  {isDefault ? (
                    <span className="flex h-8 items-center gap-1.5 rounded-lg bg-accent/12 px-3 text-[12px] text-accent">
                      <Check className="size-3.5" /> Default
                    </span>
                  ) : (
                    <button
                      onClick={() => setDefaultVehicle(v.id)}
                      className="h-8 rounded-lg border border-line-strong px-3 text-[12px] transition-colors hover:bg-white/5"
                    >
                      Make default
                    </button>
                  )}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 font-mono text-[12px] tnum sm:grid-cols-4">
                    {[
                      ["Inside", `${v.l}×${v.w}×${v.h} m`],
                      ["Volume", `${(v.l * v.w * v.h).toFixed(1)} m³`],
                      ["Payload", `${fmtInt(v.payload)} kg`],
                      ["Avg fill", fill === null ? "—" : fmtPct(fill)],
                    ].map(([k, val]) => (
                      <div key={k} className="min-w-0">
                        <dt className="font-sans text-[10px] uppercase tracking-[0.12em] text-faint">{k}</dt>
                        <dd className="mt-0.5 whitespace-nowrap">{val}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            </div>
          );
        })}
      </div>
    </Page>
  );
}
