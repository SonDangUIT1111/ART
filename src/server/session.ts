import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Data Access Layer guard. EVERY function in src/server that reads or writes
 * shop data must call this first.
 *
 * Do not rely on a layout for auth: Next renders layouts and pages in
 * parallel, so a layout check does not stop the page's data from reaching the
 * RSC payload.
 */
export const verifySession = cache(async () => {
  // Auth.js may read crypto.getRandomValues() when there is no session, which
  // Next forbids during prerendering. io() marks the rest as request-time work.
  await io();
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session.user;
});
