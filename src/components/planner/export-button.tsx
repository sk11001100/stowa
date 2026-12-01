"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { loadSheet, sheetName } from "@/lib/load-sheet";
import { usePlanner } from "@/lib/store";

// Makes the PDF load sheet in the browser and downloads it.
export function ExportButton({ by }: { by?: string }) {
  const packing = usePlanner((s) => s.packing);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const { shipment, rules, vehicle, plan, locked } = usePlanner.getState();
      const bytes = await loadSheet({ shipment, rules, vehicle, plan, locked, by, at: Date.now() });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = sheetName(shipment.ref);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={run}
      disabled={packing || busy}
      aria-label="Export load sheet"
      title={failed ? "The load sheet couldn't be made. Try again." : "Download the load sheet as a PDF"}
      className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-2.5 text-[13px] font-medium text-accent-fg shadow-[0_0_24px_-6px] shadow-accent/70 transition hover:brightness-110 disabled:opacity-60 disabled:shadow-none sm:px-3"
    >
      {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
      <span className="hidden sm:inline">{busy ? "Preparing PDF…" : failed ? "Try again" : "Export load sheet"}</span>
    </button>
  );
}
