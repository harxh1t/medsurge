import { describe, it, expect } from "vitest";
import { createHold, confirmHold, releaseHold } from "../lib/db/holds";
import { getDb } from "../lib/db/client";
import { executeTransferDecision } from "../lib/services/transfer-service";
import { runLocalizedScenario } from "../lib/services/scenario-service";
import { signSessionToken, verifySessionToken } from "../lib/security/session";

describe("Security & Integrity Regressions", () => {
  it("rejects unauthorized hold confirmation and release by unrelated facility", () => {
    const res = createHold({
      buyerNode: "ret-yelahanka",
      vendorNode: "whs-central-1",
      batchId: "bat-00001",
      units: 2,
      reasonRef: "SEC-TEST-OWNERSHIP",
    });
    expect(res.ok).toBe(true);
    const holdId = res.holdId!;

    const badConfirm = confirmHold(holdId, "ret-hebbal-hosp", false);
    expect(badConfirm.ok).toBe(false);
    expect(badConfirm.statusCode).toBe(403);

    const badRelease = releaseHold(holdId, "ret-hebbal-hosp", false);
    expect(badRelease.ok).toBe(false);
    expect(badRelease.statusCode).toBe(403);

    const okRelease = releaseHold(holdId, "ret-yelahanka", false);
    expect(okRelease.ok).toBe(true);
  });

  it("rejects holds on expired medicine batches", () => {
    const res = createHold({
      buyerNode: "ret-yelahanka",
      vendorNode: "whs-central-1",
      batchId: "bat-expired",
      units: 2,
      reasonRef: "SEC-TEST-EXPIRED-BATCH",
    });
    expect(res.ok).toBe(false);
    expect(res.statusCode).toBe(409);
    expect(res.error).toContain("expired");
  });

  it("rejects confirmation of an expired hold and releases reserved units", () => {
    const db = getDb();
    const res = createHold({
      buyerNode: "ret-hsr",
      vendorNode: "whs-central-1",
      batchId: "bat-00001",
      units: 3,
      reasonRef: "SEC-TEST-EXPIRED-HOLD",
    });
    expect(res.ok).toBe(true);
    const holdId = res.holdId!;

    // Force expiry in the past
    db.prepare("UPDATE hold SET expires_at = ? WHERE id = ?").run(
      "2020-01-01T00:00:00.000Z",
      holdId
    );

    const confirmRes = confirmHold(holdId, "ret-hsr", false);
    expect(confirmRes.ok).toBe(false);
    expect(confirmRes.statusCode).toBe(409);
    expect(confirmRes.error).toContain("expired");

    const stockAfter = db
      .prepare("SELECT held FROM stock WHERE node_id = 'whs-central-1' AND batch_id = 'bat-00001'")
      .get() as { held: number };
    expect(stockAfter.held).toBe(0);
  });

  it("enforces atomic transfer inventory conservation and donor ROP safety", () => {
    const db = getDb();

    // Unauthorized facility cannot approve
    const unauth = executeTransferDecision({
      proposalId: "tr-worked-b-a",
      action: "approve",
      session: { viewerId: "ret-yelahanka", isAnalyst: false, authenticated: true },
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.statusCode).toBe(403);

    // Reject quantity above proposal units
    const overQty = executeTransferDecision({
      proposalId: "tr-worked-b-a",
      action: "approve",
      requestedUnits: 45,
      session: { viewerId: "analyst", isAnalyst: true, authenticated: true },
    });
    expect(overQty.ok).toBe(false);
    expect(overQty.statusCode).toBe(400);

    // Valid approval deducts donor, credits receiver, and updates receiver risk
    const approved = executeTransferDecision({
      proposalId: "tr-worked-b-a",
      action: "approve",
      requestedUnits: 30,
      session: { viewerId: "fac-a", isAnalyst: false, authenticated: true },
    });
    expect(approved.ok).toBe(true);
    expect(approved.units).toBe(30);

    const donor = db
      .prepare("SELECT on_hand FROM stock WHERE node_id = 'fac-b' AND batch_id = 'bat-fac-b-x'")
      .get() as { on_hand: number };
    const receiver = db
      .prepare("SELECT on_hand FROM stock WHERE node_id = 'fac-a' AND batch_id = 'bat-fac-b-x'")
      .get() as { on_hand: number };
    expect(donor.on_hand).toBe(70);
    expect(receiver.on_hand).toBe(30);
  });

  it("localizes scenario simulation strictly to affectedAreas", () => {
    const whitefieldOnly = runLocalizedScenario({
      demandMultiplier: 2.5,
      leadTimeDeltaDays: 4,
      affectedAreas: ["Whitefield"],
      horizonDays: 14,
    });
    expect(whitefieldOnly.affectedFacilitiesCount).toBe(1);

    const nonexistentArea = runLocalizedScenario({
      demandMultiplier: 3.0,
      leadTimeDeltaDays: 5,
      affectedAreas: ["NonexistentZone"],
      horizonDays: 14,
    });
    expect(nonexistentArea.affectedFacilitiesCount).toBe(0);
    expect(nonexistentArea.after.avgStockoutProbPct).toBe(
      nonexistentArea.before.avgStockoutProbPct
    );
  });

  it("signs and verifies session tokens and rejects tampering", () => {
    const token = signSessionToken("ret-hebbal-hosp");
    expect(verifySessionToken(token)).toBe("ret-hebbal-hosp");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
    expect(verifySessionToken("invalid.token")).toBeNull();
  });
});
