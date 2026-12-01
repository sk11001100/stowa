import { describe, expect, it } from "vitest";
import { demoShipment } from "./data";
import { sampleUsage } from "./seed";
import { ago, copyRef, initials, perDay, summarise, usedThisMonth, type SavedPlan, type UsageEvent } from "./workspace";

const saved = (ref: string, patch: Partial<SavedPlan> = {}): SavedPlan => ({
  id: ref,
  base: { ...demoShipment, ref },
  rules: [],
  vehicleId: "40hc",
  plan: null,
  locked: [],
  createdAt: 0,
  updatedAt: 0,
  ...patch,
});

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe("workspace", () => {
  it("names copies without clashing", () => {
    expect(copyRef("SH-2041", [saved("SH-2041")])).toBe("SH-2041 copy");
    expect(copyRef("SH-2041", [saved("SH-2041"), saved("SH-2041 copy")])).toBe("SH-2041 copy 2");
    expect(copyRef("SH-2041 copy", [saved("SH-2041"), saved("SH-2041 copy")])).toBe("SH-2041 copy 2");
  });

  it("summarises a shipment as packed, with its rules applied", () => {
    const s = summarise(saved("SH-2041", { rules: [{ kind: "unloadFirst", city: "Berlin" }] }));
    expect(s.units).toBe(116);
    expect(s.loaded).toBe(0);
    expect(s.overflow).toBe(0);
    expect(s.shipment.stops[0].city).toBe("Berlin");
    expect(s.toReview).toBe(2);
  });

  it("counts usage in the current calendar month only", () => {
    const now = at(2026, 11, 13);
    const usage: UsageEvent[] = [
      { kind: "pack", at: at(2026, 10, 31) },
      { kind: "pack", at: at(2026, 11, 1, 0) },
      { kind: "pack", at: at(2026, 11, 12), sample: true },
      { kind: "import", at: at(2026, 11, 12) },
    ];
    expect(usedThisMonth(usage, "pack", now)).toBe(2);
    expect(usedThisMonth(usage, "import", now)).toBe(1);
  });

  it("buckets events by local day, keeping sample and own apart", () => {
    const now = at(2026, 11, 13, 9);
    const days = perDay(
      [
        { kind: "pack", at: at(2026, 11, 13, 8) },
        { kind: "pack", at: at(2026, 11, 12, 23) },
        { kind: "pack", at: at(2026, 11, 12, 1), sample: true },
        { kind: "import", at: at(2026, 11, 12, 1) },
        { kind: "pack", at: at(2026, 11, 1) },
      ],
      "pack",
      3,
      now,
    );
    expect(days.map((d) => [d.own, d.sample])).toEqual([
      [0, 0],
      [1, 1],
      [1, 0],
    ]);
  });

  it("generates the same sample history every time, all before today", () => {
    const now = at(2026, 11, 13, 10);
    const a = sampleUsage(now);
    expect(a).toEqual(sampleUsage(now));
    expect(a.length).toBeGreaterThan(50);
    expect(a.every((e) => e.sample && e.at < at(2026, 11, 13, 0))).toBe(true);
  });

  it("describes times relative to now", () => {
    const now = at(2026, 11, 13, 12);
    expect(ago(now - 10_000, now)).toBe("just now");
    expect(ago(now - 5 * 60_000, now)).toBe("5 min ago");
    expect(ago(now - 3 * 3_600_000, now)).toBe("3 h ago");
    expect(ago(at(2026, 11, 12, 1), now)).toBe("yesterday");
    expect(ago(at(2026, 11, 9), now)).toBe("4 days ago");
    expect(ago(at(2026, 10, 2), now)).toBe("2 Oct");
  });

  it("makes initials from a name", () => {
    expect(initials("Dana Mercer")).toBe("DM");
    expect(initials("  ana  ")).toBe("A");
    expect(initials("")).toBe("?");
  });
});
