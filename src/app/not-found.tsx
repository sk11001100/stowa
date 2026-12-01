import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_60%_50%_at_50%_40%,#141820_0%,#08090b_70%)] p-6">
      <div className="max-w-sm text-center">
        <Logo className="mx-auto size-9 text-accent/70" />
        <div className="mt-6 font-mono text-[12px] tracking-[0.2em] text-faint">404</div>
        <h1 className="mt-2 text-[24px] font-medium tracking-tight">Nothing loaded at this address</h1>
        <p className="mt-2 text-[13.5px] text-muted">The page may have moved, or the link is missing a part.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/" className="flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3.5 text-[13px] transition-colors hover:bg-white/5">
            <ArrowLeft className="size-3.5" /> Home
          </Link>
          <Link href="/app" className="flex h-9 items-center rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-fg transition hover:brightness-110">
            Open workspace
          </Link>
        </div>
      </div>
    </main>
  );
}
