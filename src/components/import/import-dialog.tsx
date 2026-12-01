"use client";

import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Loader2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { checkAiSupport, isModelCached, type AiProgress } from "@/lib/ai/engine";
import { readWithAi } from "@/lib/ai/extract";
import { countUnits, type Shipment } from "@/lib/data";
import { formatOf, readPackingList, readPastedTable, type Progress } from "@/lib/extract/read";
import { cn, fmtKg, fmtMs } from "@/lib/utils";

const samples = [
  { file: "packing_list_RTM-2041.pdf", title: "Forwarder packing list", detail: "PDF export · 3 drops · millimetres", icon: FileText },
  { file: "order_PO-7719.xlsx", title: "Retail purchase order", detail: "Excel · cm and lbs · one messy row", icon: FileSpreadsheet },
  { file: "delivery_note_DN-58213.jpg", title: "Photo of a delivery note", detail: "JPG · read with OCR", icon: Camera },
];

const SAMPLE_EMAIL = `Hi team,

please book the following for Friday pickup from our warehouse.
Order ref: GD-3318, origin: Gdansk

- 6 pallets of floor tiles, 120x80x95 cm, about 640 kg each, deliver to Berlin
- 15 boxed office desks 160 x 80 x 12 cm, 38 kg each, also Berlin
- 4 glass display cabinets, 90x45x190 cm, 70 kg each. Fragile, keep upright! These go to Leipzig
- 30 cartons of printer paper, 40x30x25 cm, 12kg per carton, Leipzig

Thanks,
Marta`;

type State =
  | { kind: "idle" }
  | { kind: "reading"; file: File; progress: Progress }
  | { kind: "text"; text: string; ai?: { download: boolean } | { unsupported: string } }
  | { kind: "ai"; progress: AiProgress }
  | { kind: "done"; shipment: Shipment }
  | { kind: "error"; message: string };

const steps: { stage: Progress["stage"]; label: (scan: boolean) => string }[] = [
  { stage: "open", label: () => "Opening file" },
  { stage: "read", label: (scan) => (scan ? "Recognising text in the photo" : "Reading text and table cells") },
  { stage: "parse", label: () => "Finding columns, units and handling notes" },
];

function Reading({ file, progress }: { file: File; progress: Progress }) {
  const scan = formatOf(file) === "scan";
  const current = steps.findIndex((s) => s.stage === progress.stage);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-white/[0.02] p-3">
        <div className="grid size-9 place-items-center rounded-lg bg-white/[0.05] ring-1 ring-white/10">
          <Loader2 className="size-4 animate-spin text-accent" />
        </div>
        <div className="min-w-0">
          <div className="truncate font-mono text-[12.5px]">{file.name}</div>
          <div className="text-[11px] text-faint">{(file.size / 1024).toFixed(0)} KB · on this device</div>
        </div>
      </div>
      <ol className="space-y-2.5 px-1">
        {steps.map((step, i) => (
          <li key={step.stage} className={cn("flex items-center gap-2.5 text-[12.5px]", i > current ? "text-faint" : "text-fg")}>
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full border",
                i < current ? "border-ok/40 bg-ok/15 text-ok" : i === current ? "border-accent/50 text-accent" : "border-line",
              )}
            >
              {i < current ? <Check className="size-3" /> : i === current ? <span className="size-1.5 animate-pulse-soft rounded-full bg-accent" /> : null}
            </span>
            <span className="flex-1">{step.label(scan)}</span>
            {i === current && progress.ratio !== undefined && (
              <span className="font-mono text-[11px] text-muted tnum">{Math.round(progress.ratio * 100)}%</span>
            )}
          </li>
        ))}
      </ol>
      {scan && progress.stage === "read" && (
        <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(progress.ratio ?? 0) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

function Result({ shipment }: { shipment: Shipment }) {
  const toCheck = shipment.items.flatMap((i) => (i.reviews ?? []).map((r) => ({ item: i, review: r })));
  const weight = shipment.items.reduce((s, i) => s + i.qty * i.kg, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[13px]">
        <span className="grid size-5 place-items-center rounded-full bg-ok/15 text-ok">
          <Check className="size-3" />
        </span>
        Read <span className="font-mono">{shipment.items.length}</span> lines from
        <span className="truncate font-mono text-muted">{shipment.source}</span>
        <span className="ml-auto shrink-0 font-mono text-[11px] text-faint">{fmtMs(shipment.readMs)}</span>
      </div>

      <div className="grid grid-cols-4 overflow-hidden rounded-xl border border-line">
        {[
          ["Ref", shipment.ref],
          ["Units", String(countUnits(shipment.items))],
          ["Weight", fmtKg(weight)],
          ["From", shipment.origin],
        ].map(([label, value], i) => (
          <div key={label} className={cn("min-w-0 px-3 py-2.5", i > 0 && "border-l border-line")}>
            <div className="text-[10px] uppercase tracking-wider text-faint">{label}</div>
            <div className="mt-0.5 truncate font-mono text-[12.5px]">{value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
        <span className="mr-1 text-[10.5px] uppercase tracking-wider text-faint">Drops</span>
        {shipment.stops.map((s) => (
          <span key={s.id} className="flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5">
            <span className="font-mono text-[10px] text-faint">{s.id}</span>
            <span className="size-1.5 rounded-full" style={{ background: s.color }} />
            {s.city}
          </span>
        ))}
      </div>

      {toCheck.length > 0 && (
        <div className="rounded-xl border border-accent/20 bg-accent/[0.05] p-3">
          <div className="mb-1.5 text-[12px] text-accent">
            {toCheck.length} value{toCheck.length > 1 ? "s" : ""} to check · flagged in the manifest after loading
          </div>
          <ul className="space-y-1 text-[11.5px]">
            {toCheck.slice(0, 4).map(({ item, review }, i) => (
              <li key={i} className="flex gap-2 text-muted">
                <span className="w-9 shrink-0 font-mono text-accent">{Math.round(review.confidence * 100)}%</span>
                <span className="truncate">
                  <span className="text-fg">{item.name}</span> · {review.note}
                </span>
              </li>
            ))}
            {toCheck.length > 4 && <li className="pl-11 text-faint">and {toCheck.length - 4} more</li>}
          </ul>
        </div>
      )}

      {shipment.skipped.length > 0 && (
        <details className="group rounded-xl border border-line p-3 text-[12px]">
          <summary className="cursor-pointer list-none text-muted marker:hidden">
            <AlertTriangle className="mr-1.5 inline size-3.5 text-bad" />
            {shipment.skipped.length} line{shipment.skipped.length > 1 ? "s" : ""} couldn&apos;t be read and {shipment.skipped.length > 1 ? "are" : "is"} left out
            <span className="ml-1 text-faint group-open:hidden">· show</span>
          </summary>
          <ul className="mt-2 space-y-1">
            {shipment.skipped.map((line, i) => (
              <li key={i} className="truncate rounded bg-black/30 px-2 py-1 font-mono text-[11px] text-muted">
                {line}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

// The shipment that was read is handed to `onLoad`; reading itself stays on this device.
export function ImportDialog({ open, onClose, onLoad }: { open: boolean; onClose: () => void; onLoad: (shipment: Shipment) => void }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const run = useRef(0);
  const busy = state.kind === "reading" || state.kind === "ai";

  const close = () => {
    run.current++;
    onClose();
    setState({ kind: "idle" });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const read = async (file: File) => {
    const id = ++run.current;
    setState({ kind: "reading", file, progress: { stage: "open" } });
    try {
      const shipment = await readPackingList(file, (progress) => id === run.current && setState({ kind: "reading", file, progress }));
      if (id === run.current) setState({ kind: "done", shipment });
    } catch (e) {
      if (id === run.current) setState({ kind: "error", message: e instanceof Error ? e.message : "This file couldn't be read." });
    }
  };

  const readSample = async (name: string) => {
    const blob = await fetch(`/samples/${name}`).then((r) => r.blob());
    read(new File([blob], name, { type: blob.type }));
  };

  // Text with a table in it is parsed directly; free text goes to the on-device AI.
  const readText = async (text: string) => {
    const table = readPastedTable(text);
    if (table) return setState({ kind: "done", shipment: table });
    const support = await checkAiSupport();
    if (!support.ok) return setState({ kind: "text", text, ai: { unsupported: support.reason } });
    if (await isModelCached()) return runAi(text);
    setState({ kind: "text", text, ai: { download: true } });
  };

  const runAi = async (text: string) => {
    const id = ++run.current;
    setState({ kind: "ai", progress: { ratio: 0, text: "Starting the on-device AI" } });
    try {
      const shipment = await readWithAi(text, "Pasted text", (progress) => id === run.current && setState({ kind: "ai", progress }));
      if (id === run.current) setState({ kind: "done", shipment });
    } catch (e) {
      console.error("On-device AI failed:", e);
      if (id === run.current) setState({ kind: "error", message: e instanceof Error ? e.message : `The AI couldn't read this text. ${String(e)}` });
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 animate-[rise_.3s_ease-out_both] bg-black/60 backdrop-blur-sm" onClick={() => !busy && close()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        className="panel relative w-full max-w-[640px] animate-rise !bg-[#0e1014]/95 p-5"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="import-title" className="text-[16px] font-medium tracking-tight">
              Import packing list
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
              <ShieldCheck className="size-3.5 text-ok" />
              Read on this device. The file never leaves your browser.
            </p>
          </div>
          <button onClick={close} aria-label="Close" className="rounded-md p-1 text-faint transition-colors hover:bg-white/5 hover:text-fg">
            <X className="size-4" />
          </button>
        </div>

        {state.kind === "idle" && (
          <>
            <button
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) read(file);
              }}
              className={cn(
                "flex w-full flex-col items-center rounded-2xl border border-dashed px-6 py-9 transition-all",
                dragging ? "border-accent/60 bg-accent/[0.06] shadow-[inset_0_0_40px_-12px] shadow-accent/40" : "border-line-strong hover:border-white/25 hover:bg-white/[0.02]",
              )}
            >
              <span className="grid size-11 place-items-center rounded-full bg-gradient-to-b from-white/10 to-white/[0.02] ring-1 ring-white/10">
                <FileUp className="size-5 text-muted" />
              </span>
              <span className="mt-3 text-[13.5px]">
                Drop a packing list here or <span className="text-accent">browse</span>
              </span>
              <span className="mt-2 flex gap-1.5">
                {["PDF", "XLSX", "CSV", "JPG", "PNG"].map((f) => (
                  <span key={f} className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-faint">
                    {f}
                  </span>
                ))}
              </span>
            </button>
            <input
              ref={input}
              type="file"
              accept=".pdf,.xlsx,.xls,.ods,.csv,.tsv,.txt,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) read(file);
              }}
            />

            <div className="mb-2 mt-5 text-[10.5px] uppercase tracking-[0.14em] text-faint">Or try a sample</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {samples.map((s) => (
                <div key={s.file} className="group relative rounded-xl border border-line transition-colors hover:border-line-strong hover:bg-white/[0.03]">
                  <button onClick={() => readSample(s.file)} className="w-full p-3 text-left">
                    <s.icon className="size-4 text-muted transition-colors group-hover:text-accent" />
                    <div className="mt-2.5 text-[12.5px] leading-snug">{s.title}</div>
                    <div className="mt-1 text-[11px] leading-snug text-faint">{s.detail}</div>
                  </button>
                  <a
                    href={`/samples/${s.file}`}
                    download
                    title={`Download ${s.file} to try uploading it yourself`}
                    className="absolute right-2 top-2 rounded p-1 text-faint opacity-0 transition hover:bg-white/5 hover:text-fg group-hover:opacity-100"
                  >
                    <Download className="size-3.5" />
                  </a>
                </div>
              ))}
            </div>

            <button
              onClick={() => setState({ kind: "text", text: "" })}
              className="mt-3 flex w-full items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-left text-[12.5px] transition-colors hover:border-line-strong hover:bg-white/[0.03]"
            >
              <MessageSquareText className="size-4 text-muted" />
              <span>
                Paste text from an email or a chat
                <span className="ml-1.5 text-faint">· free text is read by the on-device AI</span>
              </span>
              <ArrowRight className="ml-auto size-3.5 text-faint" />
            </button>
          </>
        )}

        {state.kind === "text" && (
          <div className="space-y-3">
            <textarea
              autoFocus
              value={state.text}
              onChange={(e) => setState({ kind: "text", text: e.target.value })}
              placeholder="Paste a booking email, a message, or rows copied from a spreadsheet…"
              className="scroll-thin h-52 w-full resize-none rounded-xl border border-line-strong bg-black/30 p-3 font-mono text-[12px] leading-relaxed text-fg outline-none placeholder:text-faint focus:border-accent/40"
            />
            {state.ai && "download" in state.ai && (
              <div className="flex items-start gap-2.5 rounded-xl border border-accent/25 bg-accent/[0.06] p-3 text-[12px]">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
                <div className="text-muted">
                  <div className="text-fg">No table here, so the on-device AI will read it.</div>
                  The first time, your browser downloads the model (about 1 GB) and keeps it for next time. It runs on this computer&apos;s
                  graphics card, and the text never leaves the browser.
                </div>
              </div>
            )}
            {state.ai && "unsupported" in state.ai && (
              <div className="flex items-start gap-2.5 rounded-xl border border-bad/25 bg-bad/[0.06] p-3 text-[12px] text-muted">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" />
                <div>
                  <div className="text-fg">No table found, and this browser can&apos;t run the on-device AI.</div>
                  {state.ai.unsupported} Rows copied from a spreadsheet work everywhere.
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setState({ kind: "text", text: SAMPLE_EMAIL })}
                className="text-[12px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg"
              >
                Use a sample email
              </button>
              <button
                onClick={() => setState({ kind: "idle" })}
                className="ml-auto h-9 rounded-lg border border-line-strong px-3.5 text-[13px] transition-colors hover:bg-white/5"
              >
                Back
              </button>
              {state.ai && "download" in state.ai ? (
                <button
                  onClick={() => runAi(state.text)}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-fg transition hover:brightness-110"
                >
                  <Sparkles className="size-3.5" /> Download model and read
                </button>
              ) : (
                <button
                  onClick={() => readText(state.text)}
                  disabled={!state.text.trim()}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-fg transition hover:brightness-110 disabled:opacity-40"
                >
                  Read text <ArrowRight className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {state.kind === "ai" && (
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2.5 text-[13px]">
              <Sparkles className="size-4 animate-pulse-soft text-accent" />
              {state.progress.ratio < 1 ? "Loading the on-device AI" : "The AI is reading the text"}
              <span className="ml-auto font-mono text-[11px] text-muted tnum">{Math.round(state.progress.ratio * 100)}%</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className={cn("h-full rounded-full bg-accent transition-[width] duration-300", state.progress.ratio >= 1 && "animate-pulse-soft")}
                style={{ width: `${state.progress.ratio * 100}%` }}
              />
            </div>
            <div className="truncate font-mono text-[10.5px] text-faint">{state.progress.text}</div>
          </div>
        )}

        {state.kind === "reading" && <Reading file={state.file} progress={state.progress} />}
        {state.kind === "done" && <Result shipment={state.shipment} />}
        {state.kind === "error" && (
          <div className="flex items-start gap-2.5 rounded-xl border border-bad/25 bg-bad/[0.06] p-3 text-[12.5px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" />
            <div className="text-muted">{state.message}</div>
          </div>
        )}

        {(state.kind === "done" || state.kind === "error") && (
          <div className="mt-5 flex justify-end gap-2">
            <button
              onClick={() => setState({ kind: "idle" })}
              className="h-9 rounded-lg border border-line-strong px-3.5 text-[13px] transition-colors hover:bg-white/5"
            >
              Choose another file
            </button>
            {state.kind === "done" && (
              <button
                onClick={() => {
                  onLoad(state.shipment);
                  setState({ kind: "idle" });
                }}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-fg shadow-[0_0_24px_-6px] shadow-accent/70 transition hover:brightness-110"
              >
                Plan this load <ArrowRight className="size-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
