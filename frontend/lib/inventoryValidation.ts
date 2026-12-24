import { CATEGORIES, type CategoryType, type InventoryDraftItem, type InventoryItem } from "./types";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateInventoryDraft(draft: Partial<InventoryDraftItem>): ValidationResult {
  const errors: string[] = [];

  if (!draft.raw_name || !draft.raw_name.trim()) {
    errors.push("Store label / raw name is required.");
  }
  if (!draft.normalized_name || !draft.normalized_name.trim()) {
    errors.push("Product name is required.");
  }
  if (!draft.category || !CATEGORIES.includes(draft.category as CategoryType)) {
    errors.push("Valid category is required.");
  }
  if (
    draft.quantity === undefined ||
    draft.quantity === null ||
    !Number.isFinite(Number(draft.quantity)) ||
    Number(draft.quantity) < 1
  ) {
    errors.push("Quantity must be a positive number (≥ 1).");
  }
  if (
    draft.unit_price_inr !== undefined &&
    (!Number.isFinite(Number(draft.unit_price_inr)) || Number(draft.unit_price_inr) < 0)
  ) {
    errors.push("Unit price cannot be negative.");
  }
  if (
    draft.lead_time_hours !== undefined &&
    (!Number.isFinite(Number(draft.lead_time_hours)) || Number(draft.lead_time_hours) < 0)
  ) {
    errors.push("Lead time cannot be negative.");
  }

  return { valid: errors.length === 0, errors };
}

export function isDuplicateInventoryItem(
  candidate: {
    model_number?: string;
    manufacturer?: string;
    normalized_name?: string;
    node_id?: number;
  },
  existing: InventoryItem[]
): boolean {
  const candModel = (candidate.model_number || "").trim().toLowerCase();
  const candMfg = (candidate.manufacturer || "").trim().toLowerCase();
  const candName = (candidate.normalized_name || "").trim().toLowerCase();

  return existing.some((item) => {
    if (candidate.node_id !== undefined && item.node_id !== candidate.node_id) {
      return false;
    }
    const itemModel = (item.model_number || "").trim().toLowerCase();
    const itemMfg = (item.manufacturer || "").trim().toLowerCase();
    const itemName = item.normalized_name.trim().toLowerCase();

    if (candModel && itemModel && candModel === itemModel && (!candMfg || !itemMfg || candMfg === itemMfg)) {
      return true;
    }
    if (candName && itemName === candName) {
      return true;
    }
    return false;
  });
}

export function isLowStock(item: Pick<InventoryItem, "quantity">, threshold = 3): boolean {
  return item.quantity <= threshold;
}
