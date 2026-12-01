"use client";

import { ArrowUp, Check, Info, Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { ruleWithAi } from "@/lib/ai/command";
import { checkAiSupport, isModelCached } from "@/lib/ai/engine";
import { readRule, ruleLabel, type Reading } from "@/lib/rules";
import { findStop, useItem, usePlanner } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace";

type Note = { tone: "ok" | "warn" | "busy"; text: string; askAi?: string };

const EXAMPLES = "Try “Unload Berlin first”, “Nothing on the sofas”, “Max stack height 1.8 m” or “Leave 50 cm free at the doors”.";

function CommandBar() {
  const shipment = usePlanner((s) => s.shipment);
  const rules = usePlanner((s) => s.rules);
  const addRule = usePlanner((s) => s.addRule);
  const [value, setValue] = useState("");
  const [note, setNote] = useState<Note | null>(null);

  // Offer an example that isn't already in force.
  const examples = [
    shipment.stops[1] && `Unload ${shipment.stops[1].city} first`,
    shipment.items[0] && `Nothing on top of the ${shipment.items[0].name.toLowerCase()}`,
    "Max stack height 1.8 m",
    "Leave 50 cm free at the doors",
  ].filter((e): e is string => !!e);
  const suggestion = examples.find((e) => {
    const reading = readRule(e, shipment);
    return reading && "rule" in reading && !rules.some((r) => JSON.stringify(r) === JSON.stringify(reading.rule));
  });

  const apply = (reading: Reading): Note | null => {
    if (!reading) return null;
    if ("error" in reading) return { tone: "warn", text: reading.error };
    addRule(reading.rule);
    return { tone: "ok", text: `${ruleLabel(reading.rule, shipment)}. Re-packing…` };
  };

  const submit = async (text: string) => {
    const typed = apply(readRule(text, shipment));
    if (typed) return setNote(typed);
    // Unknown phrasing: the on-device AI can try, if this browser runs it.
    const support = await checkAiSupport();
    if (!support.ok) return setNote({ tone: "warn", text: `I didn't catch that. ${EXAMPLES}` });
    if (!(await isModelCached())) {
      return setNote({ tone: "warn", text: `I didn't catch that. ${EXAMPLES}`, askAi: text });
    }
    askAi(text);
  };

  const askAi = async (text: string) => {
    setNote({ tone: "busy", text: "Asking the on-device AI…" });
    try {
      const reading = await ruleWithAi(text, shipment, (p) =>
        setNote({ tone: "busy", text: p.ratio < 1 ? `Loading the on-device AI · ${Math.round(p.ratio * 100)}%` : "Asking the on-device AI…" }),
      );
      useWorkspace.getState().track("ai");
      setNote(apply(reading) ?? { tone: "warn", text: `The AI couldn't turn that into a rule. ${EXAMPLES}` });
    } catch (e) {
      setNote({ tone: "warn", text: e instanceof Error ? e.message : "The on-device AI failed to start." });
    }
  };

  return (
    <div className="w-full max-w-[560px]">
      {note && (
        <div
          className={cn(
            "mx-auto mb-2 flex w-fit max-w-full animate-rise items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] backdrop-blur",
            note.tone === "ok" ? "bg-ok/10 text-ok" : note.tone === "warn" ? "bg-black/50 text-muted" : "bg-black/50 text-accent",
          )}
        >
          {note.tone === "ok" ? (
            <Check className="mt-px size-3.5 shrink-0" />
          ) : note.tone === "busy" ? (
            <Sparkles className="mt-px size-3.5 shrink-0 animate-pulse-soft" />
          ) : (
            <Info className="mt-px size-3.5 shrink-0 text-accent" />
          )}
          <span>
            {note.text}
            {note.askAi && (
              <button onClick={() => askAi(note.askAi!)} className="ml-1.5 text-accent underline underline-offset-2">
                Ask the on-device AI (1 GB download the first time)
              </button>
            )}
          </span>
          <button onClick={() => setNote(null)} aria-label="Dismiss" className="ml-1 shrink-0 text-faint hover:text-fg">
            <X className="size-3.5" />
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!value.trim()) return;
          submit(value.trim());
          setValue("");
        }}
        className="panel group flex h-11 items-center gap-2.5 !rounded-full pl-4 pr-1.5 transition-colors focus-within:border-accent/40"
      >
        <Sparkles className="size-4 shrink-0 text-accent" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Tell the planner what matters…"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-faint"
        />
        {!value && suggestion && (
          <button
            type="button"
            onClick={() => setValue(suggestion)}
            className="hidden shrink-0 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-fg xl:block"
          >
            {suggestion}
          </button>
        )}
        <button
          type="submit"
          aria-label="Send"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.08] text-muted transition-colors group-focus-within:bg-accent group-focus-within:text-accent-fg"
        >
          <ArrowUp className="size-4" />
        </button>
      </form>
    </div>
  );
}

export function Timeline() {
  const plan = usePlanner((s) => s.plan);
  const step = usePlanner((s) => s.step);
  const playing = usePlanner((s) => s.playing);
  const setStep = usePlanner((s) => s.setStep);
  const togglePlay = usePlanner((s) => s.togglePlay);
  const stops = usePlanner((s) => s.shipment.stops);
  const total = plan.placed.length;
  const current = plan.placed[Math.max(0, step - 1)];
  const item = useItem(current?.sku ?? "");
  const stop = current && findStop(stops, current.stop);

  return (
    <div className="panel w-full px-3 pb-3 pt-2.5">
      <div className="mb-2.5 flex items-center gap-3">
        <button
          onClick={togglePlay}
          aria-label={playing ? "Pause" : "Play loading sequence"}
          className="grid size-8 place-items-center rounded-full bg-fg text-bg transition hover:scale-105"
        >
          {playing ? <Pause className="size-3.5" fill="currentColor" /> : <Play className="ml-0.5 size-3.5" fill="currentColor" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] uppercase tracking-[0.14em] text-faint">Loading sequence</div>
          <div className="truncate text-[12.5px] text-fg">
            {item && stop ? (
              <>
                {item.name} <span className="text-faint">#{current.unit + 1}</span>
                <span className="text-faint"> → </span>
                <span style={{ color: stop.color }}>{stop.city}</span>
              </>
            ) : (
              <span className="text-muted">Empty container</span>
            )}
          </div>
        </div>
        <span className="font-mono text-[12px] text-muted tnum">
          <span className="text-fg">{String(step).padStart(3, "0")}</span> / {total}
        </span>
        <button
          onClick={() => setStep(0)}
          aria-label="Reset"
          className="grid size-7 place-items-center rounded-md text-faint transition-colors hover:bg-white/5 hover:text-fg"
        >
          <RotateCcw className="size-3.5" />
        </button>
      </div>

      <div className="relative h-6">
        <div className="absolute inset-0 flex gap-px">
          {plan.placed.map((b, i) => (
            <div
              key={b.id}
              className="h-full flex-1 rounded-[1px] transition-opacity duration-300"
              style={{ background: findStop(stops, b.stop).color, opacity: i < step ? 0.85 : 0.13 }}
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={total}
          value={step}
          onChange={(e) => setStep(Number(e.target.value))}
          aria-label="Loading step"
          className="scrubber absolute inset-0 h-full w-full"
        />
      </div>
    </div>
  );
}

export function Dock() {
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-col items-center gap-3 md:right-[315px] lg:left-[375px]">
      <div className="pointer-events-auto flex w-full animate-rise flex-col items-center gap-3 [animation-delay:200ms]">
        <CommandBar />
        <Timeline />
      </div>
    </div>
  );
}
