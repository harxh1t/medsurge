export interface MedicineSpec {
  id: string;
  brandName: string;
  saltComposition: string;
  strength: string;
  dosageForm: string;
  releaseType: string;
  doctorPreferredShare?: number;
}

export interface SubstituteMatch {
  candidate: MedicineSpec;
  matchPct: number;
}

export interface RejectedSubstitute {
  candidate: MedicineSpec;
  failedField: "salt_composition" | "strength" | "dosage_form" | "release_type";
  reason: string;
}

export interface SubstituteEvaluation {
  survivors: SubstituteMatch[];
  rejected: RejectedSubstitute[];
}

/**
 * Algorithm 11: Hard rule gate on salt composition, strength, dosage form and release type,
 * followed by weighted match % (salt 40, strength 25, form 20, release_type 15).
 */
export function evaluateSubstitutes(
  target: MedicineSpec,
  candidates: MedicineSpec[]
): SubstituteEvaluation {
  const survivors: SubstituteMatch[] = [];
  const rejected: RejectedSubstitute[] = [];

  const norm = (s: string) => s.trim().toLowerCase();

  for (const cand of candidates) {
    if (cand.id === target.id) continue;

    if (norm(cand.saltComposition) !== norm(target.saltComposition)) {
      rejected.push({
        candidate: cand,
        failedField: "salt_composition",
        reason: `Salt mismatch: "${cand.saltComposition}" vs required "${target.saltComposition}" (salt_composition)`,
      });
      continue;
    }
    if (norm(cand.strength) !== norm(target.strength)) {
      rejected.push({
        candidate: cand,
        failedField: "strength",
        reason: `Strength mismatch: "${cand.strength}" vs required "${target.strength}" (strength)`,
      });
      continue;
    }
    if (norm(cand.dosageForm) !== norm(target.dosageForm)) {
      rejected.push({
        candidate: cand,
        failedField: "dosage_form",
        reason: `Dosage form mismatch: "${cand.dosageForm}" vs required "${target.dosageForm}" (dosage_form)`,
      });
      continue;
    }
    if (norm(cand.releaseType) !== norm(target.releaseType)) {
      rejected.push({
        candidate: cand,
        failedField: "release_type",
        reason: `Release type mismatch: "${cand.releaseType}" vs required "${target.releaseType}" (release_type)`,
      });
      continue;
    }

    // All 4 hard gates passed -> 40 + 25 + 20 + 15 = 100%
    const matchPct = 40 + 25 + 20 + 15;
    survivors.push({ candidate: cand, matchPct });
  }

  survivors.sort((a, b) => {
    if (b.matchPct !== a.matchPct) return b.matchPct - a.matchPct;
    return (b.candidate.doctorPreferredShare ?? 0) - (a.candidate.doctorPreferredShare ?? 0);
  });

  return { survivors, rejected };
}
