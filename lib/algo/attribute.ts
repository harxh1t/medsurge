export type CauseCode =
  | "demand_spike"
  | "supplier_delay"
  | "late_ordering"
  | "substitution_spillover"
  | "under_forecast";

export interface AttributionInput {
  latestResidual: number;
  residualStd: number;
  actualLeadDays: number;
  promisedLeadDays: number;
  orderPlacedAfterRop: boolean;
  equivalentBrandStockoutSameWeek: boolean;
}

export interface AttributionResult {
  causeCode: CauseCode;
  triggers: string[];
}

/**
 * Deterministic cause attribution decision tree, evaluated in order:
 * 1. forecast residual > 2*sigma -> demand_spike
 * 2. actual lead time > promised -> supplier_delay
 * 3. order placed after ROP was crossed -> late_ordering
 * 4. equivalent brand stocked out same week -> substitution_spillover
 * 5. otherwise -> under_forecast
 */
export function attributeCause(input: AttributionInput): AttributionResult {
  if (input.residualStd > 0 && input.latestResidual > 2 * input.residualStd) {
    return {
      causeCode: "demand_spike",
      triggers: [
        `Latest residual (+${input.latestResidual.toFixed(1)}) exceeded 2σ (${(2 * input.residualStd).toFixed(1)})`,
      ],
    };
  }
  if (input.actualLeadDays > input.promisedLeadDays + 0.5) {
    return {
      causeCode: "supplier_delay",
      triggers: [
        `Actual lead time (${input.actualLeadDays.toFixed(1)}d) exceeded promised (${input.promisedLeadDays.toFixed(1)}d)`,
      ],
    };
  }
  if (input.orderPlacedAfterRop) {
    return {
      causeCode: "late_ordering",
      triggers: ["Replenishment order was placed after stock crossed Reorder Point"],
    };
  }
  if (input.equivalentBrandStockoutSameWeek) {
    return {
      causeCode: "substitution_spillover",
      triggers: ["Equivalent brand in same salt group stocked out in the same week"],
    };
  }
  return {
    causeCode: "under_forecast",
    triggers: ["Observed demand drifted above baseline forecast without single-week spike"],
  };
}
