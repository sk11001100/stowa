import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { countUnits, vehicles, type Shipment, type VehicleId } from "./data";
import type { Plan } from "./packer";
import { applyRules, type Rule } from "./rules";
import type { Snapshot } from "./store";

// The signed-in workspace: who is using it, the saved shipments and what has been used this month.
// It is kept in this browser's storage; a hosted database can take its place behind the same actions.

export type Session = { name: string; email: string; workspace: string; since: number };

export type UsageKind = "pack" | "import" | "ai";
// Sample events come with the demo workspace and are shown apart from the user's own.
export type UsageEvent = { kind: UsageKind; at: number; sample?: boolean };

export type SavedPlan = {
  id: string;
  base: Shipment;
  rules: Rule[];
  vehicleId: VehicleId;
  // Null until it has been packed once.
  plan: Plan | null;
  locked: string[];
  createdAt: number;
  updatedAt: number;
  sample?: boolean;
};

export type PlanPatch = Partial<Pick<SavedPlan, "base" | "rules" | "vehicleId" | "plan" | "locked">>;

// What the demo workspace allows, as a paid tier would: saved shipments in total, the rest per calendar month.
export const LIMITS = { plans: 25, pack: 500, import: 100 } as const;

const KEEP_MS = 120 * 86_400_000;

const newId = () => Math.random().toString(36).slice(2, 10);

type WorkspaceState = {
  session: Session | null;
  plans: SavedPlan[];
  usage: UsageEvent[];
  defaultVehicle: VehicleId;
  lastOpened: string | null;
  signIn: (profile: Omit<Session, "since">, sample?: { plans: SavedPlan[]; usage: UsageEvent[] }) => void;
  signOut: () => void;
  updateProfile: (patch: Partial<Omit<Session, "since">>) => void;
  setDefaultVehicle: (id: VehicleId) => void;
  // A new shipment, unpacked, or a copy of one shared with the workspace.
  createPlan: (base: Shipment, patch?: PlanPatch) => string;
  savePlan: (id: string, patch: PlanPatch) => void;
  duplicatePlan: (id: string) => string | null;
  deletePlan: (id: string) => void;
  restorePlan: (plan: SavedPlan, index: number) => void;
  opened: (id: string) => void;
  track: (kind: UsageKind) => void;
  reset: () => void;
};

const empty = { session: null, plans: [], usage: [], defaultVehicle: "40hc" as VehicleId, lastOpened: null };

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      ...empty,

      // A workspace with no shipments yet starts from the sample ones.
      signIn: (profile, sample) => {
        const fresh = get().plans.length === 0 && sample;
        set({
          session: { ...profile, since: get().session?.since ?? Date.now() },
          ...(fresh && { plans: sample.plans, usage: [...sample.usage, ...get().usage] }),
        });
      },
      signOut: () => set({ session: null }),
      updateProfile: (patch) => {
        const { session } = get();
        if (session) set({ session: { ...session, ...patch } });
      },
      setDefaultVehicle: (defaultVehicle) => set({ defaultVehicle }),

      createPlan: (base, patch) => {
        const id = newId();
        const now = Date.now();
        const plan: SavedPlan = { id, base, rules: [], vehicleId: get().defaultVehicle, plan: null, locked: [], createdAt: now, updatedAt: now, ...patch };
        set({ plans: [plan, ...get().plans] });
        return id;
      },
      savePlan: (id, patch) =>
        set({ plans: get().plans.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)) }),
      duplicatePlan: (id) => {
        const { plans } = get();
        const index = plans.findIndex((p) => p.id === id);
        if (index < 0 || plans.length >= LIMITS.plans) return null;
        const source = plans[index];
        const now = Date.now();
        const copy: SavedPlan = { ...source, id: newId(), base: { ...source.base, ref: copyRef(source.base.ref, plans) }, createdAt: now, updatedAt: now, sample: false };
        set({ plans: [...plans.slice(0, index), copy, ...plans.slice(index)] });
        return copy.id;
      },
      deletePlan: (id) => set({ plans: get().plans.filter((p) => p.id !== id), lastOpened: get().lastOpened === id ? null : get().lastOpened }),
      restorePlan: (plan, index) => {
        const plans = get().plans.filter((p) => p.id !== plan.id);
        set({ plans: [...plans.slice(0, index), plan, ...plans.slice(index)] });
      },
      opened: (lastOpened) => set({ lastOpened }),
      track: (kind) => {
        const now = Date.now();
        set({ usage: [...get().usage.filter((e) => now - e.at < KEEP_MS), { kind, at: now }] });
      },
      reset: () => set(empty),
    }),
    {
      name: "stowa-workspace",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Read from storage after the first render, so server and client render the same markup.
      skipHydration: true,
    },
  ),
);

// Lets browser tests read the workspace in development builds.
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
  (window as unknown as { workspace: typeof useWorkspace }).workspace = useWorkspace;
}

// Saves a plan someone shared as the recipient's own copy. Null when the workspace is full.
export function saveShared({ base, rules, vehicle, plan, locked }: Snapshot): string | null {
  const { plans, createPlan } = useWorkspace.getState();
  if (plans.length >= LIMITS.plans) return null;
  const ref = plans.some((p) => p.base.ref === base.ref) ? copyRef(base.ref, plans) : base.ref;
  return createPlan({ ...base, ref }, { rules, vehicleId: vehicle.id, plan, locked });
}

// "SH-2041" becomes "SH-2041 copy", then "SH-2041 copy 2" and so on.
export function copyRef(ref: string, plans: SavedPlan[]) {
  const root = ref.replace(/ copy( \d+)?$/, "");
  const taken = new Set(plans.map((p) => p.base.ref));
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? `${root} copy` : `${root} copy ${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export const vehicleOf = (p: SavedPlan) => vehicles.find((v) => v.id === p.vehicleId) ?? vehicles[0];

// The shipment as packed, with typed rules applied, and the numbers a list of shipments shows.
export function summarise(p: SavedPlan) {
  const shipment = applyRules(p.base, p.rules).shipment;
  const units = countUnits(shipment.items);
  const loaded = p.plan?.placed.length ?? 0;
  return {
    shipment,
    units,
    loaded,
    overflow: p.plan ? units - loaded : 0,
    utilisation: p.plan?.utilisation ?? 0,
    weight: shipment.items.reduce((s, i) => s + i.qty * i.kg, 0),
    toReview: shipment.items.filter((i) => i.reviews?.length).length,
  };
}

export const monthStart = (now: number) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
};

export const usedThisMonth = (usage: UsageEvent[], kind: UsageKind, now: number) => {
  const from = monthStart(now);
  return usage.filter((e) => e.kind === kind && e.at >= from && e.at <= now).length;
};

const dayStart = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

// Events per local day for the last `days` days, oldest first, split into sample and own.
export function perDay(usage: UsageEvent[], kind: UsageKind, days: number, now: number) {
  const today = dayStart(now);
  const out = Array.from({ length: days }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (days - 1 - i));
    return { day: d.getTime(), own: 0, sample: 0 };
  });
  for (const e of usage) {
    if (e.kind !== kind) continue;
    const slot = out.find((s) => s.day === dayStart(e.at));
    if (slot) slot[e.sample ? "sample" : "own"]++;
  }
  return out;
}

export function ago(t: number, now: number) {
  const s = Math.max(0, (now - t) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  const days = Math.round((dayStart(now) - dayStart(t)) / 86_400_000);
  if (days <= 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";
