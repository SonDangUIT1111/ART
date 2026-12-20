import { createOrderSchema, type CreateOrderData } from "@/lib/validation/order";
import type { PricingInput } from "@/lib/pricing";

export type CreateOrderState = {
  error?: string;
  fieldErrors?: Record<string, string>;
} | null;

function urls(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((v): v is string => typeof v === "string" && v.trim() !== "")
    .map((v) => v.trim());
}

export function text(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
}

/** "1.000.000" or "1000000" → "1000000" */
export function moneyField(formData: FormData, key: string): string | undefined {
  return text(formData, key)?.replace(/[.\s,đ]/g, "");
}

/**
 * Validates the order form. Runs in the browser before any image is uploaded,
 * and again on the server, which is the check that counts. The type comes from
 * the caller when editing.
 */
export function parseOrderForm(
  formData: FormData,
  type: string | undefined,
): { data: CreateOrderData } | { state: NonNullable<CreateOrderState> } {
  const raw = {
    type,
    customer: { phone: text(formData, "phone") ?? "", name: text(formData, "name") ?? "" },
    width: text(formData, "width"),
    height: text(formData, "height"),
    quantity: text(formData, "quantity") ?? "1",
    unitPrice: moneyField(formData, "unitPrice"),
    extraCost: moneyField(formData, "extraCost"),
    discount: moneyField(formData, "discount"),
    deposit: moneyField(formData, "deposit"),
    note: text(formData, "note"),
    noteImages: urls(formData, "noteImages"),
    previewImages: urls(formData, "previewImages"),
    dueDate: text(formData, "dueDate"),
    options:
      type === "SIGNBOARD"
        ? {
            material: text(formData, "material"),
            faces: Number(text(formData, "faces") ?? 1),
            toleLayers: Number(text(formData, "toleLayers") ?? 1),
            hasFooter: formData.get("hasFooter") === "on",
            hasDelivery: formData.get("hasDelivery") === "on",
          }
        : undefined,
  };

  const parsed = createOrderSchema.safeParse(raw);
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    // Errors inside a list (an image URL) are reported on the list itself.
    const key = issue.path.findLast((part) => typeof part === "string");
    if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { state: { error: "Vui lòng kiểm tra lại các ô được đánh dấu.", fieldErrors } };
}

export function toPricingInput(data: CreateOrderData): PricingInput {
  const common = {
    quantity: data.quantity,
    extraCost: data.extraCost,
    discount: data.discount,
  };
  switch (data.type) {
    case "OTHER":
      return { ...common, type: "OTHER", unitPrice: data.unitPrice };
    case "SIGNBOARD":
      return {
        ...common,
        type: "SIGNBOARD",
        widthCm: data.width,
        heightCm: data.height,
        options: data.options,
      };
    default:
      return { ...common, type: data.type, widthCm: data.width, heightCm: data.height };
  }
}
