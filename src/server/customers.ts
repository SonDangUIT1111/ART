import "server-only";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/orders";
import { orderBalance } from "@/lib/pricing";
import type { Prisma } from "@/generated/prisma/client";
import { verifySession } from "./session";
import { shopCache } from "./cache";

type WithOrders = Prisma.CustomerGetPayload<{
  include: { orders: { select: { total: true; status: true; payments: { select: { amount: true } } } } };
}>;

function summarize(c: WithOrders) {
  const active = c.orders.filter((o) => o.status !== "CANCELLED");
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    note: c.note,
    orderCount: active.length,
    total: active.reduce((s, o) => s + o.total, 0),
    debt: c.orders.reduce((s, o) => s + orderBalance(o), 0),
  };
}

const ordersForTotals = {
  select: { total: true, status: true, payments: { select: { amount: true } } },
} as const;

/** Customers with totals, biggest debt first. */
export async function listCustomers(filters: { q?: string; debtOnly?: boolean }) {
  await verifySession();
  return readCustomers(filters);
}

async function readCustomers(filters: { q?: string; debtOnly?: boolean }) {
  "use cache: remote";
  shopCache();

  const q = filters.q?.trim();
  const where: Prisma.CustomerWhereInput = {};
  if (q) {
    const phone = normalizePhone(q);
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      ...(/^\d{3,}$/.test(phone) ? [{ phone: { contains: phone } }] : []),
    ];
  }

  const customers = await db.customer.findMany({
    where,
    include: { orders: ordersForTotals },
    orderBy: { name: "asc" },
  });

  const rows = customers.map(summarize);
  return rows
    .filter((c) => !filters.debtOnly || c.debt > 0)
    .sort((a, b) => b.debt - a.debt);
}

export async function getCustomer(id: string) {
  await verifySession();
  return readCustomer(id);
}

async function readCustomer(id: string) {
  "use cache: remote";
  shopCache();
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      orders: {
        include: { payments: { select: { amount: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!customer) return null;

  const orders = customer.orders.map((o) => ({
    ...o,
    customer: { name: customer.name },
    balance: orderBalance(o),
  }));
  return { ...summarize(customer), orders };
}

export async function updateCustomer(id: string, input: { name: string; note?: string }) {
  await verifySession();
  return db.customer.update({
    where: { id },
    data: { name: input.name, note: input.note ?? null },
  });
}

/** Total owed across all customers, and how many customers owe something. */
export async function getDebtSummary() {
  await verifySession();
  return readDebtSummary();
}

/** Cached read without the session check; for other cached reads. */
export async function readDebtSummary() {
  "use cache: remote";
  shopCache();
  const [row] = await db.$queryRaw<{ debt: bigint | null; debtors: bigint }[]>`
    SELECT COALESCE(SUM(owed), 0)::bigint AS debt, COUNT(*) AS debtors
    FROM (
      SELECT o."customerId", SUM(o.total - COALESCE(p.paid, 0)) AS owed
      FROM "Order" o
      LEFT JOIN (SELECT "orderId", SUM(amount) AS paid FROM "Payment" GROUP BY "orderId") p
        ON p."orderId" = o.id
      WHERE o.status <> 'CANCELLED'
      GROUP BY o."customerId"
      HAVING SUM(o.total - COALESCE(p.paid, 0)) > 0
    ) t`;
  return { debt: Number(row?.debt ?? 0), debtors: Number(row?.debtors ?? 0) };
}
