import "server-only";
import { io } from "next/cache";
import { monthOf, type Month } from "@/lib/month";

/**
 * The current Vietnam-time month. `new Date()` is request-time data, which
 * Next forbids during prerendering unless io() is awaited first.
 */
export async function currentMonth(): Promise<Month> {
  await io();
  return monthOf(new Date());
}
