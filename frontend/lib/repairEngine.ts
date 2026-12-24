import type { DecisionEvaluation, DecisionOptionInput } from "./types";

export function evaluateRepairVsReplace(params: {
  replaceOption: DecisionOptionInput;
  repairOption: DecisionOptionInput;
  hourlyProductionLossInr: number;
}): DecisionEvaluation {
  const { replaceOption, repairOption, hourlyProductionLossInr } = params;
  const hourlyLoss = Math.max(0, Number.isFinite(hourlyProductionLossInr) ? hourlyProductionLossInr : 0);

  const replaceDirectMid = (replaceOption.directCostMin + replaceOption.directCostMax) / 2;
  const repairDirectMid = (repairOption.directCostMin + repairOption.directCostMax) / 2;

  const replaceDowntimeCost = Math.round(replaceOption.downtimeHours * hourlyLoss);
  const repairDowntimeCost = Math.round(repairOption.downtimeHours * hourlyLoss);

  const replaceTotalCost = Math.round(replaceDirectMid + replaceDowntimeCost);
  const repairTotalCost = Math.round(repairDirectMid + repairDowntimeCost);

  const assumptions: string[] = [
    `Downtime loss assumed at ₹${hourlyLoss.toLocaleString("en-IN")}/hour (engineer input).`,
    "Midpoint of vendor cost range used when exact quote is not yet confirmed.",
  ];
  if (!replaceOption.isConfirmedQuote) {
    assumptions.push("Replacement cost is an estimate until vendor confirms quotation.");
  }
  if (!repairOption.isConfirmedQuote) {
    assumptions.push("Repair cost is an estimate until technician completes inspection.");
  }

  const reasons: string[] = [];

  // Safety & technical feasibility gate — never recommend an unsafe or infeasible repair
  if (!repairOption.technicallyFeasible) {
    reasons.push(
      repairOption.safetyWarning ||
        "Repair option is marked technically infeasible or unsafe for this component."
    );
    reasons.push(
      `Replacement is recommended at an estimated total operational cost of ₹${replaceTotalCost.toLocaleString("en-IN")}.`
    );
    return {
      recommended: "replace",
      replaceTotalCost,
      repairTotalCost,
      replaceDowntimeCost,
      repairDowntimeCost,
      savingsInr: Math.max(0, repairTotalCost - replaceTotalCost),
      confidence: "High",
      reasons,
      assumptions,
      requiresEngineerConfirmation: true,
    };
  }

  const costDiff = replaceTotalCost - repairTotalCost; // positive => repair is cheaper
  const absDiff = Math.abs(costDiff);
  const minCost = Math.max(1, Math.min(replaceTotalCost, repairTotalCost));
  const diffPct = (absDiff / minCost) * 100;

  if (diffPct < 8) {
    reasons.push(
      `Total operational cost difference is small (₹${absDiff.toLocaleString("en-IN")}, ${diffPct.toFixed(1)}%).`
    );
    if (replaceOption.warrantyMonths > repairOption.warrantyMonths) {
      reasons.push(
        `Replacement offers a longer warranty (${replaceOption.warrantyMonths} vs ${repairOption.warrantyMonths} months).`
      );
      return {
        recommended: "replace",
        replaceTotalCost,
        repairTotalCost,
        replaceDowntimeCost,
        repairDowntimeCost,
        savingsInr: 0,
        confidence: "Medium",
        reasons,
        assumptions,
        requiresEngineerConfirmation: true,
      };
    }
    return {
      recommended: "manual_review",
      replaceTotalCost,
      repairTotalCost,
      replaceDowntimeCost,
      repairDowntimeCost,
      savingsInr: absDiff,
      confidence: "Low",
      reasons: [...reasons, "Review warranty, lifespan, and urgency before deciding."],
      assumptions,
      requiresEngineerConfirmation: true,
    };
  }

  if (costDiff > 0) {
    reasons.push(
      `Repair saves approximately ₹${absDiff.toLocaleString("en-IN")} in total operational cost (including downtime).`
    );
    if (repairOption.warrantyMonths > 0) {
      reasons.push(`Includes ${repairOption.warrantyMonths}-month repair warranty.`);
    }
    if (
      replaceOption.expectedLifespanHours &&
      repairOption.expectedLifespanHours &&
      repairOption.expectedLifespanHours < replaceOption.expectedLifespanHours * 0.6
    ) {
      reasons.push(
        `Note: expected lifespan after repair (${repairOption.expectedLifespanHours.toLocaleString()} hrs) is shorter than a new replacement (${replaceOption.expectedLifespanHours.toLocaleString()} hrs).`
      );
    }
    return {
      recommended: "repair",
      replaceTotalCost,
      repairTotalCost,
      replaceDowntimeCost,
      repairDowntimeCost,
      savingsInr: absDiff,
      confidence: diffPct >= 25 ? "High" : "Medium",
      reasons,
      assumptions,
      requiresEngineerConfirmation: true,
    };
  }

  reasons.push(
    `Replacement saves approximately ₹${absDiff.toLocaleString("en-IN")} in total operational cost (faster turnaround reduces downtime loss).`
  );
  if (replaceOption.downtimeHours < repairOption.downtimeHours) {
    reasons.push(
      `Faster restoration: ${replaceOption.downtimeHours}h vs ${repairOption.downtimeHours}h repair turnaround.`
    );
  }
  return {
    recommended: "replace",
    replaceTotalCost,
    repairTotalCost,
    replaceDowntimeCost,
    repairDowntimeCost,
    savingsInr: absDiff,
    confidence: diffPct >= 25 ? "High" : "Medium",
    reasons,
    assumptions,
    requiresEngineerConfirmation: true,
  };
}
