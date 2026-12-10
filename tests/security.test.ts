import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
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
      session: { viewerId: "ret-yelahanka", isAnalyst: false, signedDemo: true, authenticated: false, mode: "demo" },
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.statusCode).toBe(403);

    // Reject quantity above proposal units
    const overQty = executeTransferDecision({
      proposalId: "tr-worked-b-a",
      action: "approve",
      requestedUnits: 45,
      session: { viewerId: "analyst", isAnalyst: true, signedDemo: true, authenticated: false, mode: "demo" },
    });
    expect(overQty.ok).toBe(false);
    expect(overQty.statusCode).toBe(400);

    // Valid approval deducts donor, credits receiver, and updates receiver risk
    const approved = executeTransferDecision({
      proposalId: "tr-worked-b-a",
      action: "approve",
      requestedUnits: 30,
      session: { viewerId: "fac-a", isAnalyst: false, signedDemo: true, authenticated: false, mode: "demo" },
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

    const identity = runLocalizedScenario({
      demandMultiplier: 1.0,
      leadTimeDeltaDays: 0,
      affectedAreas: ["All"],
      horizonDays: 14,
    });
    expect(identity.after.avgStockoutProbPct).toBe(identity.before.avgStockoutProbPct);
    expect(identity.after.atRisk7Days).toBe(identity.before.atRisk7Days);
  });

  it("signs and verifies session tokens and rejects tampering or expiration", () => {
    const token = signSessionToken("ret-hebbal-hosp");
    expect(verifySessionToken(token)).toBe("ret-hebbal-hosp");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
    expect(verifySessionToken("invalid.token")).toBeNull();

    const expiredToken = signSessionToken("ret-hebbal-hosp", -1000);
    expect(verifySessionToken(expiredToken)).toBeNull();
  });

  it("rejects cross-origin and non-JSON mutation requests at API handler boundary", async () => {
    const { NextRequest } = await import("next/server");
    const { verifyMutationSecurity } = await import("../lib/security/csrf");

    const badContentType = new NextRequest("http://localhost:3000/api/holds", {
      method: "POST",
      headers: { "content-type": "text/plain", host: "localhost:3000" },
      body: "{}",
    });
    expect(verifyMutationSecurity(badContentType)?.status).toBe(415);

    const badOrigin = new NextRequest("http://localhost:3000/api/holds", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost:3000",
        origin: "https://evil.example",
      },
      body: "{}",
    });
    expect(verifyMutationSecurity(badOrigin)?.status).toBe(403);

    const okReq = new NextRequest("http://localhost:3000/api/holds", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
      body: "{}",
    });
    expect(verifyMutationSecurity(okReq)).toBeNull();

    const noOriginReq = new NextRequest("http://localhost:3000/api/holds", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost:3000" },
      body: "{}",
    });
    expect(verifyMutationSecurity(noOriginReq)?.status).toBe(403);

    const secFetchReq = new NextRequest("http://localhost:3000/api/holds", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost:3000",
        "sec-fetch-site": "same-origin",
      },
      body: "{}",
    });
    expect(verifyMutationSecurity(secFetchReq)).toBeNull();

    const spoofedMediaType = new NextRequest("http://localhost:3000/api/holds", {
      method: "POST",
      headers: {
        "content-type": "text/plain;application/json",
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
      body: "{}",
    });
    expect(verifyMutationSecurity(spoofedMediaType)?.status).toBe(415);
  });

  it("ignores ?viewer= and unsigned medsurge_viewer cookie and defaults anonymous", async () => {
    const { resolveViewerSession, getSessionSecret } = await import("@/lib/security/session");
    const { isSignedSession } = await import("@/lib/security/authorization");

    const spoofedQuery = new NextRequest("http://localhost:3000/api/risk?viewer=ret-yelahanka");
    const s1 = await resolveViewerSession(spoofedQuery);
    expect(s1.viewerId).toBe("anonymous");
    expect(s1.isAnalyst).toBe(false);
    expect(isSignedSession(s1)).toBe(false);

    const spoofedCookie = new NextRequest("http://localhost:3000/api/risk", {
      headers: { cookie: "medsurge_viewer=analyst" },
    });
    const s2 = await resolveViewerSession(spoofedCookie);
    expect(s2.viewerId).toBe("anonymous");
    expect(s2.isAnalyst).toBe(false);
    expect(isSignedSession(s2)).toBe(false);

    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.MEDSURGE_SESSION_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.MEDSURGE_SESSION_SECRET;
      expect(() => getSessionSecret()).toThrow(/32 characters/);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.MEDSURGE_SESSION_SECRET = prevSecret;
      else delete process.env.MEDSURGE_SESSION_SECRET;
    }
  });

  it("ignores x-forwarded-for unless TRUST_PROXY=1 and keys anonymous users by IP", async () => {
    const { getClientIp, getClientKey } = await import("@/lib/security/rate-limit");
    const req = new NextRequest("http://localhost:3000/api/risk", {
      headers: { host: "localhost:3000", "x-forwarded-for": "1.2.3.4" },
    });
    const prevTrust = process.env.TRUST_PROXY;
    try {
      delete process.env.TRUST_PROXY;
      expect(getClientIp(req)).toBe("anon");
      expect(getClientKey(req, "risk", "anonymous")).toBe("risk:ip:anon");
      expect(getClientKey(req, "risk", "ret-hebbal-hosp")).toBe("risk:viewer:ret-hebbal-hosp");

      process.env.TRUST_PROXY = "1";
      expect(getClientIp(req)).toBe("1.2.3.4");
    } finally {
      if (prevTrust !== undefined) process.env.TRUST_PROXY = prevTrust;
      else delete process.env.TRUST_PROXY;
    }
  });

  it("blocks facility viewer from requesting decision brief for another facility", async () => {
    const { buildDecisionBrief } = await import("@/lib/services/decision-service");
    await expect(
      buildDecisionBrief({
        viewerId: "ret-hebbal-hosp",
        subjectType: "risk",
        subjectId: "ret-yelahanka::itm-insulin-1",
      })
    ).rejects.toThrow(/Not authorized/);
  });
});
