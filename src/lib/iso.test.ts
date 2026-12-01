import { describe, expect, it } from "vitest";
import { demoShipment, vehicles } from "./data";
import { drawOrder, project, shade, type Cuboid } from "./iso";
import { pack } from "./packer";

const box = (x: number, y: number, z: number, l = 1, w = 1, h = 1): Cuboid => ({ x, y, z, l, w, h });
const index = (order: Cuboid[], b: Cuboid) => order.indexOf(b);

describe("iso preview", () => {
  it("puts nearer and higher points lower and higher on screen as expected", () => {
    const [, nose] = project(0, 0, 0);
    const [, doors] = project(10, 0, 0);
    const [, up] = project(0, 2, 0);
    expect(doors).toBeGreaterThan(nose);
    expect(up).toBeLessThan(nose);
  });

  it("draws a box before the boxes in front of and on top of it", () => {
    const back = box(0, 0, 0);
    const front = box(1, 0, 0);
    const near = box(0, 0, 1);
    const above = box(0, 1, 0);
    const order = drawOrder([above, near, front, back]);
    expect(index(order, back)).toBeLessThan(index(order, front));
    expect(index(order, back)).toBeLessThan(index(order, near));
    expect(index(order, back)).toBeLessThan(index(order, above));
  });

  it("orders a long box against short boxes stacked beside it", () => {
    const long = box(0, 0, 0, 4, 1, 1);
    const tower = [box(2, 0, 1), box(2, 1, 1), box(2, 2, 1)];
    const order = drawOrder([...tower, long]);
    expect(index(order, long)).toBeLessThan(index(order, tower[0]));
    expect(index(order, tower[0])).toBeLessThan(index(order, tower[1]));
    expect(index(order, tower[1])).toBeLessThan(index(order, tower[2]));
  });

  it("keeps every box of a real plan, with each drawn after the boxes it may cover", () => {
    const v = vehicles.find((x) => x.id === "40hc")!;
    const { placed } = pack(demoShipment.items, v);
    const order = drawOrder(placed);
    expect(order).toHaveLength(placed.length);
    expect(new Set(order).size).toBe(placed.length);
    // Any box directly on top of another must be drawn later.
    for (const b of placed) {
      for (const q of placed) {
        const onTop = Math.abs(q.y + q.h - b.y) < 1e-6 && b.x < q.x + q.l && q.x < b.x + b.l && b.z < q.z + q.w && q.z < b.z + b.w;
        if (onTop) expect(order.indexOf(q)).toBeLessThan(order.indexOf(b));
      }
    }
  });

  it("shades colours both ways", () => {
    expect(shade("#808080", 0.5)).toBe("#404040");
    expect(shade("#000000", 1.5)).toBe("#808080");
    expect(shade("#5cc8ff", 1)).toBe("#5cc8ff");
  });
});
