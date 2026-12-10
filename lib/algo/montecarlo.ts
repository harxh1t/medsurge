import { createRng } from "./prng";

export interface MonteCarloResult {
  pStockout: number;
  expectedShortfallUnits: number;
  medianDaysOfCover: number;
}

/**
 * Algorithm 5: Residual bootstrap + Monte Carlo simulation over empirical lead time.
 *
 * Simulates `dailyDemand = max(0, dailyForecast + sampledResidual)` across each
 * trial's sampled supplier lead time to estimate stockout probability, expected
 * shortfall units, and median days of cover.
 *
 * @param stock - Current available inventory (units >= 0).
 * @param dailyForecast - Expected daily consumption rate (units/day >= 0).
 * @param residuals - Historical weekly/daily forecast residuals for bootstrap sampling.
 * @param leadTimeSamples - Empirical supplier delivery lead times (days >= 1).
 * @param trials - Number of Monte Carlo iterations (default 2000).
 * @returns Stockout probability in [0, 1], expected shortfall (units), and median cover (days).
 * @complexity O(trials * avgLeadDays)
 */
export function simulateStockout(
  stock: number,
  dailyForecast: number,
  residuals: number[],
  leadTimeSamples: number[],
  trials = 2000,
  seed = 20261209
): MonteCarloResult {
  if (dailyForecast <= 0 && residuals.every((r) => r <= 0)) {
    return {
      pStockout: 0,
      expectedShortfallUnits: 0,
      medianDaysOfCover: stock > 0 ? 90 : 0,
    };
  }

  const rng = createRng(seed);
  const resPool = residuals.length > 0 ? residuals : [0];
  const ltPool = leadTimeSamples.length > 0 ? leadTimeSamples : [3];

  let stockoutTrials = 0;
  let totalShortfall = 0;
  const daysToZeroList: number[] = [];
  const maxSimDays = 60;

  for (let t = 0; t < trials; t++) {
    const lt = Math.max(1, Math.round(ltPool[Math.floor(rng() * ltPool.length)]));
    let rem = stock;
    let daysToZero = maxSimDays;
    let hitZeroInLt = false;
    let unmetInLt = 0;

    for (let d = 1; d <= maxSimDays; d++) {
      const res = resPool[Math.floor(rng() * resPool.length)];
      const demand = Math.max(0, dailyForecast + res);
      if (rem <= 0 && daysToZero === maxSimDays) {
        daysToZero = d - 1;
      }
      if (d <= lt) {
        if (rem < demand) {
          hitZeroInLt = true;
          unmetInLt += demand - Math.max(0, rem);
        }
      }
      rem -= demand;
      if (rem <= 0 && daysToZero === maxSimDays) {
        daysToZero = d;
      }
      if (d > lt && daysToZero < maxSimDays) break;
    }

    if (hitZeroInLt || stock <= 0) {
      stockoutTrials++;
      totalShortfall += unmetInLt;
    }
    daysToZeroList.push(daysToZero);
  }

  daysToZeroList.sort((a, b) => a - b);
  const mid = Math.floor(daysToZeroList.length / 2);
  const medianDaysOfCover =
    daysToZeroList.length % 2 === 0
      ? (daysToZeroList[mid - 1] + daysToZeroList[mid]) / 2
      : daysToZeroList[mid];

  return {
    pStockout: Number((stockoutTrials / trials).toFixed(4)),
    expectedShortfallUnits: Number((totalShortfall / trials).toFixed(2)),
    medianDaysOfCover: Number(medianDaysOfCover.toFixed(1)),
  };
}
