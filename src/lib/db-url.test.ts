import { describe, expect, it } from "vitest";
import { withVerifiedSsl } from "./db-url";

describe("withVerifiedSsl", () => {
  it.each(["prefer", "require", "verify-ca"])("upgrades sslmode=%s to verify-full", (mode) => {
    const out = new URL(withVerifiedSsl(`postgresql://u:p@db.example.com/neondb?sslmode=${mode}&channel_binding=require`));
    expect(out.searchParams.get("sslmode")).toBe("verify-full");
    expect(out.searchParams.get("channel_binding")).toBe("require");
    expect(out.password).toBe("p");
  });

  it("leaves URLs without sslmode alone", () => {
    const local = "postgresql://postgres:dev@localhost:5433/thaisonart";
    expect(withVerifiedSsl(local)).toBe(local);
  });

  it("keeps verify-full and disable as they are", () => {
    expect(withVerifiedSsl("postgresql://h/db?sslmode=disable")).toContain("sslmode=disable");
    expect(withVerifiedSsl("postgresql://h/db?sslmode=verify-full")).toContain("sslmode=verify-full");
  });
});
