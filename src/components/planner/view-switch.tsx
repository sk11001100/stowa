"use client";

import { usePlanner, type View } from "@/lib/store";
import { cn } from "@/lib/utils";

const views: { id: View; label: string; key: string }[] = [
  { id: "iso", label: "3D", key: "1" },
  { id: "top", label: "Top", key: "2" },
  { id: "side", label: "Side", key: "3" },
  { id: "doors", label: "Doors", key: "4" },
];

// Placed clear of the manifest panel by default; pages without it pass their own offset.
export function ViewSwitch({ offset = "lg:left-[375px]" }: { offset?: string }) {
  const view = usePlanner((s) => s.view);
  const setView = usePlanner((s) => s.setView);

  return (
    <div className={cn("panel absolute left-3 top-3 z-10 flex animate-rise gap-0.5 !rounded-xl p-1 [animation-delay:160ms]", offset)}>
      {views.map((v) => (
        <button
          key={v.id}
          onClick={() => setView(v.id)}
          title={`${v.label} view (${v.key})`}
          className={cn(
            "rounded-lg px-3 py-1.5 text-[12px] transition-colors",
            view === v.id ? "bg-white/10 text-fg" : "text-muted hover:text-fg",
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

export const viewKeys = Object.fromEntries(views.map((v) => [v.key, v.id])) as Record<string, View>;
