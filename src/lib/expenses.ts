/** Expense categories. Stored as these keys in Expense.category. */
export const EXPENSE_CATEGORIES = ["MATERIAL", "OUTSOURCE", "RENT", "LABOR", "OTHER"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  MATERIAL: "Vật tư (bạt, tole, mực…)",
  OUTSOURCE: "Gia công ngoài",
  RENT: "Mặt bằng, điện nước",
  LABOR: "Nhân công",
  OTHER: "Khác",
};

export const CATEGORY_SHORT: Record<ExpenseCategory, string> = {
  MATERIAL: "Vật tư",
  OUTSOURCE: "Gia công",
  RENT: "Mặt bằng",
  LABOR: "Nhân công",
  OTHER: "Khác",
};

/** Chip colours per category (background + text). */
export const CATEGORY_CHIP: Record<ExpenseCategory, string> = {
  MATERIAL: "bg-orange-50 text-orange-800",
  OUTSOURCE: "bg-blue-50 text-blue-700",
  RENT: "bg-violet-50 text-violet-700",
  LABOR: "bg-green-50 text-green-700",
  OTHER: "bg-zinc-100 text-zinc-700",
};

/** Older rows (or null) fall back to OTHER. */
export function toCategory(value: string | null | undefined): ExpenseCategory {
  return EXPENSE_CATEGORIES.includes(value as ExpenseCategory)
    ? (value as ExpenseCategory)
    : "OTHER";
}
