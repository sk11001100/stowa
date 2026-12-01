"use client";

import { Boxes, Gauge, LayoutGrid, LogOut, Settings, Truck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { initials, useWorkspace } from "@/lib/workspace";
import { Logo } from "../logo";

export { Logo };

function RailLink({ icon: Icon, label, href, active }: { icon: typeof Boxes; label: string; href: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative grid size-10 place-items-center rounded-xl transition-colors",
        active ? "bg-white/[0.07] text-fg" : "text-faint hover:bg-white/[0.04] hover:text-muted",
      )}
    >
      {active && <span className="absolute -left-[11px] h-5 w-[2px] rounded-full bg-accent shadow-[0_0_10px] shadow-accent" />}
      <Icon className="size-[18px]" strokeWidth={1.7} />
      <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md border border-line bg-[#111317] px-2 py-1 text-xs text-fg opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
        {label}
      </span>
    </Link>
  );
}

function Account() {
  const session = useWorkspace((s) => s.session);
  const signOut = useWorkspace((s) => s.signOut);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  if (!session) return null;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Account"
        aria-expanded={open}
        className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#5cc8ff] to-[#a78bfa] text-[11px] font-semibold text-black/80 ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-white/20"
      >
        {initials(session.name)}
      </button>
      {open && (
        <div className="panel absolute bottom-0 left-full z-50 ml-3 w-60 animate-rise !bg-[#111317]/95 p-1.5">
          <div className="px-2.5 py-2">
            <div className="truncate text-[13px]">{session.name}</div>
            <div className="truncate text-[11.5px] text-muted">{session.email}</div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
              <span className="size-1.5 rounded-full bg-accent" />
              {session.workspace}
            </div>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link
            href="/app/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted transition-colors hover:bg-white/5 hover:text-fg"
          >
            <Settings className="size-3.5" /> Workspace settings
          </Link>
          <button
            onClick={() => {
              signOut();
              router.replace("/login");
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-muted transition-colors hover:bg-white/5 hover:text-fg"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function Rail() {
  const path = usePathname();
  const planner = useWorkspace((s) => {
    const id = s.plans.some((p) => p.id === s.lastOpened) ? s.lastOpened : s.plans[0]?.id;
    return id ? `/app/plan/${id}` : "/app";
  });

  const nav = [
    { icon: LayoutGrid, label: "Shipments", href: "/app", active: path === "/app" },
    { icon: Boxes, label: "Load planner", href: planner, active: path.startsWith("/app/plan") },
    { icon: Truck, label: "Fleet", href: "/app/fleet", active: path.startsWith("/app/fleet") },
    { icon: Gauge, label: "Usage", href: "/app/usage", active: path.startsWith("/app/usage") },
  ];

  return (
    <nav className="relative z-30 flex w-[60px] shrink-0 flex-col items-center gap-1 border-r border-line bg-black/30 py-3">
      <Link
        href="/app"
        aria-label="Stowa home"
        className="mb-3 grid size-10 place-items-center rounded-xl bg-gradient-to-b from-accent/25 to-accent/5 ring-1 ring-accent/30"
      >
        <Logo className="size-5 text-accent" />
      </Link>
      {nav.map((n) => (
        <RailLink key={n.label} {...n} />
      ))}
      <div className="mt-auto flex flex-col items-center gap-2">
        <RailLink icon={Settings} label="Settings" href="/app/settings" active={path.startsWith("/app/settings")} />
        <Account />
      </div>
    </nav>
  );
}
