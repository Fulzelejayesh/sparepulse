import type {
  CategoryCompatibilityRule,
  CategoryType,
  CompatibilityResult,
  PartSpecs,
  SpecComparisonItem,
} from "./types";

// Deterministic, rule-based compatibility matrix.
// Critical mismatches disqualify a part regardless of overall score.
// Missing critical specs result in "unverified" (never assumed compatible).
export const COMPATIBILITY_RULES: Record<CategoryType, CategoryCompatibilityRule> = {
  Bearing: {
    category: "Bearing",
    specs: [
      { key: "bore_mm", label: "Bore Diameter", weight: 30, critical: true, toleranceAbs: 0, unit: "mm" },
      { key: "od_mm", label: "Outer Diameter", weight: 30, critical: true, toleranceAbs: 0, unit: "mm" },
      { key: "width_mm", label: "Width", weight: 15, critical: false, toleranceAbs: 0.5, unit: "mm" },
      { key: "load_kn", label: "Dynamic Load", weight: 12, critical: false, tolerancePct: 10, unit: "kN" },
      { key: "rpm", label: "Max RPM", weight: 8, critical: false, tolerancePct: 10, unit: "RPM" },
      { key: "material", label: "Material", weight: 5, critical: false },
    ],
  },
  Sensor: {
    category: "Sensor",
    specs: [
      { key: "voltage_v", label: "Supply Voltage", weight: 30, critical: true, tolerancePct: 5, unit: "V" },
      { key: "output_type", label: "Output Type", weight: 30, critical: true },
      { key: "mounting", label: "Mounting Thread", weight: 20, critical: true },
      { key: "sensing_range_mm", label: "Sensing Range", weight: 12, critical: false, tolerancePct: 25, unit: "mm" },
      { key: "ip_rating", label: "IP Rating", weight: 8, critical: false },
    ],
  },
  Belt: {
    category: "Belt",
    specs: [
      { key: "belt_section", label: "Belt Section", weight: 40, critical: true },
      { key: "length_mm", label: "Pitch Length", weight: 40, critical: true, toleranceAbs: 5, unit: "mm" },
      { key: "material", label: "Material", weight: 20, critical: false },
    ],
  },
  Valve: {
    category: "Valve",
    specs: [
      { key: "voltage_v", label: "Coil Voltage", weight: 35, critical: true, toleranceAbs: 0, unit: "V" },
      { key: "port_size", label: "Port Size", weight: 30, critical: true },
      { key: "valve_type", label: "Valve Configuration", weight: 20, critical: true },
      { key: "material", label: "Body Material", weight: 15, critical: false },
    ],
  },
  Motor: {
    category: "Motor",
    specs: [
      { key: "power_hp", label: "Power Rating", weight: 30, critical: true, tolerancePct: 5, unit: "HP" },
      { key: "voltage_v", label: "Supply Voltage", weight: 25, critical: true, tolerancePct: 5, unit: "V" },
      { key: "rpm", label: "Rated RPM", weight: 20, critical: true, tolerancePct: 5, unit: "RPM" },
      { key: "mounting", label: "Mounting Frame", weight: 15, critical: true },
      { key: "current_a", label: "Full Load Current", weight: 10, critical: false, tolerancePct: 12, unit: "A" },
    ],
  },
  Electrical: {
    category: "Electrical",
    specs: [
      { key: "voltage_v", label: "Coil / Rated Voltage", weight: 40, critical: true, tolerancePct: 5, unit: "V" },
      { key: "current_a", label: "Rated Current", weight: 40, critical: true, tolerancePct: 10, unit: "A" },
      { key: "mounting", label: "Mounting", weight: 20, critical: false },
    ],
  },
  Other: {
    category: "Other",
    specs: [
      { key: "material", label: "Material", weight: 50, critical: false },
      { key: "voltage_v", label: "Voltage", weight: 50, critical: false, unit: "V" },
    ],
  },
};

function normStr(val: string | number | undefined): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function evaluateCompatibility(params: {
  category: CategoryType;
  targetModel?: string;
  targetManufacturer?: string;
  targetSpecs: PartSpecs;
  candidateModel?: string;
  candidateManufacturer?: string;
  candidateCategory: CategoryType;
  candidateSpecs: PartSpecs;
}): CompatibilityResult {
  const {
    category,
    targetModel,
    targetManufacturer,
    targetSpecs,
    candidateModel,
    candidateManufacturer,
    candidateCategory,
    candidateSpecs,
  } = params;

  if (candidateCategory !== category) {
    return {
      status: "disqualified",
      score: 0,
      comparisons: [],
      reasons: [],
      disqualificationReasons: [
        `Category mismatch: required ${category}, candidate is ${candidateCategory}.`,
      ],
      missingCriticalSpecs: [],
      requiresCustomerVerification: true,
    };
  }

  const rule = COMPATIBILITY_RULES[category] || COMPATIBILITY_RULES.Other;
  const comparisons: SpecComparisonItem[] = [];
  const reasons: string[] = [];
  const disqualificationReasons: string[] = [];
  const missingCriticalSpecs: string[] = [];

  let earnedWeight = 0;
  let totalWeight = 0;

  for (const spec of rule.specs) {
    const reqVal = targetSpecs[spec.key];
    const candVal = candidateSpecs[spec.key];
    const hasReq = reqVal !== undefined && reqVal !== "";
    const hasCand = candVal !== undefined && candVal !== "";

    if (!hasReq) {
      // Required value not provided for this search — show candidate spec without penalizing
      if (hasCand) {
        comparisons.push({
          key: spec.key,
          label: spec.label,
          unit: spec.unit,
          critical: spec.critical,
          requiredValue: undefined,
          candidateValue: candVal,
          outcome: "match",
          note: "Reference not specified",
        });
      }
      continue;
    }

    totalWeight += spec.weight;

    if (!hasCand) {
      missingCriticalSpecs.push(...(spec.critical ? [spec.label] : []));
      comparisons.push({
        key: spec.key,
        label: spec.label,
        unit: spec.unit,
        critical: spec.critical,
        requiredValue: reqVal,
        candidateValue: undefined,
        outcome: "missing",
        note: spec.critical
          ? "Critical spec missing on candidate — verification required"
          : "Spec not listed on candidate",
      });
      continue;
    }

    // Numeric comparison with optional tolerance
    if (typeof reqVal === "number" && typeof candVal === "number") {
      const diff = Math.abs(candVal - reqVal);
      if (diff === 0) {
        earnedWeight += spec.weight;
        comparisons.push({
          key: spec.key,
          label: spec.label,
          unit: spec.unit,
          critical: spec.critical,
          requiredValue: reqVal,
          candidateValue: candVal,
          outcome: "match",
          note: "Exact match",
        });
        continue;
      }

      const absOk = spec.toleranceAbs !== undefined && diff <= spec.toleranceAbs;
      const pctOk =
        spec.tolerancePct !== undefined &&
        reqVal !== 0 &&
        (diff / Math.abs(reqVal)) * 100 <= spec.tolerancePct;

      if (absOk || pctOk) {
        earnedWeight += spec.weight * 0.85;
        comparisons.push({
          key: spec.key,
          label: spec.label,
          unit: spec.unit,
          critical: spec.critical,
          requiredValue: reqVal,
          candidateValue: candVal,
          outcome: "tolerance",
          note: `Within acceptable tolerance (Î” ${Number(diff.toFixed(2))}${spec.unit || ""})`,
        });
        reasons.push(`${spec.label} is within tolerance (${candVal}${spec.unit || ""} vs ${reqVal}${spec.unit || ""}).`);
        continue;
      }

      comparisons.push({
        key: spec.key,
        label: spec.label,
        unit: spec.unit,
        critical: spec.critical,
        requiredValue: reqVal,
        candidateValue: candVal,
        outcome: "mismatch",
        note: `Mismatch (${candVal}${spec.unit || ""} vs required ${reqVal}${spec.unit || ""})`,
      });
      if (spec.critical) {
        disqualificationReasons.push(
          `Critical ${spec.label} mismatch: requires ${reqVal}${spec.unit || ""}, candidate has ${candVal}${spec.unit || ""}.`
        );
      }
      continue;
    }

    // String comparison
    if (normStr(reqVal) === normStr(candVal)) {
      earnedWeight += spec.weight;
      comparisons.push({
        key: spec.key,
        label: spec.label,
        unit: spec.unit,
        critical: spec.critical,
        requiredValue: reqVal,
        candidateValue: candVal,
        outcome: "match",
        note: "Exact match",
      });
    } else {
      comparisons.push({
        key: spec.key,
        label: spec.label,
        unit: spec.unit,
        critical: spec.critical,
        requiredValue: reqVal,
        candidateValue: candVal,
        outcome: "mismatch",
        note: `Mismatch ("${candVal}" vs required "${reqVal}")`,
      });
      if (spec.critical) {
        disqualificationReasons.push(
          `Critical ${spec.label} mismatch: requires "${reqVal}", candidate has "${candVal}".`
        );
      }
    }
  }

  const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 70;

  const sameModel =
    !!targetModel &&
    !!candidateModel &&
    normStr(targetModel) === normStr(candidateModel);
  const sameMfg =
    !!targetManufacturer &&
    !!candidateManufacturer &&
    normStr(targetManufacturer) === normStr(candidateManufacturer);

  if (disqualificationReasons.length > 0) {
    return {
      status: "disqualified",
      score,
      comparisons,
      reasons,
      disqualificationReasons,
      missingCriticalSpecs,
      requiresCustomerVerification: true,
    };
  }

  if (missingCriticalSpecs.length > 0) {
    reasons.unshift(
      `Missing critical spec(s): ${missingCriticalSpecs.join(", ")}. Verify datasheet before ordering.`
    );
    return {
      status: "unverified",
      score,
      comparisons,
      reasons,
      disqualificationReasons: [],
      missingCriticalSpecs,
      requiresCustomerVerification: true,
    };
  }

  if (sameModel && (sameMfg || !targetManufacturer)) {
    reasons.unshift("Exact manufacturer & model match.");
    return {
      status: "exact",
      score: Math.max(score, 98),
      comparisons,
      reasons,
      disqualificationReasons: [],
      missingCriticalSpecs: [],
      requiresCustomerVerification: false,
    };
  }

  if (sameModel && !sameMfg) {
    reasons.unshift(
      `Cross-manufacturer equivalent (${candidateManufacturer || "Alternate"} ${candidateModel}) matching all critical specs.`
    );
    return {
      status: "compatible",
      score: Math.max(score, 92),
      comparisons,
      reasons,
      disqualificationReasons: [],
      missingCriticalSpecs: [],
      requiresCustomerVerification: true,
    };
  }

  if (score >= 70) {
    reasons.unshift(
      `All critical ${category.toLowerCase()} specifications match (${score}% weighted match).`
    );
    return {
      status: "compatible",
      score,
      comparisons,
      reasons,
      disqualificationReasons: [],
      missingCriticalSpecs: [],
      requiresCustomerVerification: true,
    };
  }

  return {
    status: "unverified",
    score,
    comparisons,
    reasons: [
      `Low specification overlap (${score}%). Customer verification required before procurement.`,
      ...reasons,
    ],
    disqualificationReasons: [],
    missingCriticalSpecs,
    requiresCustomerVerification: true,
  };
}
