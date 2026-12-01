"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "./workspace";

// True once the workspace has been read from browser storage. Until then pages show a placeholder,
// so the server-rendered markup and the first client render match.
export function useWorkspaceReady() {
  // There is no storage, and so no persist API, while rendering on the server.
  const [ready, setReady] = useState(() => typeof window !== "undefined" && useWorkspace.persist.hasHydrated());
  useEffect(() => {
    const stop = useWorkspace.persist.onFinishHydration(() => setReady(true));
    if (useWorkspace.persist.hasHydrated()) setReady(true);
    else useWorkspace.persist.rehydrate();
    return stop;
  }, []);
  return ready;
}

// The current time, refreshed often enough for "5 min ago" labels.
export function useNow(everyMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}
