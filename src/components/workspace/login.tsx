"use client";

import { ArrowRight, Boxes, Loader2, MousePointer2, ScanText, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { countUnits, vehicles } from "@/lib/data";
import { useWorkspaceReady } from "@/lib/hooks";
import { sampleWorkspace } from "@/lib/seed";
import { takeHeldShare } from "@/lib/share";
import { cn } from "@/lib/utils";
import { saveShared, useWorkspace, type SavedPlan, type UsageEvent } from "@/lib/workspace";
import { Logo } from "../planner/rail";
import { IsoLoad } from "./iso-load";
import { Splash } from "./shell";

type Sample = { plans: SavedPlan[]; usage: UsageEvent[] };

const DEMO = { name: "Dana Mercer", email: "dana@northwind-freight.example", workspace: "Northwind Freight" };

const points = [
  { icon: ScanText, text: "Reads PDF, Excel and photographed packing lists on your device" },
  { icon: Boxes, text: "Packs by drop order, weight, stacking and handling rules" },
  { icon: MousePointer2, text: "Drag, lock and re-pack in 3D, then share the load sheet" },
];

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-[11.5px] text-muted">{label}</span>
      <input
        {...props}
        className="mt-1.5 h-10 w-full rounded-lg border border-line-strong bg-black/30 px-3 text-[13.5px] outline-none transition-colors placeholder:text-faint focus:border-accent/50"
      />
    </label>
  );
}

function Showcase({ sample }: { sample: Sample | null }) {
  const hero = sample?.plans[0];
  const vehicle = vehicles.find((v) => v.id === hero?.vehicleId) ?? vehicles[2];

  return (
    <div className="relative hidden overflow-hidden border-l border-line lg:block">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_45%,#18202c_0%,#0b0d11_60%,#08090b_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgb(255_255_255/0.025)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.025)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black,transparent)]" />

      <div className="relative flex h-full flex-col justify-center px-[8%]">
        <div className="relative aspect-[16/10] w-full">
          {hero?.plan && (
            <IsoLoad placed={hero.plan.placed} vehicle={vehicle} stops={hero.base.stops} animate className="absolute inset-0 size-full drop-shadow-[0_40px_60px_rgb(0_0_0/0.6)]" />
          )}
          {hero?.plan && (
            <div className="panel absolute right-[4%] top-[6%] animate-rise px-3.5 py-2.5 [animation-delay:900ms]">
              <div className="text-[10px] uppercase tracking-[0.14em] text-faint">Fill</div>
              <div className="font-mono text-[26px] font-light leading-tight tracking-tight tnum">
                {(hero.plan.utilisation * 100).toFixed(1)}
                <span className="text-[13px] text-muted">%</span>
              </div>
              <div className="mt-0.5 font-mono text-[10.5px] text-muted">
                {countUnits(hero.base.items)} units · {vehicle.short}
              </div>
            </div>
          )}
          {hero && (
            <div className="absolute bottom-[4%] left-[2%] flex animate-rise gap-1.5 [animation-delay:1100ms]">
              {hero.base.stops.map((s) => (
                <span key={s.id} className="panel flex items-center gap-1.5 !rounded-full px-2.5 py-1 text-[11.5px]">
                  <span className="font-mono text-[10px] text-faint">{s.id}</span>
                  <span className="size-1.5 rounded-full" style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }} />
                  {s.city}
                </span>
              ))}
            </div>
          )}
        </div>

        <ul className="mt-10 grid max-w-[560px] gap-3">
          {points.map((p, i) => (
            <li key={p.text} className="flex animate-rise items-center gap-3 text-[13px] text-muted" style={{ animationDelay: `${300 + i * 120}ms` }}>
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/[0.04] ring-1 ring-line">
                <p.icon className="size-3.5 text-accent" />
              </span>
              {p.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function LoginScreen() {
  const ready = useWorkspaceReady();
  const signedIn = useWorkspace((s) => !!s.session);
  const saved = useWorkspace((s) => s.plans.length);
  const router = useRouter();
  const [sample, setSample] = useState<Sample | null>(null);
  const pending = useRef<Promise<Sample> | null>(null);
  const [busy, setBusy] = useState<"demo" | "own" | null>(null);
  const [own, setOwn] = useState({ name: "", email: "", workspace: "" });
  const [withSamples, setWithSamples] = useState(true);

  // The sample shipments are packed while the visitor reads the page, so signing in is instant.
  useEffect(() => {
    pending.current = sampleWorkspace(Date.now());
    pending.current.then(setSample);
  }, []);

  useEffect(() => {
    if (ready && signedIn && !busy) router.replace("/app");
  }, [ready, signedIn, busy, router]);

  if (!ready || (signedIn && !busy)) return <Splash />;

  const enter = async (kind: "demo" | "own") => {
    setBusy(kind);
    const profile = kind === "demo" ? DEMO : { name: own.name.trim(), email: own.email.trim(), workspace: own.workspace.trim() || `${own.name.trim().split(" ")[0]}'s workspace` };
    const seed = kind === "demo" || withSamples ? await pending.current! : undefined;
    useWorkspace.getState().signIn(profile, seed);
    // Arriving from a share link, the shared plan is saved and opened.
    const shared = await takeHeldShare();
    const id = shared && saveShared(shared);
    router.replace(id ? `/app/plan/${id}` : "/app");
  };

  const canCreate = own.name.trim().length > 1 && /\S+@\S+\.\S+/.test(own.email);

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(440px,1fr)_1.35fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-b from-accent/25 to-accent/5 ring-1 ring-accent/30">
            <Logo className="size-[18px] text-accent" />
          </span>
          <span className="text-[15px] font-medium tracking-tight">Stowa</span>
        </div>

        <div className="mx-auto my-auto w-full max-w-[380px] py-12">
          <h1 className="animate-rise text-[28px] font-medium leading-tight tracking-tight">Plan your next load</h1>
          <p className="mt-2 animate-rise text-[13.5px] leading-relaxed text-muted [animation-delay:60ms]">
            Turn a packing list into a 3D container plan your warehouse team can load from.
          </p>

          <button
            onClick={() => enter("demo")}
            disabled={!!busy}
            className="group mt-8 flex w-full animate-rise items-center gap-3 rounded-xl border border-accent/40 bg-accent/[0.08] p-3.5 text-left shadow-[inset_0_0_30px_-12px] shadow-accent/50 transition hover:border-accent/70 hover:bg-accent/[0.12] disabled:opacity-60 [animation-delay:120ms]"
          >
            <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-[#5cc8ff] to-[#a78bfa] text-[12px] font-semibold text-black/80">DM</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px]">Enter the demo workspace</span>
              <span className="block truncate text-[11.5px] text-muted">
                {saved ? `${saved} saved shipments waiting` : `${DEMO.workspace} · four sample shipments`}
              </span>
            </span>
            {busy === "demo" ? (
              <Loader2 className="size-4 animate-spin text-accent" />
            ) : (
              <ArrowRight className="size-4 text-accent transition-transform group-hover:translate-x-0.5" />
            )}
          </button>

          <div className="my-7 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-faint">
            <span className="h-px flex-1 bg-line" /> or set up your own <span className="h-px flex-1 bg-line" />
          </div>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (canCreate && !busy) enter("own");
            }}
          >
            <Field label="Your name" value={own.name} onChange={(e) => setOwn({ ...own, name: e.target.value })} placeholder="Alex Novak" autoComplete="name" />
            <Field label="Work email" type="email" value={own.email} onChange={(e) => setOwn({ ...own, email: e.target.value })} placeholder="alex@company.com" autoComplete="email" />
            <Field label="Workspace" value={own.workspace} onChange={(e) => setOwn({ ...own, workspace: e.target.value })} placeholder="Company or team name" />
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-[12px] text-muted">
              <input type="checkbox" checked={withSamples} onChange={(e) => setWithSamples(e.target.checked)} className="size-3.5 accent-[#f5b544]" />
              Start with the sample shipments
            </label>
            <button
              type="submit"
              disabled={!canCreate || !!busy}
              className={cn(
                "flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-[13.5px] font-medium transition",
                canCreate ? "bg-fg text-bg hover:bg-white" : "bg-white/[0.06] text-faint",
              )}
            >
              {busy === "own" ? <Loader2 className="size-4 animate-spin" /> : "Create workspace"}
            </button>
          </form>

          <p className="mt-6 flex items-start gap-2 text-[11.5px] leading-relaxed text-faint">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-ok" />
            Demo mode: the workspace is kept in this browser and nothing is sent to a server. Clearing site data removes it.
          </p>
        </div>
      </div>

      <Showcase sample={sample} />
    </div>
  );
}
