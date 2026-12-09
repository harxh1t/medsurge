import { describe, it, expect } from "vitest";
import { imputeCensored } from "../lib/algo/censoring";
import { classifyDemand } from "../lib/algo/classify";
import { holtSeasonal, crostonSBA } from "../lib/algo/forecast";
import { simulateStockout } from "../lib/algo/montecarlo";
import { computeReorderPolicy } from "../lib/algo/reorder";
import { assessExpiryRisk } from "../lib/algo/expiry";
import { matchTransfers } from "../lib/algo/transfer";
import { rankTopsis } from "../lib/algo/topsis";
import { rankEmergency } from "../lib/algo/emergency";
import { evaluateSubstitutes } from "../lib/algo/substitute";
import { detectOutbreak } from "../lib/algo/anomaly";
import { attributeCause } from "../lib/algo/attribute";
import { computeAffectedNodes } from "../lib/algo/affected";

describe("MedSurge Algorithms (lib/algo/*)", () => {
  it("1. Censoring correction imputes stockout zeros and changes forecast", () => {
    const raw = [10, 12, 0, 11, 13, 0, 12, 10, 11, 12, 10, 11];
    const flags = [false, false, true, false, false, true, false, false, false, false, false, false];
    const imputed = imputeCensored(raw, flags);
    expect(imputed[2]).toBeGreaterThan(0);
    expect(imputed[5]).toBeGreaterThan(0);
    const fRaw = holtSeasonal(raw, 4, 4);
    const fImp = holtSeasonal(imputed, 4, 4);
    expect(fImp.points[0]).not.toBe(fRaw.points[0]);
  });

  it("2. Demand classification routes smooth/erratic to Holt and intermittent/lumpy to Croston", () => {
    const smooth = [10, 11, 10, 12, 10, 11, 10, 12];
    const intermittent = [0, 0, 5, 0, 0, 5, 0, 0, 5, 0];
    expect(classifyDemand(smooth).demandClass).toBe("smooth");
    expect(classifyDemand(smooth).chosenMethod).toBe("holt_seasonal");
    expect(classifyDemand(intermittent).demandClass).toBe("intermittent");
    expect(classifyDemand(intermittent).chosenMethod).toBe("croston_sba");
  });

  it("3. holtSeasonal captures trend and seasonality", () => {
    const series = Array.from({ length: 104 }, (_, i) => 20 + 0.1 * i + (i % 52 > 25 ? 8 : -4));
    const res = holtSeasonal(series, 52, 4);
    expect(res.points).toHaveLength(4);
    expect(res.points[0]).toBeGreaterThan(15);
    expect(res.residuals).toHaveLength(104);
  });

  it("4. crostonSBA applies (1 - alpha/2) bias correction", () => {
    const series = Array.from({ length: 40 }, (_, i) => (i % 2 === 1 ? 10 : 0));
    const res = crostonSBA(series, 0.2, 3);
    // Interval = 2, size = 10, SBA factor = 0.9 -> ~4.5
    expect(res.points[0]).toBeCloseTo(4.5, 0);
  });

  it("5. simulateStockout returns higher pStockout when stock is low", () => {
    const low = simulateStockout(2, 2, [0, 0.5, -0.5], [4], 500);
    const high = simulateStockout(40, 2, [0, 0.5, -0.5], [4], 500);
    expect(low.pStockout).toBeGreaterThan(0.8);
    expect(high.pStockout).toBe(0);
    expect(low.medianDaysOfCover).toBeLessThanOrEqual(2);
  });

  it("6. computeReorderPolicy sets higher service level for Vital than Non-essential and caps at expiry", () => {
    const vital = computeReorderPolicy({
      dailyMean: 2,
      dailyStd: 1,
      leadDaysMean: 4,
      leadDaysStd: 1,
      criticality: "V",
      onHand: 5,
      inTransit: 0,
      daysToExpiry: 100,
    });
    const nonEss = computeReorderPolicy({
      dailyMean: 2,
      dailyStd: 1,
      leadDaysMean: 4,
      leadDaysStd: 1,
      criticality: "N",
      onHand: 5,
      inTransit: 0,
      daysToExpiry: 100,
    });
    expect(vital.serviceLevel).toBe(0.99);
    expect(vital.rop).toBeGreaterThan(nonEss.rop);

    const capped = computeReorderPolicy({
      dailyMean: 2,
      dailyStd: 0.5,
      leadDaysMean: 4,
      leadDaysStd: 0.5,
      criticality: "V",
      onHand: 0,
      inTransit: 0,
      daysToExpiry: 3,
    });
    expect(capped.suggestedQty).toBeLessThanOrEqual(6);
  });

  it("7. assessExpiryRisk flags batch with <=60d and <0.7 sell-through", () => {
    const res = assessExpiryRisk(100, 40, 0.8, 0.3, true);
    expect(res.flagged).toBe(true);
    expect(res.sellThroughProb).toBeLessThan(0.7);
    expect(res.recommendedAction).toBe("transfer");
  });

  it("8. matchTransfers never drops donor below ROP and records rejections", () => {
    const res = matchTransfers(
      [
        {
          nodeId: "fac-a",
          nodeTier: "retailer",
          itemId: "med-x",
          lat: 12.935,
          lng: 77.624,
          coldChainCapable: true,
          itemColdChain: false,
          criticality: "V",
          expectedShortfallUnits: 10,
          pStockout: 0.85,
          dailyMean: 1.25,
        },
      ],
      [
        {
          batchId: "b-safe",
          nodeId: "fac-b",
          nodeTier: "retailer",
          itemId: "med-x",
          lat: 12.975,
          lng: 77.638,
          coldChainCapable: true,
          onHand: 100,
          rop: 15,
          daysToExpiry: 45,
          pExpiryAtDonor: 0.65,
          dailyMeanAtDonor: 0.8,
        },
        {
          batchId: "b-unsafe",
          nodeId: "fac-c",
          nodeTier: "retailer",
          itemId: "med-x",
          lat: 12.931,
          lng: 77.584,
          coldChainCapable: true,
          onHand: 10,
          rop: 12,
          daysToExpiry: 90,
          pExpiryAtDonor: 0.1,
          dailyMeanAtDonor: 1.0,
        },
      ]
    );

    expect(res.accepted.length).toBe(1);
    expect(res.accepted[0].fromNode).toBe("fac-b");
    expect(100 - res.accepted[0].units).toBeGreaterThanOrEqual(15);
    expect(res.rejected.some((r) => r.fromNode === "fac-c" && r.failedConstraint.includes("ROP"))).toBe(true);
  });

  it("9. rankTopsis ranks higher benefit / lower cost closer to 1", () => {
    const ranked = rankTopsis(
      [
        { id: 1, discount: 10, eta: 20 },
        { id: 2, discount: 2, eta: 90 },
      ],
      [
        { key: "discount", label: "Discount", weight: 0.5, type: "benefit" },
        { key: "eta", label: "ETA", weight: 0.5, type: "cost" },
      ]
    );
    expect(ranked[0].row.id).toBe(1);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it("10. rankEmergency sorts lexicographically by ETA then units", () => {
    const sorted = rankEmergency([
      { vendorId: "v2", batchId: "b2", itemId: "i1", etaMin: 35, availableUnits: 50, substituteMatchPct: 100, doctorPreferredShare: 0.5 },
      { vendorId: "v1", batchId: "b1", itemId: "i1", etaMin: 18, availableUnits: 4, substituteMatchPct: 100, doctorPreferredShare: 0.2 },
    ]);
    expect(sorted[0].vendorId).toBe("v1");
  });

  it("11. evaluateSubstitutes rejects different release_type and names the field", () => {
    const target = {
      id: "itm-rabies-1",
      brandName: "Equirab 300IU",
      saltComposition: "Rabies Immunoglobulin",
      strength: "300IU/ml",
      dosageForm: "Vial",
      releaseType: "IR",
    };
    const res = evaluateSubstitutes(target, [
      { ...target, id: "itm-rabies-2", brandName: "KamRAB 300IU", doctorPreferredShare: 0.58 },
      { ...target, id: "itm-decoy-sr", brandName: "Equirab Depot SR", releaseType: "SR" },
      { ...target, id: "itm-decoy-fdc", brandName: "RabiesIG Plus", saltComposition: "Rabies Immunoglobulin + Tetanus Toxoid" },
    ]);

    expect(res.survivors).toHaveLength(1);
    expect(res.survivors[0].matchPct).toBe(100);
    const srReject = res.rejected.find((r) => r.candidate.id === "itm-decoy-sr");
    expect(srReject?.failedField).toBe("release_type");
    expect(srReject?.reason).toContain("release_type");
  });

  it("12. detectOutbreak fires on sustained positive residual shift", () => {
    const residuals = [0, 1, -1, 0, 2, 18, 22, 25, 24];
    const out = detectOutbreak(residuals, 0.4, 5, 20);
    expect(out.alertIndex).not.toBeNull();
    expect(out.alertIndex!).toBeGreaterThanOrEqual(5);
  });

  it("13. attributeCause follows deterministic priority order", () => {
    const delay = attributeCause({
      latestResidual: 1,
      residualStd: 2,
      actualLeadDays: 14,
      promisedLeadDays: 3,
      orderPlacedAfterRop: true,
      equivalentBrandStockoutSameWeek: false,
    });
    expect(delay.causeCode).toBe("supplier_delay");
  });

  it("14. computeAffectedNodes identifies shared-supplier and low-cover peers", () => {
    const res = computeAffectedNodes({
      targetNodeId: "ret-hebbal-hosp",
      targetArea: "Hebbal",
      delayedSupplierIds: ["stk-north"],
      supplierLinks: [
        { buyerNode: "ret-hebbal-hosp", sellerNode: "stk-north" },
        { buyerNode: "ret-yelahanka", sellerNode: "stk-north" },
      ],
      peerNodes: [
        { nodeId: "ret-yelahanka", name: "Yelahanka Chemist", area: "Yelahanka", onHand: 2, rop: 10 },
      ],
    });
    expect(res.sharedSupplierNodes).toHaveLength(1);
    expect(res.cannotCoverLateralNodes).toHaveLength(1);
    expect(res.areasServed).toContain("Hebbal");
    expect(res.areasServed).toContain("Yelahanka");
  });
});
