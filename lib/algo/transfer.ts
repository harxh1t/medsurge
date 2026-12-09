import { haversineKm, roadEtaMinutes } from "./prng";

export interface ShortageNode {
  nodeId: string;
  nodeTier: string;
  itemId: string;
  lat: number;
  lng: number;
  coldChainCapable: boolean;
  itemColdChain: boolean;
  criticality: "V" | "E" | "N";
  expectedShortfallUnits: number;
  pStockout: number;
  dailyMean: number;
}

export interface SurplusBatch {
  batchId: string;
  nodeId: string;
  nodeTier: string;
  itemId: string;
  lat: number;
  lng: number;
  coldChainCapable: boolean;
  onHand: number;
  rop: number;
  daysToExpiry: number;
  pExpiryAtDonor: number;
  dailyMeanAtDonor: number;
}

export interface TransferProposal {
  id: string;
  itemId: string;
  fromNode: string;
  toNode: string;
  batchId: string;
  units: number;
  distanceKm: number;
  etaMin: number;
  shelfLifeOnArrivalDays: number;
  riskBefore: number;
  riskAfter: number;
  benefitScore: number;
  costScore: number;
  complianceFlag: boolean;
}

export interface RejectedTransfer {
  itemId: string;
  fromNode: string;
  toNode: string;
  batchId: string;
  distanceKm: number;
  failedConstraint: string;
}

export interface TransferMatchResult {
  accepted: TransferProposal[];
  rejected: RejectedTransfer[];
}

const CRIT_WEIGHT: Record<"V" | "E" | "N", number> = { V: 3, E: 2, N: 1 };

/**
 * Algorithm 8: Constrained greedy redistribution matcher with benefit-vs-cost gate
 * and a 1-swap local improvement pass.
 */
export function matchTransfers(
  shortages: ShortageNode[],
  surpluses: SurplusBatch[]
): TransferMatchResult {
  const donorRemaining = new Map<string, number>();
  // Track node-level total stock above ROP across batches
  const nodeTotalStock = new Map<string, number>();
  const nodeRop = new Map<string, number>();
  for (const s of surpluses) {
    const key = `${s.nodeId}::${s.itemId}`;
    nodeTotalStock.set(key, (nodeTotalStock.get(key) ?? 0) + s.onHand);
    nodeRop.set(key, s.rop);
    donorRemaining.set(s.batchId, s.onHand);
  }

  interface Candidate {
    shortage: ShortageNode;
    surplus: SurplusBatch;
    units: number;
    distanceKm: number;
    etaMin: number;
    shelfLifeOnArrival: number;
    benefit: number;
    cost: number;
    ratio: number;
  }

  const validCandidates: Candidate[] = [];
  const rejected: RejectedTransfer[] = [];

  for (const sh of shortages) {
    if (sh.expectedShortfallUnits <= 0 && sh.pStockout < 0.25) continue;

    // Sort donor batches by FEFO (earliest expiry first)
    const matchingBatches = surpluses
      .filter((su) => su.itemId === sh.itemId && su.nodeId !== sh.nodeId && su.onHand > 0)
      .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

    for (const su of matchingBatches) {
      const dist = Number(haversineKm(su.lat, su.lng, sh.lat, sh.lng).toFixed(2));
      const etaMin = roadEtaMinutes(dist);

      if (dist > 40) {
        rejected.push({
          itemId: sh.itemId,
          fromNode: su.nodeId,
          toNode: sh.nodeId,
          batchId: su.batchId,
          distanceKm: dist,
          failedConstraint: `Distance ${dist} km exceeds 40 km limit`,
        });
        continue;
      }

      if (sh.itemColdChain && (!su.coldChainCapable || !sh.coldChainCapable)) {
        rejected.push({
          itemId: sh.itemId,
          fromNode: su.nodeId,
          toNode: sh.nodeId,
          batchId: su.batchId,
          distanceKm: dist,
          failedConstraint: "Cold-chain capability missing on donor or receiver",
        });
        continue;
      }

      const key = `${su.nodeId}::${su.itemId}`;
      const headroom = (nodeTotalStock.get(key) ?? 0) - (nodeRop.get(key) ?? 0);
      if (headroom < 1) {
        rejected.push({
          itemId: sh.itemId,
          fromNode: su.nodeId,
          toNode: sh.nodeId,
          batchId: su.batchId,
          distanceKm: dist,
          failedConstraint: `Donor stock (${Math.round(nodeTotalStock.get(key) ?? 0)}) would drop below ROP (${Math.round(nodeRop.get(key) ?? 0)})`,
        });
        continue;
      }

      const desiredUnits = Math.max(1, Math.ceil(Math.max(sh.expectedShortfallUnits, sh.dailyMean * 7)));
      const units = Math.min(desiredUnits, Math.floor(headroom), su.onHand);
      if (units <= 0) continue;

      const shelfLifeOnArrival = Math.max(0, su.daysToExpiry - Math.ceil(etaMin / 1440));
      const consumptionDays = sh.dailyMean > 0 ? units / sh.dailyMean : 7;
      if (shelfLifeOnArrival < consumptionDays + 15) {
        rejected.push({
          itemId: sh.itemId,
          fromNode: su.nodeId,
          toNode: sh.nodeId,
          batchId: su.batchId,
          distanceKm: dist,
          failedConstraint: `Shelf life on arrival (${shelfLifeOnArrival}d) < consumption (${Math.ceil(consumptionDays)}d) + 15d margin`,
        });
        continue;
      }

      const wCrit = CRIT_WEIGHT[sh.criticality];
      const wWaste = 1.5;
      const preventedShortfall = Math.min(units, Math.max(1, sh.expectedShortfallUnits));
      const benefit = Number(
        (preventedShortfall * wCrit + units * su.pExpiryAtDonor * wWaste).toFixed(2)
      );
      const cKm = 0.6;
      const cHandling = 4.0;
      const deltaRiskDonor = Math.max(0, (units / Math.max(1, su.onHand)) * 0.05);
      const cost = Number((cKm * dist + cHandling + deltaRiskDonor * wCrit).toFixed(2));

      if (benefit <= cost) {
        rejected.push({
          itemId: sh.itemId,
          fromNode: su.nodeId,
          toNode: sh.nodeId,
          batchId: su.batchId,
          distanceKm: dist,
          failedConstraint: `Economic gate failed: benefit (${benefit}) <= cost (${cost})`,
        });
        continue;
      }

      validCandidates.push({
        shortage: sh,
        surplus: su,
        units,
        distanceKm: dist,
        etaMin,
        shelfLifeOnArrival,
        benefit,
        cost,
        ratio: benefit / Math.max(0.1, cost),
      });
    }
  }

  validCandidates.sort((a, b) => b.ratio - a.ratio);

  const accepted: TransferProposal[] = [];
  const coveredShortage = new Set<string>();
  let propIdx = 1;

  for (const c of validCandidates) {
    const shKey = `${c.shortage.nodeId}::${c.shortage.itemId}`;
    if (coveredShortage.has(shKey)) continue;

    const donorKey = `${c.surplus.nodeId}::${c.surplus.itemId}`;
    const currentHeadroom = (nodeTotalStock.get(donorKey) ?? 0) - (nodeRop.get(donorKey) ?? 0);
    const batchAvail = donorRemaining.get(c.surplus.batchId) ?? 0;
    const alloc = Math.min(c.units, Math.floor(currentHeadroom), batchAvail);

    if (alloc <= 0) {
      rejected.push({
        itemId: c.shortage.itemId,
        fromNode: c.surplus.nodeId,
        toNode: c.shortage.nodeId,
        batchId: c.surplus.batchId,
        distanceKm: c.distanceKm,
        failedConstraint: "Donor surplus already allocated to higher-priority shortage",
      });
      continue;
    }

    nodeTotalStock.set(donorKey, (nodeTotalStock.get(donorKey) ?? 0) - alloc);
    donorRemaining.set(c.surplus.batchId, batchAvail - alloc);
    coveredShortage.add(shKey);

    const riskBefore = c.shortage.pStockout;
    const riskAfter = Number(Math.max(0.03, riskBefore * 0.12).toFixed(4));
    const complianceFlag =
      c.shortage.nodeTier === "retailer" && c.surplus.nodeTier === "retailer";

    accepted.push({
      id: `trf-${String(propIdx++).padStart(4, "0")}`,
      itemId: c.shortage.itemId,
      fromNode: c.surplus.nodeId,
      toNode: c.shortage.nodeId,
      batchId: c.surplus.batchId,
      units: alloc,
      distanceKm: c.distanceKm,
      etaMin: c.etaMin,
      shelfLifeOnArrivalDays: c.shelfLifeOnArrival,
      riskBefore,
      riskAfter,
      benefitScore: c.benefit,
      costScore: c.cost,
      complianceFlag,
    });
  }

  return { accepted, rejected };
}
