"use client";

import { Cpu, FileText, Layers, PackageCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/lib/hooks";
import { cn, fmtInt } from "@/lib/utils";
import { LIMITS, monthStart, perDay, usedThisMonth, useWorkspace } from "@/lib/workspace";
import { Page } from "./shell";

// Checked with the dataviz palette validator against the page surface (dark): lightness band, chroma, CVD.
const OWN = "#c4861c";
const SAMPLE = "#4a78c8";
const DAYS = 28;

const dayLabel = (t: number) => new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function Quota({ icon: Icon, label, used, limit, note }: { icon: typeof Cpu; label: string; used: number; limit?: number; note: string }) {
  const ratio = limit ? used / limit : 0;
  return (
    <div className="rounded-2xl border border-line bg-white/[0.015] p-4">
      <div className="flex items-center gap-2 text-[12.5px] text-muted">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-mono text-[26px] font-light leading-none tracking-tight tnum">{fmtInt(used)}</span>
        <span className="font-mono text-[12px] text-faint tnum">{limit ? `/ ${fmtInt(limit)}` : "no limit"}</span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        {limit ? (
          <div
            className={cn("h-full rounded-full transition-[width] duration-700", ratio > 0.9 ? "bg-bad" : ratio > 0.7 ? "bg-accent" : "bg-white/60")}
            style={{ width: `${Math.min(100, ratio * 100)}%` }}
          />
        ) : (
          <div className="h-full w-full bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.18)_0_6px,transparent_6px_10px)]" />
        )}
      </div>
      <div className="mt-2.5 text-[11.5px] text-faint">{note}</div>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex items-center gap-4 text-[11.5px] text-muted">
      {[
        [OWN, "Your activity"],
        [SAMPLE, "Sample history"],
      ].map(([color, label]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

function RunsChart({ days }: { days: { day: number; own: number; sample: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const peak = Math.max(4, ...days.map((d) => d.own + d.sample));
  const step = peak <= 8 ? 2 : peak <= 20 ? 5 : 10;
  const top = Math.ceil(peak / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const shown = hover !== null ? days[hover] : null;

  return (
    <div>
      <div className="relative ml-8 h-[200px]">
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-white/[0.05]" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="absolute -left-8 -translate-y-1/2 font-mono text-[10px] text-faint tnum">{t}</span>
          </div>
        ))}

        <div className="absolute inset-0 flex items-end" onMouseLeave={() => setHover(null)}>
          {days.map((d, i) => {
            const total = d.own + d.sample;
            return (
              <div
                key={d.day}
                onMouseEnter={() => setHover(i)}
                className={cn("flex h-full flex-1 flex-col justify-end px-[2px] sm:px-[3px]", hover === i && "bg-white/[0.03]")}
              >
                <div className="flex flex-col gap-[2px]" style={{ height: `${(total / top) * 100}%` }}>
                  {d.own > 0 && <div className="rounded-t-[4px]" style={{ flex: d.own, background: OWN }} />}
                  {d.sample > 0 && <div className={cn(d.own === 0 && "rounded-t-[4px]")} style={{ flex: d.sample, background: SAMPLE }} />}
                </div>
              </div>
            );
          })}
        </div>

        {shown && hover !== null && (
          <div
            className="panel pointer-events-none absolute bottom-full z-10 mb-2 w-max -translate-x-1/2 !rounded-lg !bg-[#111317]/95 px-2.5 py-2 text-[11.5px]"
            style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
          >
            <div className="mb-1 text-muted">{dayLabel(shown.day)}</div>
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-[2px]" style={{ background: OWN }} /> Your runs
              <span className="ml-auto pl-4 font-mono tnum">{shown.own}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-[2px]" style={{ background: SAMPLE }} /> Sample
              <span className="ml-auto pl-4 font-mono tnum">{shown.sample}</span>
            </div>
          </div>
        )}
      </div>
      <div className="ml-8 mt-2 flex font-mono text-[10px] text-faint">
        {days.map((d, i) => (
          <span key={d.day} className="flex-1 text-center">
            {(days.length - 1 - i) % 7 === 0 ? new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function UsagePage() {
  const usage = useWorkspace((s) => s.usage);
  const plans = useWorkspace((s) => s.plans.length);
  const now = useNow();
  const days = useMemo(() => perDay(usage, "pack", DAYS, now), [usage, now]);
  const next = new Date(monthStart(now));
  next.setMonth(next.getMonth() + 1);

  return (
    <Page
      title="Usage"
      detail={<>Demo workspace plan · monthly counts reset on {next.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</>}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Quota icon={Layers} label="Saved shipments" used={plans} limit={LIMITS.plans} note="Delete or reuse shipments to make room" />
        <Quota icon={PackageCheck} label="Packing runs" used={usedThisMonth(usage, "pack", now)} limit={LIMITS.pack} note="Every re-pack after an edit or rule counts" />
        <Quota icon={FileText} label="Documents read" used={usedThisMonth(usage, "import", now)} limit={LIMITS.import} note="PDF, Excel, CSV and photos" />
        <Quota icon={Cpu} label="On-device AI" used={usedThisMonth(usage, "ai", now)} note="Runs on your graphics card, so it costs nothing" />
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-white/[0.015] p-5">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <h2 className="text-[13.5px] font-medium tracking-tight">Packing runs per day</h2>
          <span className="text-[12px] text-faint">last {DAYS} days</span>
          <div className="ml-auto">
            <Legend />
          </div>
        </div>
        <RunsChart days={days} />

        <details className="group mt-5 border-t border-line pt-4 text-[12px]">
          <summary className="cursor-pointer list-none text-muted transition-colors marker:hidden hover:text-fg">
            <span className="group-open:hidden">Show as table</span>
            <span className="hidden group-open:inline">Hide table</span>
          </summary>
          <table className="mt-3 w-full max-w-md font-mono text-[11.5px] tnum">
            <thead className="text-left text-faint">
              <tr>
                <th className="py-1 font-normal">Day</th>
                <th className="py-1 text-right font-normal">Your runs</th>
                <th className="py-1 text-right font-normal">Sample</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.day} className="border-t border-line text-muted">
                  <td className="py-1">{dayLabel(d.day)}</td>
                  <td className="py-1 text-right text-fg">{d.own}</td>
                  <td className="py-1 text-right">{d.sample}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <p className="mt-4 text-[11.5px] leading-relaxed text-faint">
        Sample history comes with the demo workspace so the chart has something to show; your own runs are counted from the moment you signed in.
        Counts are kept in this browser.
      </p>
    </Page>
  );
}
