import { create } from "zustand";
import { demoShipment, vehicles, type Item, type Shipment, type Stop, type StopId, type Vehicle, type VehicleId } from "./data";
import { packAsync } from "./pack-client";
import { emptyPlan, remeasure, restingOn, type PackOptions, type Placed, type Plan } from "./packer";
import { addRule, applyRules, type Rule } from "./rules";
import { useWorkspace } from "./workspace";

export type View = "iso" | "top" | "side" | "doors";
export type Move = Pick<Placed, "x" | "y" | "z" | "l" | "w">;
export type Grab = { id: string; dx: number; dz: number };
// What a saved shipment holds; a null plan is packed on opening.
export type Snapshot = { base: Shipment; rules: Rule[]; vehicle: Vehicle; plan: Plan | null; locked: string[] };

type PlannerState = {
  // The shipment as imported and edited, and as the packer sees it once typed rules are applied.
  base: Shipment;
  rules: Rule[];
  shipment: Shipment;
  limits: PackOptions;
  vehicle: Vehicle;
  plan: Plan;
  locked: string[];
  packing: boolean;
  sceneReady: boolean;
  // How many boxes of the loading sequence are shown.
  step: number;
  playing: boolean;
  view: View;
  hoveredSku: string | null;
  hoveredId: string | null;
  selectedId: string | null;
  // The box being dragged, and where on it the pointer grabbed (container metres from its corner).
  dragging: Grab | null;
  importing: boolean;
  // Opened from a share link: it can be viewed and played, not changed.
  readOnly: boolean;
  repack: () => void;
  sceneMounted: () => void;
  sceneUnmounted: () => void;
  open: (snapshot: Snapshot, readOnly?: boolean) => void;
  updateItem: (sku: string, patch: Partial<Item>) => void;
  confirmReviews: (sku: string) => void;
  addRule: (rule: Rule) => void;
  removeRule: (index: number) => void;
  moveBox: (id: string, to: Move) => void;
  toggleLock: (id: string) => void;
  unlockAll: () => void;
  setDragging: (grab: Grab | null) => void;
  setImporting: (open: boolean) => void;
  setVehicle: (id: VehicleId) => void;
  setStep: (step: number) => void;
  advance: () => void;
  togglePlay: () => void;
  setView: (view: View) => void;
  hoverSku: (sku: string | null) => void;
  hoverBox: (id: string | null) => void;
  select: (id: string | null) => void;
};

let latest = 0;

// Only the newest request counts, so switching vehicles quickly never shows a stale plan.
function packOffThread(items: Item[], vehicle: Vehicle, opts: PackOptions, done: (plan: Plan) => void) {
  const id = ++latest;
  packAsync(items, vehicle, opts).then((plan) => id === latest && done(plan));
}

const initial = vehicles.find((v) => v.id === "40hc")!;

export const usePlanner = create<PlannerState>((set, get) => {
  // Re-derive what the packer sees, then pack. Locks survive unless told otherwise.
  const replan = (patch: Partial<PlannerState>, keepLocks = true) => {
    const next = { ...get(), ...patch };
    const { shipment, limits } = applyRules(next.base, next.rules);
    set({ ...patch, shipment, limits, ...(!keepLocks && { locked: [] }) });
    get().repack();
  };

  return {
    base: demoShipment,
    rules: [],
    shipment: demoShipment,
    limits: {},
    vehicle: initial,
    plan: emptyPlan(initial),
    locked: [],
    packing: true,
    sceneReady: false,
    step: 0,
    playing: false,
    view: "iso",
    hoveredSku: null,
    hoveredId: null,
    selectedId: null,
    dragging: null,
    importing: false,
    readOnly: false,

    repack: () => {
      const { vehicle, shipment, limits, plan, locked } = get();
      // Locked boxes keep their place but take their item's current drop and handling.
      const lockedBoxes = plan.placed
        .filter((b) => locked.includes(b.id))
        .map((b) => {
          const item = shipment.items.find((i) => i.sku === b.sku);
          return item ? { ...b, stop: item.stop, noStack: !!item.fragile || !!item.noStack } : b;
        });
      set({ plan: emptyPlan(vehicle), packing: true, step: 0, playing: false, selectedId: null, hoveredId: null });
      // Playback waits for the 3D scene, so the first boxes are never placed off-screen.
      packOffThread(shipment.items, vehicle, { ...limits, locked: lockedBoxes }, (next) => {
        set({ plan: next, packing: false, step: 0, playing: get().sceneReady, locked: lockedBoxes.map((b) => b.id) });
        useWorkspace.getState().track("pack");
      });
    },
    sceneMounted: () => {
      const { packing, step } = get();
      set({ sceneReady: true, playing: !packing && step === 0 });
    },
    sceneUnmounted: () => set({ sceneReady: false, playing: false }),
    open: ({ base, rules, vehicle, plan, locked }, readOnly = false) => {
      latest++;
      const { shipment, limits } = applyRules(base, rules);
      set({
        base,
        rules,
        shipment,
        limits,
        vehicle,
        locked,
        plan: plan ?? emptyPlan(vehicle),
        packing: !plan,
        step: 0,
        playing: !!plan && get().sceneReady,
        view: "iso",
        hoveredSku: null,
        hoveredId: null,
        selectedId: null,
        dragging: null,
        importing: false,
        readOnly,
      });
      if (!plan) get().repack();
    },
    updateItem: (sku, patch) => {
      const { base } = get();
      const items = base.items.map((i) => (i.sku === sku ? { ...i, ...patch, reviews: undefined } : i));
      // A changed size makes that item's locked boxes stale.
      replan({ base: { ...base, items }, locked: get().locked.filter((id) => !id.startsWith(`${sku}-`)) });
    },
    confirmReviews: (sku) => {
      const { base, rules } = get();
      const items = base.items.map((i) => (i.sku === sku ? { ...i, reviews: undefined } : i));
      const next = { ...base, items };
      set({ base: next, shipment: applyRules(next, rules).shipment });
    },
    addRule: (rule) => replan({ rules: addRule(get().rules, rule) }),
    removeRule: (index) => replan({ rules: get().rules.filter((_, i) => i !== index) }),

    // A box moved by hand stays where it was put, along with everything it now rests on.
    moveBox: (id, to) => {
      const { plan, vehicle, locked } = get();
      const placed = plan.placed.map((b) => (b.id === id ? { ...b, ...to } : b));
      const keep = new Set(locked);
      const visit = (b: Placed) => {
        if (keep.has(b.id) && b.id !== id) return;
        keep.add(b.id);
        restingOn(b, placed).forEach(visit);
      };
      visit(placed.find((b) => b.id === id)!);
      const next = remeasure(plan, placed, vehicle);
      set({ plan: next, step: next.placed.length, playing: false, locked: [...keep] });
    },
    toggleLock: (id) => {
      const { locked } = get();
      set({ locked: locked.includes(id) ? locked.filter((l) => l !== id) : [...locked, id] });
    },
    unlockAll: () => set({ locked: [] }),
    setDragging: (dragging) => set({ dragging }),

    setImporting: (importing) => set({ importing }),
    setVehicle: (id) => replan({ vehicle: vehicles.find((v) => v.id === id)! }, false),
    setStep: (step) => set({ step, playing: false }),
    advance: () => {
      const { step, plan } = get();
      const next = Math.min(step + 1, plan.placed.length);
      set({ step: next, playing: next < plan.placed.length });
    },
    togglePlay: () => {
      const { playing, step, plan, packing } = get();
      if (playing || packing) return set({ playing: false });
      set({ playing: true, step: step >= plan.placed.length ? 0 : step });
    },
    setView: (view) => set({ view }),
    hoverSku: (hoveredSku) => set({ hoveredSku }),
    hoverBox: (hoveredId) => set({ hoveredId }),
    select: (selectedId) => set({ selectedId }),
  };
});

// Lets browser tests read and drive the planner in development builds.
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
  (window as unknown as { planner: typeof usePlanner }).planner = usePlanner;
}

const unknownStop: Stop = { id: 0, city: "Unassigned", code: "—", color: "#8d939c" };

export const findStop = (stops: Stop[], id: StopId) => stops.find((s) => s.id === id) ?? unknownStop;
export const useStop = (id: StopId) => usePlanner((s) => findStop(s.shipment.stops, id));
export const useItem = (sku: string) => usePlanner((s) => s.shipment.items.find((i) => i.sku === sku));
