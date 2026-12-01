"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useWorkspaceReady } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";
import { Logo, Rail } from "../planner/rail";

export function Splash() {
  return (
    <div className="grid h-dvh place-items-center">
      <Logo className="size-8 animate-pulse-soft text-accent/60" />
    </div>
  );
}

// Every page under /app needs a signed-in workspace; without one the visitor goes to the sign-in page.
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const ready = useWorkspaceReady();
  const signedIn = useWorkspace((s) => !!s.session);
  const router = useRouter();

  useEffect(() => {
    if (ready && !signedIn) router.replace("/login");
  }, [ready, signedIn, router]);

  if (!ready || !signedIn) return <Splash />;

  return (
    <div className="flex h-dvh overflow-hidden">
      <Rail />
      {children}
    </div>
  );
}

// The header and scrolling body shared by the workspace pages other than the planner.
export function Page({ title, detail, actions, children }: { title: string; detail?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="scroll-thin relative min-w-0 flex-1 overflow-y-auto bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,#141820_0%,#08090b_70%)]">
      <div className="mx-auto max-w-[1240px] px-6 pb-16 pt-10 lg:px-10">
        <header className="mb-8 flex flex-wrap items-end gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] font-medium tracking-tight">{title}</h1>
            {detail && <p className="mt-1.5 text-[13px] text-muted">{detail}</p>}
          </div>
          {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}
