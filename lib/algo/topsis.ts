export interface TopsisCriterion {
  key: string;
  label: string;
  weight: number;
  type: "benefit" | "cost";
}

export interface TopsisResult<T> {
  row: T;
  score: number;
  dPlus: number;
  dMinus: number;
  contributions: Record<string, number>;
}

/**
 * Algorithm 9: TOPSIS multi-criteria vendor ranking for Normal search mode.
 *
 * Vector-normalizes each criterion, applies weights, computes Euclidean distance
 * to ideal best (d^+) and ideal worst (d^-), and returns closeness score
 * `C_i = d^- / (d^+ + d^-)` plus per-criterion contributions.
 *
 * @param rows - Candidate vendor rows with numeric scoring fields.
 * @param criteria - Weighted benefit/cost criteria definitions.
 * @returns Candidates sorted descending by TOPSIS closeness score.
 * @complexity O(n * m) where n = rows, m = criteria.
 */
export function rankTopsis<T extends Record<string, unknown>>(
  rows: T[],
  criteria: TopsisCriterion[]
): TopsisResult<T>[] {
  if (rows.length === 0) return [];

  const totalW = criteria.reduce((a, c) => a + Math.max(0, c.weight), 0) || 1;
  const weights = criteria.map((c) => Math.max(0, c.weight) / totalW);

  // Vector normalisation
  const norms = criteria.map((c) => {
    const sqSum = rows.reduce((acc, r) => acc + Number(r[c.key] ?? 0) ** 2, 0);
    return Math.sqrt(sqSum) || 1;
  });

  const weighted = rows.map((r) =>
    criteria.map((c, j) => (Number(r[c.key] ?? 0) / norms[j]) * weights[j])
  );

  const idealPlus = criteria.map((c, j) => {
    const col = weighted.map((row) => row[j]);
    return c.type === "benefit" ? Math.max(...col) : Math.min(...col);
  });

  const idealMinus = criteria.map((c, j) => {
    const col = weighted.map((row) => row[j]);
    return c.type === "benefit" ? Math.min(...col) : Math.max(...col);
  });

  const results: TopsisResult<T>[] = rows.map((row, i) => {
    let sumPlus = 0;
    let sumMinus = 0;
    const contributions: Record<string, number> = {};

    criteria.forEach((c, j) => {
      const dp = (weighted[i][j] - idealPlus[j]) ** 2;
      const dm = (weighted[i][j] - idealMinus[j]) ** 2;
      sumPlus += dp;
      sumMinus += dm;
      const denom = Math.sqrt(dp) + Math.sqrt(dm);
      contributions[c.key] = denom > 0 ? Number((Math.sqrt(dm) / denom).toFixed(3)) : 0.5;
    });

    const dPlus = Math.sqrt(sumPlus);
    const dMinus = Math.sqrt(sumMinus);
    const score = dPlus + dMinus > 0 ? Number((dMinus / (dPlus + dMinus)).toFixed(4)) : 0.5;

    return { row, score, dPlus, dMinus, contributions };
  });

  results.sort((a, b) => b.score - a.score);
  return results;
}
