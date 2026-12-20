import { z } from "zod";
import { ORDER_IMAGES_MAX, isOrderImageUrl } from "@/lib/blob";

/** Uploaded image URLs in display order, duplicates dropped. */
const imageList = z
  .array(z.string().refine(isOrderImageUrl, "Ảnh không hợp lệ, chọn lại ảnh"))
  .max(ORDER_IMAGES_MAX, `Tối đa ${ORDER_IMAGES_MAX} ảnh`)
  .transform((urls) => [...new Set(urls)])
  .default([]);
import { normalizePhone } from "@/lib/orders";

const money = z.coerce
  .number({ error: "Số tiền không hợp lệ" })
  .int("Số tiền không hợp lệ")
  .min(0, "Số tiền không được âm");
/** Form inputs are in metres (e.g. "0,8"); stored in whole centimetres. */
const metresToCm = z
  .union([z.string(), z.number()], { error: "Nhập kích thước" })
  .transform((v) => Number(String(v).replace(",", ".")))
  .pipe(z.number({ error: "Kích thước không hợp lệ" }).positive("Kích thước phải lớn hơn 0"))
  .transform((m) => Math.round(m * 100));

const customer = z.object({
  phone: z
    .string()
    .transform(normalizePhone)
    .pipe(z.string().regex(/^\+?\d{8,12}$/, "Số điện thoại không hợp lệ")),
  name: z.string().trim().min(1, "Nhập tên khách"),
});

const common = {
  customer,
  quantity: z.coerce
    .number({ error: "Số lượng không hợp lệ" })
    .int("Số lượng phải là số nguyên")
    .min(1, "Số lượng tối thiểu là 1")
    .default(1),
  extraCost: money.default(0),
  discount: money.default(0),
  deposit: money.default(0),
  note: z.string().trim().max(2000).optional(),
  noteImages: imageList,
  previewImages: imageList,
  dueDate: z.coerce.date().optional(),
};

const sized = { width: metresToCm, height: metresToCm };

export const createOrderSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("DECAL"), ...common, ...sized }),
  z.object({ type: z.literal("BANNER"), ...common, ...sized }),
  z.object({
    type: z.literal("SIGNBOARD"),
    ...common,
    ...sized,
    options: z.object({
      material: z.enum(["BAT", "TOLE"], { error: "Chọn chất liệu" }),
      faces: z.union([z.literal(1), z.literal(2)]),
      toleLayers: z.union([z.literal(1), z.literal(2)]).default(1),
      hasFooter: z.boolean().default(false),
      hasDelivery: z.boolean().default(false),
    }),
  }),
  z.object({ type: z.literal("OTHER"), ...common, unitPrice: money }),
]);

export type CreateOrderInput = z.input<typeof createOrderSchema>;
export type CreateOrderData = z.output<typeof createOrderSchema>;
