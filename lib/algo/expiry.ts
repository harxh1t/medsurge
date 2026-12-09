export type ExpiryAction = "sell_first" | "transfer" | "discount" | "return" | "escalate";

export interface ExpiryAssessment {
  daysToExpiry: number;
  sellThroughProb: number;
  atRiskUnits: number;
  flagged: boolean;
  recommendedAction: ExpiryAction;
}

/**
 * Algorithm 7: Sell-through probability before expiry + FEFO action ladder.
 * Flags when daysToExpiry <= 60 and sellThroughProb < 0.7.
 */
export function assessExpiryRisk(
  batchUnits: number,
  daysToExpiry: number,
  dailyMean: number,
  dailyStd: number,
  hasTransferCandidate = false
): ExpiryAssessment {
  if (batchUnits <= 0 || daysToExpiry <= 0) {
    return {
      daysToExpiry,
      sellThroughProb: 0,
      atRiskUnits: Math.max(0, batchUnits),
      flagged: batchUnits > 0,
      recommendedAction: "escalate",
    };
  }

  const expectedDemand = Math.max(0, dailyMean * daysToExpiry);
  const stdDemand = Math.max(0.5, dailyStd * Math.sqrt(daysToExpiry));
  // Normal approximation to P(sum demand >= batchUnits)
  const z = (expectedDemand - batchUnits) / stdDemand;
  // Logistic approximation to standard normal CDF
  const sellThroughProb = Number((1 / (1 + Math.exp(-1.702 * z))).toFixed(4));
  const atRiskUnits = Math.max(0, Math.round(batchUnits - expectedDemand));
  const flagged = daysToExpiry <= 60 && sellThroughProb < 0.7;

  let recommendedAction: ExpiryAction = "sell_first";
  if (flagged || sellThroughProb < 0.7) {
    if (hasTransferCandidate && daysToExpiry >= 20) {
      recommendedAction = "transfer";
    } else if (daysToExpiry >= 30) {
      recommendedAction = "discount";
    } else if (daysToExpiry >= 14) {
      recommendedAction = "return";
    } else {
      recommendedAction = "escalate";
    }
  }

  return {
    daysToExpiry,
    sellThroughProb,
    atRiskUnits,
    flagged,
    recommendedAction,
  };
}
