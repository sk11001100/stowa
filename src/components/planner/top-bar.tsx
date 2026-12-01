"use client";

import { ChevronRight, FileUp } from "lucide-react";
import Link from "next/link";
import { useNow } from "@/lib/hooks";
import { usePlanner } from "@/lib/store";
import { ago, useWorkspace } from "@/lib/workspace";
import { ExportButton } from "./export-button";
import { ShareButton } from "./share-button";

function SaveState() {
  const packing = usePlanner((s) => s.packing);
  const updatedAt = useWorkspace((s) => s.plans.find((p) => p.id === s.lastOpened)?.updatedAt);
  const now = useNow(15_000);
  if (!updatedAt) return null;

  return (
    <span className="ml-1 hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted lg:flex">
      <span className={packing ? "size-1.5 animate-pulse-soft rounded-full bg-accent" : "size-1.5 rounded-full bg-ok"} />
      {packing ? "Packing…" : `Saved · ${ago(updatedAt, Math.max(now, updatedAt))}`}
    </span>
  );
}

export function TopBar() {
  const shipment = usePlanner((s) => s.shipment);
  const setImporting = usePlanner((s) => s.setImporting);
  const workspace = useWorkspace((s) => s.session?.workspace);
  const stops = shipment.stops;

  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-black/20 px-3 sm:gap-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px]">
        <Link href="/app" className="hidden text-muted transition-colors hover:text-fg sm:inline">
          Shipments
        </Link>
        <ChevronRight className="hidden size-3.5 text-faint sm:block" />
        <span className="truncate font-mono text-fg">{shipment.ref}</span>
      </div>

      <div className="hidden h-5 w-px bg-line md:block" />

      <ol className="hidden items-center gap-2 text-[13px] md:flex">
        <li className="flex items-center gap-1.5 text-muted">
          <span className="size-1.5 rounded-full border border-white/50" />
          {shipment.origin}
        </li>
        {stops.map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            <span className="h-px w-5 bg-gradient-to-r from-white/10 to-white/30" />
            <span className="flex items-center gap-1.5 text-fg">
              <span className="size-1.5 rounded-full" style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }} />
              {s.city}
            </span>
          </li>
        ))}
      </ol>

      <SaveState />

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => setImporting(true)}
          aria-label="New from list"
          className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong px-2.5 text-[13px] text-fg transition-colors hover:bg-white/5 sm:px-3"
        >
          <FileUp className="size-3.5" />
          <span className="hidden sm:inline">New from list</span>
        </button>
        <ShareButton />
        <ExportButton by={workspace} />
      </div>
    </header>
  );
}
