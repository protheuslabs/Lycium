import { describe, expect, it } from "vitest";
import { addFurniture, convertLength, createFloorPlan, editOpening, findOpeningOffset, moveFurniture, roomArea, snapToGrid, validateFloorPlan } from "./floorPlanModel";

describe("floor plan model", () => {
  it("stores dimensioned rooms and calculates the inside area", () => {
    const plan = createFloorPlan();
    expect(roomArea(plan)).toBe(27);
    expect(convertLength(1, "m", "ft")).toBeCloseTo(3.28084, 4);
  });

  it("snaps furniture movement and clamps it inside the measured room", () => {
    const plan = createFloorPlan();
    const item = plan.furniture[0]!;
    const moved = moveFurniture(plan, item.id, 3.94, 3.91);
    expect(moved.furniture[0]?.x).toBe(3.9);
    expect(moved.furniture[0]?.y).toBe(2.98);
    expect(snapToGrid(1.26, 0.1)).toBe(1.3);
  });

  it("adds footprint furniture using known metric dimensions", () => {
    const plan = addFurniture(createFloorPlan(), "chair");
    const chair = plan.furniture.at(-1);
    expect(chair).toMatchObject({ label: "Chair 1", width: 0.5, depth: 0.5 });
  });

  it("moves and resizes wall openings while preserving boundaries and avoiding overlaps", () => {
    const plan = createFloorPlan();
    const withOpenings = { ...plan, openings: [
      { id: "door", kind: "door" as const, side: "north" as const, offset: 0.5, width: 0.9 },
      { id: "window", kind: "window" as const, side: "north" as const, offset: 2, width: 1.2 },
    ] };
    expect(editOpening(withOpenings, "door", { offset: 1 }).openings[0]).toMatchObject({ offset: 1, width: 0.9 });
    expect(editOpening(withOpenings, "window", { width: 1 }).openings[1]?.width).toBe(1);
    expect(() => editOpening(withOpenings, "door", { offset: 1.5 })).toThrow(/overlap/);
    expect(() => editOpening(withOpenings, "door", { offset: 5.5 })).toThrow(/within the selected wall/);
  });

  it("rejects duplicate IDs, invalid dimensions, and openings outside a wall", () => {
    const plan = createFloorPlan();
    expect(() => validateFloorPlan({ ...plan, roomWidth: -2 })).toThrow(/outside supported limits/);
    expect(() => validateFloorPlan({ ...plan, openings: [{ id: "bad", kind: "door", side: "north", offset: 5.5, width: 1 }] })).toThrow(/extends past its wall/);
    const [first] = plan.furniture;
    expect(() => validateFloorPlan({ ...plan, furniture: [...plan.furniture, { ...first!, label: "duplicate" }] })).toThrow(/invalid or out-of-bounds furniture/);
  });
});

it("finds an exact off-grid opening gap when every grid-aligned slot is too small", () => {
  const plan = { ...createFloorPlan(), grid: 0.5, openings: [{ id: "wide", kind: "window" as const, side: "north" as const, offset: 0, width: 5.1 }] };
  expect(findOpeningOffset(plan, "north", 0.9)).toBe(5.1);
  expect(findOpeningOffset(plan, "north", 1)).toBeUndefined();
  expect(findOpeningOffset(plan, "west", 1)).toBe(0);
});
