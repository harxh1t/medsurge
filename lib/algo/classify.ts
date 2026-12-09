export type DemandClass = "smooth" | "erratic" | "intermittent" | "lumpy";

export interface DemandClassification {
  adi: number;
  cv2: number;
  demandClass: DemandClass;
  chosenMethod: "holt_seasonal" | "croston_sba";
}

/**
 * Algorithm 2: Syntetos-Boylan-Croston ADI / CV^2 demand classification.
 * Cutoffs: ADI = 1.32, CV^2 = 0.49.
 */
export function classifyDemand(series: number[]): DemandClassification {
  const nonZero = series.filter((v) => v > 0);
  if (nonZero.length === 0) {
    return {
      adi: series.length || 1,
      cv2: 0,
      demandClass: "intermittent",
      chosenMethod: "croston_sba",
    };
  }

  const adi = series.length / nonZero.length;
  const mean = nonZero.reduce((a, b) => a + b, 0) / nonZero.length;
  const variance =
    nonZero.reduce((acc, v) => acc + (v - mean) ** 2, 0) / nonZero.length;
  const cv2 = mean > 0 ? variance / (mean * mean) : 0;

  let demandClass: DemandClass;
  if (adi < 1.32 && cv2 < 0.49) {
    demandClass = "smooth";
  } else if (adi < 1.32 && cv2 >= 0.49) {
    demandClass = "erratic";
  } else if (adi >= 1.32 && cv2 < 0.49) {
    demandClass = "intermittent";
  } else {
    demandClass = "lumpy";
  }

  const chosenMethod =
    demandClass === "smooth" || demandClass === "erratic"
      ? "holt_seasonal"
      : "croston_sba";

  return {
    adi: Number(adi.toFixed(3)),
    cv2: Number(cv2.toFixed(3)),
    demandClass,
    chosenMethod,
  };
}
