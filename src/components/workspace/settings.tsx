"use client";

import { Download, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { vehicles } from "@/lib/data";
import { useWorkspace } from "@/lib/workspace";
import { Page } from "./shell";

function Card({ title, detail, children }: { title: string; detail?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 border-b border-line py-7 first:pt-0 last:border-b-0 md:grid-cols-[260px_1fr]">
      <div>
        <h2 className="text-[13.5px] font-medium tracking-tight">{title}</h2>
        {detail && <p className="mt-1 text-[12px] leading-relaxed text-faint">{detail}</p>}
      </div>
      <div className="max-w-[460px] space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, value, onSave, type = "text" }: { label: string; value: string; onSave: (v: string) => void; type?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const v = draft.trim();
    if (v && v !== value) onSave(v);
    else setDraft(value);
  };
  return (
    <label className="block">
      <span className="text-[11.5px] text-muted">{label}</span>
      <input
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="mt-1.5 h-10 w-full rounded-lg border border-line-strong bg-black/30 px-3 text-[13.5px] outline-none transition-colors focus:border-accent/50"
      />
    </label>
  );
}

export function SettingsPage() {
  const session = useWorkspace((s) => s.session);
  const updateProfile = useWorkspace((s) => s.updateProfile);
  const defaultVehicle = useWorkspace((s) => s.defaultVehicle);
  const setDefaultVehicle = useWorkspace((s) => s.setDefaultVehicle);
  const plans = useWorkspace((s) => s.plans.length);
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [size, setSize] = useState(0);

  useEffect(() => {
    try {
      setSize(localStorage.getItem("stowa-workspace")?.length ?? 0);
    } catch {
      setSize(0);
    }
  }, [plans]);

  const exportData = () => {
    const { session, plans, usage, defaultVehicle } = useWorkspace.getState();
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), session, defaultVehicle, plans, usage }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `stowa-${session?.workspace.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "workspace"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!session) return null;

  return (
    <Page title="Settings" detail={session.workspace}>
      <Card title="Profile" detail="Who is signed in to this workspace.">
        <Field label="Name" value={session.name} onSave={(name) => updateProfile({ name })} />
        <Field label="Email" type="email" value={session.email} onSave={(email) => updateProfile({ email })} />
      </Card>

      <Card title="Workspace">
        <Field label="Workspace name" value={session.workspace} onSave={(workspace) => updateProfile({ workspace })} />
        <label className="block">
          <span className="text-[11.5px] text-muted">Default equipment for new shipments</span>
          <select
            value={defaultVehicle}
            onChange={(e) => setDefaultVehicle(e.target.value as typeof defaultVehicle)}
            className="mt-1.5 h-10 w-full rounded-lg border border-line-strong bg-[#0d0f12] px-3 text-[13.5px] outline-none focus:border-accent/50"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.l}×{v.w}×{v.h} m
              </option>
            ))}
          </select>
        </label>
      </Card>

      <Card title="Data" detail="Everything is stored in this browser. Export it to keep a copy or move it elsewhere.">
        <div className="flex items-center justify-between rounded-xl border border-line px-3.5 py-3 text-[12.5px]">
          <span className="text-muted">
            {plans} shipment{plans === 1 ? "" : "s"} · <span className="font-mono tnum">{(size / 1024).toFixed(0)} KB</span> in browser storage
          </span>
          <button onClick={exportData} className="flex h-8 items-center gap-1.5 rounded-lg border border-line-strong px-3 transition-colors hover:bg-white/5">
            <Download className="size-3.5" /> Export JSON
          </button>
        </div>

        <div className="rounded-xl border border-bad/25 bg-bad/[0.04] px-3.5 py-3 text-[12.5px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted">Delete every shipment and sign out. The next sign-in starts fresh.</span>
            {!confirming ? (
              <button onClick={() => setConfirming(true)} className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-bad/40 px-3 text-bad transition-colors hover:bg-bad/10">
                <RotateCcw className="size-3.5" /> Reset
              </button>
            ) : (
              <span className="flex shrink-0 gap-1.5">
                <button onClick={() => setConfirming(false)} className="h-8 rounded-lg border border-line-strong px-3 transition-colors hover:bg-white/5">
                  Cancel
                </button>
                <button
                  onClick={() => {
                    useWorkspace.getState().reset();
                    router.replace("/login");
                  }}
                  className="h-8 rounded-lg bg-bad px-3 font-medium text-black/80 transition hover:brightness-110"
                >
                  Delete all
                </button>
              </span>
            )}
          </div>
        </div>
      </Card>
    </Page>
  );
}
