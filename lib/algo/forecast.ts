export interface ForecastOutput {
  points: number[];
  lo: number[];
  hi: number[];
  residuals: number[];
  backtestMape: number;
  alpha: number;
  beta?: number;
  seasonalIndices?: number[];
}

function fitHolt(
  deseasonalised: number[],
  alpha: number,
  beta: number
): { levels: number[]; trends: number[]; fitted: number[] } {
  const n = deseasonalised.length;
  const levels = new Array<number>(n);
  const trends = new Array<number>(n);
  const fitted = new Array<number>(n);

  levels[0] = deseasonalised[0] || 0;
  trends[0] = n > 1 ? deseasonalised[1] - deseasonalised[0] : 0;
  fitted[0] = levels[0];

  for (let t = 1; t < n; t++) {
    const forecastT = levels[t - 1] + trends[t - 1];
    fitted[t] = Math.max(0, forecastT);
    const l = alpha * deseasonalised[t] + (1 - alpha) * forecastT;
    const b = beta * (l - levels[t - 1]) + (1 - beta) * trends[t - 1];
    levels[t] = l;
    trends[t] = b;
  }
  return { levels, trends, fitted };
}

/**
 * Algorithm 3: Classical multiplicative decomposition + Holt's linear trend
 * on the deseasonalised series, with alpha/beta grid search (0.1..0.5) minimising
 * backtest MAPE on the last 26 weeks.
 */
export function holtSeasonal(
  series: number[],
  period = 52,
  horizon = 12
): ForecastOutput {
  const n = series.length;
  if (n === 0) {
    return {
      points: new Array(horizon).fill(0),
      lo: new Array(horizon).fill(0),
      hi: new Array(horizon).fill(0),
      residuals: [],
      backtestMape: 0,
      alpha: 0.2,
      beta: 0.1,
    };
  }

  // Centred moving average over period (or series length if shorter)
  const effPeriod = Math.min(period, Math.max(4, n));
  const half = Math.floor(effPeriod / 2);
  const ma = new Array<number>(n).fill(0);
  const globalMean = Math.max(0.01, series.reduce((a, b) => a + b, 0) / n);

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - half);
    const end = Math.min(n - 1, i + half);
    let sum = 0;
    for (let j = start; j <= end; j++) sum += series[j];
    ma[i] = Math.max(0.01, sum / (end - start + 1));
  }

  // Seasonal indices per week-of-year, smoothed with 3-week MA and normalised to sum = effPeriod
  const rawBuckets = Array.from({ length: effPeriod }, () => [] as number[]);
  for (let i = 0; i < n; i++) {
    rawBuckets[i % effPeriod].push(series[i] / ma[i]);
  }
  const rawS = rawBuckets.map((b) =>
    b.length > 0 ? b.reduce((a, c) => a + c, 0) / b.length : 1
  );
  const smoothedS = rawS.map((_, idx) => {
    const prev = rawS[(idx - 1 + effPeriod) % effPeriod];
    const curr = rawS[idx];
    const next = rawS[(idx + 1) % effPeriod];
    return Math.max(0.2, (prev + curr + next) / 3);
  });
  const sSum = smoothedS.reduce((a, b) => a + b, 0) || effPeriod;
  const seasonalIndices = smoothedS.map((v) => (v * effPeriod) / sSum);

  const deseasonalised = series.map((v, i) => v / seasonalIndices[i % effPeriod]);

  // Grid search alpha, beta in [0.1, 0.2, 0.3, 0.4, 0.5]
  const grid = [0.1, 0.2, 0.3, 0.4, 0.5];
  const backtestLen = Math.min(26, Math.max(4, Math.floor(n / 3)));
  let bestAlpha = 0.2;
  let bestBeta = 0.1;
  let bestMape = Infinity;

  for (const a of grid) {
    for (const b of grid) {
      const { fitted } = fitHolt(deseasonalised, a, b);
      let mapeSum = 0;
      let count = 0;
      for (let t = n - backtestLen; t < n; t++) {
        const pred = Math.max(0, fitted[t] * seasonalIndices[t % effPeriod]);
        const actual = series[t];
        if (actual > 0) {
          mapeSum += Math.abs(actual - pred) / actual;
          count++;
        }
      }
      const mape = count > 0 ? (mapeSum / count) * 100 : 0;
      if (mape < bestMape) {
        bestMape = mape;
        bestAlpha = a;
        bestBeta = b;
      }
    }
  }

  const { levels, trends, fitted } = fitHolt(deseasonalised, bestAlpha, bestBeta);
  const lastLevel = levels[n - 1];
  const lastTrend = trends[n - 1];

  const residuals = series.map((v, t) => v - fitted[t] * seasonalIndices[t % effPeriod]);
  const resStd = Math.sqrt(
    residuals.reduce((acc, r) => acc + r * r, 0) / Math.max(1, residuals.length)
  );

  const points: number[] = [];
  const lo: number[] = [];
  const hi: number[] = [];
  for (let h = 1; h <= horizon; h++) {
    const sIdx = seasonalIndices[(n - 1 + h) % effPeriod];
    const p = Math.max(0, (lastLevel + h * lastTrend) * sIdx);
    const band = 1.645 * resStd * Math.sqrt(1 + (h - 1) * 0.08);
    points.push(Number(p.toFixed(2)));
    lo.push(Number(Math.max(0, p - band).toFixed(2)));
    hi.push(Number((p + band).toFixed(2)));
  }

  if (!Number.isFinite(bestMape)) bestMape = (resStd / globalMean) * 100;

  return {
    points,
    lo,
    hi,
    residuals,
    backtestMape: Number(bestMape.toFixed(2)),
    alpha: bestAlpha,
    beta: bestBeta,
    seasonalIndices,
  };
}

/**
 * Algorithm 4: Croston's method with Syntetos-Boylan Approximation (SBA).
 * y_hat = (1 - alpha / 2) * (z_t / p_t)
 */
export function crostonSBA(
  series: number[],
  alpha = 0.1,
  horizon = 12
): ForecastOutput {
  const n = series.length;
  if (n === 0) {
    return {
      points: new Array(horizon).fill(0),
      lo: new Array(horizon).fill(0),
      hi: new Array(horizon).fill(0),
      residuals: [],
      backtestMape: 0,
      alpha,
    };
  }

  const firstNz = series.findIndex((v) => v > 0);
  if (firstNz === -1) {
    return {
      points: new Array(horizon).fill(0),
      lo: new Array(horizon).fill(0),
      hi: new Array(horizon).fill(0),
      residuals: new Array(n).fill(0),
      backtestMape: 0,
      alpha,
    };
  }

  let z = series[firstNz];
  let p = 1;
  let q = 1;
  const fitted = new Array<number>(n).fill(0);

  for (let t = 0; t < n; t++) {
    const rate = (1 - alpha / 2) * (z / Math.max(1, p));
    fitted[t] = rate;
    if (series[t] > 0) {
      z = alpha * series[t] + (1 - alpha) * z;
      p = alpha * q + (1 - alpha) * p;
      q = 1;
    } else {
      q += 1;
    }
  }

  const sbaRate = Math.max(0, (1 - alpha / 2) * (z / Math.max(1, p)));
  const residuals = series.map((v, t) => v - fitted[t]);
  const resStd = Math.sqrt(
    residuals.reduce((acc, r) => acc + r * r, 0) / Math.max(1, residuals.length)
  );

  const backtestLen = Math.min(26, Math.max(4, Math.floor(n / 3)));
  let mapeSum = 0;
  let count = 0;
  for (let t = n - backtestLen; t < n; t++) {
    if (series[t] > 0) {
      mapeSum += Math.abs(series[t] - fitted[t]) / series[t];
      count++;
    }
  }
  const backtestMape = count > 0 ? (mapeSum / count) * 100 : 0;

  const points = new Array<number>(horizon).fill(Number(sbaRate.toFixed(2)));
  const lo = points.map((pt) => Number(Math.max(0, pt - 1.645 * resStd).toFixed(2)));
  const hi = points.map((pt) => Number((pt + 1.645 * resStd).toFixed(2)));

  return {
    points,
    lo,
    hi,
    residuals,
    backtestMape: Number(backtestMape.toFixed(2)),
    alpha,
  };
}
