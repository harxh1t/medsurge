export interface OutbreakPoint {
  index: number;
  residual: number;
  ewma: number;
  cusum: number;
  alert: boolean;
}

export interface OutbreakResult {
  alertIndex: number | null;
  points: OutbreakPoint[];
}

/**
 * Algorithm 12: EWMA with CUSUM accumulator over seasonal residuals.
 * z_t = lambda * r_t + (1 - lambda) * z_{t-1}
 * C_t = max(0, C_{t-1} + z_t - k)
 */
export function detectOutbreak(
  residuals: number[],
  lambda = 0.3,
  k = 8,
  h = 25
): OutbreakResult {
  let z = 0;
  let c = 0;
  let alertIndex: number | null = null;
  const points: OutbreakPoint[] = [];

  for (let i = 0; i < residuals.length; i++) {
    const r = residuals[i];
    z = lambda * r + (1 - lambda) * z;
    c = Math.max(0, c + z - k);
    const alert = c > h;
    if (alert && alertIndex === null) {
      alertIndex = i;
    }
    points.push({
      index: i,
      residual: Number(r.toFixed(2)),
      ewma: Number(z.toFixed(2)),
      cusum: Number(c.toFixed(2)),
      alert,
    });
  }

  return { alertIndex, points };
}
