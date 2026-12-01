"use client";

import { ArrowLeft, Eye, LinkIcon, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWorkspaceReady } from "@/lib/hooks";
import { ruleLabel } from "@/lib/rules";
import { decodeShare, holdShare, type Shared } from "@/lib/share";
import { usePlanner } from "@/lib/store";
import { fmtPct } from "@/lib/utils";
import { LIMITS, ago, saveShared, useWorkspace } from "@/lib/workspace";
import { Logo } from "../logo";
import { Timeline } from "../planner/dock";
import { ExportButton } from "../planner/export-button";
import { Balance, Section, Stops, Utilisation } from "../planner/plan-panel";
import { CompactSummary, LoadScene, usePlayback } from "../planner/planner";
import { ViewSwitch } from "../planner/view-switch";
import { Splash } from "../workspace/shell";

// Signed in, the plan is saved straight away; otherwise it waits in this tab while the visitor signs in.
function SaveCopy({ shared }: { shared: Shared }) {
  const ready = useWorkspaceReady();
  const signedIn = useWorkspace((s) => !!s.session);
  const full = useWorkspace((s) => s.plans.length >= LIMITS.plans);
  const router = useRouter();

  const save = () => {
    if (!signedIn) {
      holdShare(location.hash.slice(1));
      router.push("/login");
      return;
    }
    const id = saveShared(shared);
    if (id) router.push(`/app/plan/${id}`);
  };

  return (
    <button
      onClick={save}
      disabled={!ready || (signedIn && full)}
      title={signedIn && full ? `Your workspace holds ${LIMITS.plans} shipments. Delete one to make room.` : undefined}
      className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong px-2.5 text-[13px] text-fg transition-colors hover:bg-white/5 disabled:opacity-50 sm:px-3"
    >
      <Plus className="size-3.5" />
      <span className="hidden sm:inline">{signedIn ? "Save a copy" : "Edit in Stowa"}</span>
    </button>
  );
}

function SharedPlanner({ shared }: { shared: Shared }) {
  const plan = usePlanner((s) => s.plan);
  const shipment = usePlanner((s) => s.shipment);
  const rules = usePlanner((s) => s.rules);
  usePlayback();

  return (
    <div className="flex h-dvh flex-col">
      <header className="relative z-20 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-black/20 px-3 sm:gap-4 sm:px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Stowa home">
          <Logo className="size-5 text-accent" />
          <span className="hidden text-[14px] font-medium tracking-tight sm:inline">Stowa</span>
        </Link>
        <div className="h-5 w-px bg-line" />
        <span className="truncate font-mono text-[13px]">{shipment.ref}</span>
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted md:flex">
          <Eye className="size-3" /> View only
        </span>
        {shared.from && (
          <span className="hidden min-w-0 truncate text-[12px] text-faint xl:inline">
            Shared by {shared.from.name} · {shared.from.workspace} · {ago(shared.at, Date.now())}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <SaveCopy shared={shared} />
          <ExportButton by={shared.from?.workspace} />
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_45%_45%,#161a22_0%,#0c0e12_55%,#08090b_100%)]" />
        <LoadScene />
        <ViewSwitch offset="" />
        <CompactSummary hint="Unload order on a wider screen" />

        <aside className="panel scroll-thin absolute bottom-3 right-3 top-3 z-10 hidden w-[300px] animate-rise overflow-y-auto [animation-delay:120ms] lg:block">
          <Section title="Unload order">
            <Stops />
          </Section>
          <Section title="Space" aside={<span className="font-mono text-[10.5px] text-faint">{fmtPct(plan.utilisation, 0)} used</span>}>
            <Utilisation />
          </Section>
          <Section title="Balance">
            <Balance />
          </Section>
          {rules.length > 0 && (
            <Section title="Rules">
              <ul className="flex flex-wrap gap-1.5">
                {rules.map((rule, i) => (
                  <li key={i} className="rounded-full border border-accent/30 bg-accent/[0.07] px-2.5 py-0.5 text-[11.5px] text-fg">
                    {ruleLabel(rule, shipment)}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </aside>

        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center lg:right-[315px]">
          <div className="pointer-events-auto w-full max-w-[760px] animate-rise [animation-delay:200ms]">
            <Timeline />
          </div>
        </div>
      </main>
    </div>
  );
}

function BrokenLink() {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-white/[0.04] ring-1 ring-line">
          <LinkIcon className="size-5 text-muted" />
        </span>
        <h1 className="mt-4 text-[17px] font-medium tracking-tight">This share link can&apos;t be opened</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          A share link carries the whole plan, so one cut short by an email or chat app won&apos;t open. Copy all of it, or ask for it again.
        </p>
        <Link href="/" className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3.5 text-[13px] transition-colors hover:bg-white/5">
          <ArrowLeft className="size-3.5" /> About Stowa
        </Link>
      </div>
    </div>
  );
}

// The plan is read from the #fragment, which never reaches the server, so this page renders it in the browser.
export function SharedView() {
  const [shared, setShared] = useState<Shared | "broken" | null>(null);

  useEffect(() => {
    let live = true;
    const read = async () => {
      const code = location.hash.slice(1);
      const next = code ? await decodeShare(code) : null;
      if (!live) return;
      if (next) usePlanner.getState().open(next, true);
      setShared(next ?? "broken");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => {
      live = false;
      window.removeEventListener("hashchange", read);
    };
  }, []);

  if (shared === null) return <Splash />;
  if (shared === "broken") return <BrokenLink />;
  return <SharedPlanner key={shared.at} shared={shared} />;
}
