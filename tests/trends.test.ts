import { describe, it, expect } from "vitest";
import { evaluateSuppression } from "../lib/db/trends";
import { clampScenarioParams } from "../lib/ai/scenario-schema";

describe("Phase 6 — Trend Suppression & Scenario Clamping", () => {
  it("suppresses a trend cell with fewer than 5 contributing vendors", () => {
    const res = evaluateSuppression("Sparse Zone", [100, 120, 95, 110]);
    expect(res.suppressed).toBe(true);
    expect(res.totalUnits).toBeNull();
    expect(res.suppressionReason).toContain("< 5");
  });

  it("suppresses a trend cell where one vendor exceeds 40% share", () => {
    const res = evaluateSuppression("Dominant Zone", [500, 100, 100, 100, 100]);
    expect(res.suppressed).toBe(true);
    expect(res.totalUnits).toBeNull();
    expect(res.suppressionReason).toContain("40%");
  });

  it("publishes a cell with >=5 vendors and <=40% max share", () => {
    const res = evaluateSuppression("Healthy Zone", [100, 110, 95, 105, 90]);
    expect(res.suppressed).toBe(false);
    expect(res.totalUnits).toBe(500);
  });

  it("clamps out-of-range scenario parameters and records the clamp", () => {
    const res = clampScenarioParams({
      demandMultiplier: 12,
      leadTimeDeltaDays: -10,
      affectedAreas: ["East Bangalore"],
      horizonDays: 14,
    });
    expect(res.params.demandMultiplier).toBe(3.0);
    expect(res.params.leadTimeDeltaDays).toBe(-3);
    expect(res.clamped.length).toBe(2);
  });
});
