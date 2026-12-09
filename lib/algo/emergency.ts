export interface EmergencyCandidate {
  vendorId: string;
  batchId: string;
  itemId: string;
  etaMin: number;
  availableUnits: number;
  substituteMatchPct: number;
  doctorPreferredShare: number;
}

/**
 * Algorithm 10: Emergency ranking — deliberately lexicographic and commercially blind.
 * Order: ETA ascending -> available units descending -> substitute match % descending -> doctor-preferred share descending.
 * Discount, credit terms, relationship and MR schemes carry ZERO weight.
 */
export function rankEmergency<T extends EmergencyCandidate>(candidates: T[]): T[] {
  return [...candidates].sort((a, b) => {
    if (a.etaMin !== b.etaMin) return a.etaMin - b.etaMin;
    if (a.availableUnits !== b.availableUnits) return b.availableUnits - a.availableUnits;
    if (a.substituteMatchPct !== b.substituteMatchPct) {
      return b.substituteMatchPct - a.substituteMatchPct;
    }
    return b.doctorPreferredShare - a.doctorPreferredShare;
  });
}
