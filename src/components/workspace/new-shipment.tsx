"use client";

import { useRouter } from "next/navigation";
import type { Shipment } from "@/lib/data";
import { useWorkspace } from "@/lib/workspace";
import { ImportDialog } from "../import/import-dialog";

// Importing a packing list always starts a new saved shipment and opens it in the planner.
export function NewShipmentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();

  const load = (shipment: Shipment) => {
    const { createPlan, track } = useWorkspace.getState();
    const id = createPlan(shipment);
    track("import");
    if (shipment.ai) track("ai");
    onClose();
    router.push(`/app/plan/${id}`);
  };

  return <ImportDialog open={open} onClose={onClose} onLoad={load} />;
}
