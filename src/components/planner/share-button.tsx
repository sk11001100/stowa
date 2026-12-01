"use client";

import { ArrowUpRight, Check, Copy, Share2, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { encodeShare, shareUrl } from "@/lib/share";
import { usePlanner } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";

// A link that carries the plan itself, made fresh each time the panel opens.
export function ShareButton() {
  const packing = usePlanner((s) => s.packing);
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const show = () => {
    if (open) return setOpen(false);
    setLink(null);
    setCopied(false);
    setOpen(true);
    const { base, rules, vehicle, plan, locked } = usePlanner.getState();
    const session = useWorkspace.getState().session;
    const from = session && { name: session.name, workspace: session.workspace };
    encodeShare({ base, rules, vehicle, plan, locked, at: Date.now(), ...(from && { from }) }).then((code) => setLink(shareUrl(location.origin, code)));
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link).catch(() => null);
    setCopied(true);
  };

  return (
    <div ref={root} className="relative">
      <button
        onClick={show}
        disabled={packing}
        aria-label="Share"
        aria-expanded={open}
        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong px-2.5 text-[13px] text-fg transition-colors hover:bg-white/5 disabled:opacity-50 sm:px-3"
      >
        <Share2 className="size-3.5" />
        <span className="hidden sm:inline">Share</span>
      </button>

      {open && (
        <div role="dialog" aria-label="Share this load plan" className="panel absolute right-0 top-10 z-30 w-[min(352px,calc(100vw-24px))] animate-rise !bg-[#101217] p-4">
          <div className="text-[13.5px] font-medium">Share this load plan</div>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Anyone with the link can turn the load in 3D, play the loading sequence and download the load sheet. They can&apos;t change your copy.
          </p>
          <div className="mt-3 flex gap-1.5">
            <input
              readOnly
              value={link ?? "Creating link…"}
              onFocus={(e) => e.target.select()}
              aria-label="Share link"
              className="h-8 min-w-0 flex-1 rounded-lg border border-line-strong bg-black/30 px-2.5 font-mono text-[11px] text-muted outline-none focus:border-accent/40"
            />
            <button
              onClick={copy}
              disabled={!link}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-fg transition hover:brightness-110 disabled:opacity-50"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="mt-3 flex gap-2 rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 text-[11px] leading-relaxed text-faint">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-ok" />
            <span>
              The plan travels inside the link, so nothing is uploaded. It&apos;s a snapshot: after changes, share again.
              {link && <span className="font-mono tnum"> {(link.length / 1024).toFixed(1)} KB.</span>}
            </span>
          </div>
          {link && (
            <a href={link} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1 text-[12px] text-accent underline-offset-4 hover:underline">
              Open the shared view <ArrowUpRight className="size-3.5" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
