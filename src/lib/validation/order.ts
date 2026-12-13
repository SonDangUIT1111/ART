import { z } from "zod";

const money = z.coerce.number().int().min(0);
/** Form inputs are in metres (e.g. "0,8"); stored in whole centimetres. */
const metresToCm = z
  .union([z.string(), z.number()])
  .transform((v) => Number(String(v).replace(",", ".")))
  .pipe(z.number().positive("Kích thước phải lớn hơn 0"))
  .transform((m) => Math.round(m * 100));

const customer = z.object({
  phone: z
    .string()
    .transform((s) => s.replace(/[\s.-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{8,12}$/, "Số điện thoại không hợp lệ")),
  name: z.string().trim().min(1, "Nhập tên khách"),
});

const common = {
  customer,
  quantity: z.coerce.number().int().min(1).default(1),
  extraCost: money.default(0),
  discount: money.default(0),
  deposit: money.default(0),
  note: z.string().trim().max(2000).optional(),
  imageUrl: z.url().optional(),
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
      material: z.enum(["BAT", "TOLE"]),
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
