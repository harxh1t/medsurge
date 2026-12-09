export type Criticality = "V" | "E" | "N";

export interface ReorderInput {
  dailyMean: number;
  dailyStd: number;
  leadDaysMean: number;
  leadDaysStd: number;
  reviewDays?: number;
  criticality: Criticality;
  onHand: number;
  inTransit: number;
  daysToExpiry?: number;
  referenceDate?: string;
}

export interface ReorderOutput {
  rop: number;
  orderUpTo: number;
  suggestedQty: number;
  orderByDate: string;
  serviceLevel: number;
}

const SERVICE_Z: Record<Criticality, { level: number; z: number }> = {
  V: { level: 0.99, z: 2.33 },
  E: { level: 0.95, z: 1.65 },
  N: { level: 0.9, z: 1.28 },
};

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(days)));
  return d.toISOString().slice(0, 10);
}

/**
 * Algorithm 6: Base-stock reorder policy with service level set by VEN criticality.
 * Caps suggestedQty at forecast consumption before batch expiry.
 */
export function computeReorderPolicy(input: ReorderInput): ReorderOutput {
  const reviewDays = input.reviewDays ?? 7;
  const { level, z } = SERVICE_Z[input.criticality];

  const muLt = Math.max(0, input.dailyMean * input.leadDaysMean);
  const sigmaLt = Math.sqrt(
    Math.max(
      0,
      input.leadDaysMean * input.dailyStd * input.dailyStd +
        input.dailyMean * input.dailyMean * input.leadDaysStd * input.leadDaysStd
    )
  );

  const rop = Number((muLt + z * sigmaLt).toFixed(2));
  const orderUpTo = Number((rop + input.dailyMean * reviewDays).toFixed(2));

  const rawSuggested = Math.max(0, Math.ceil(orderUpTo - input.onHand - input.inTransit));
  const expiryCap =
    input.daysToExpiry !== undefined
      ? Math.max(0, Math.floor(input.dailyMean * input.daysToExpiry))
      : rawSuggested;
  const suggestedQty = Math.min(rawSuggested, expiryCap);

  const daysAboveRop =
    input.dailyMean > 0
      ? Math.max(0, (input.onHand + input.inTransit - rop) / input.dailyMean)
      : 30;
  const orderByDate = addDays(input.referenceDate ?? "2026-12-09", daysAboveRop);

  return {
    rop,
    orderUpTo,
    suggestedQty,
    orderByDate,
    serviceLevel: level,
  };
}
