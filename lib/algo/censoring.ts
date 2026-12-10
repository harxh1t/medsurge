/**
 * Algorithm 1: Censoring correction for stockout-zero demand weeks.
 *
 * Flags weeks where `units = 0` coincided with `stock = 0` (`censored = true`)
 * and imputes demand from the mean of nearest uncensored neighbours within +-4 weeks
 * (falling back to global uncensored mean) so stockouts do not bias forecasts downward.
 *
 * @param series - Observed weekly sales units.
 * @param censoredFlags - Parallel boolean flags marking stockout-censored weeks.
 * @returns Imputed weekly demand series of equal length.
 * @complexity O(n)
 */
export function imputeCensored(series: number[], censoredFlags: boolean[]): number[] {
  if (series.length !== censoredFlags.length) {
    throw new Error("series and censoredFlags must have equal length");
  }
  const out = [...series];
  for (let i = 0; i < out.length; i++) {
    if (!censoredFlags[i]) continue;
    // Mean of nearest uncensored neighbours within +-4 weeks (fallback to global uncensored mean)
    const neighbours: number[] = [];
    for (let offset = 1; offset <= 4; offset++) {
      if (i - offset >= 0 && !censoredFlags[i - offset]) neighbours.push(series[i - offset]);
      if (i + offset < series.length && !censoredFlags[i + offset]) neighbours.push(series[i + offset]);
    }
    if (neighbours.length > 0) {
      out[i] = Number((neighbours.reduce((a, b) => a + b, 0) / neighbours.length).toFixed(2));
    } else {
      const valid = series.filter((_, idx) => !censoredFlags[idx]);
      out[i] = valid.length > 0 ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2)) : 0;
    }
  }
  return out;
}
