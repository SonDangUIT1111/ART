import { afterAll, beforeEach, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { RedirectSignal, session } from "../../../../test/helpers";
import { form, resetDb } from "../../../../test/fixtures";
import { db } from "@/lib/db";
import { changePasswordAction } from "./actions";

const OLD = "old-password-1";

beforeEach(async () => {
  await resetDb();
  await db.user.deleteMany();
  await db.user.create({
    data: { id: "test-user", username: "admin", name: "Test", passwordHash: await bcrypt.hash(OLD, 4) },
  });
});

afterAll(() => db.$disconnect());

const change = (current: string, next: string, confirm = next) =>
  changePasswordAction(null, form({ current, next, confirm }));

const hash = async () => (await db.user.findUniqueOrThrow({ where: { id: "test-user" } })).passwordHash;

describe("changePasswordAction", () => {
  it("changes the password when the current one is right", async () => {
    expect(await change(OLD, "new-password-2")).toEqual({ ok: true });
    const h = await hash();
    expect(await bcrypt.compare("new-password-2", h)).toBe(true);
    expect(await bcrypt.compare(OLD, h)).toBe(false);
  });

  it("refuses a wrong current password and keeps the old one", async () => {
    expect(await change("nope", "new-password-2")).toEqual({ error: "Mật khẩu hiện tại không đúng." });
    expect(await bcrypt.compare(OLD, await hash())).toBe(true);
  });

  it("refuses a short, mismatched or unchanged new password", async () => {
    expect((await change(OLD, "short"))?.error).toMatch(/ít nhất 8/);
    expect((await change(OLD, "new-password-2", "other-password"))?.error).toMatch(/không khớp/);
    expect((await change(OLD, OLD))?.error).toMatch(/phải khác/);
    expect(await bcrypt.compare(OLD, await hash())).toBe(true);
  });

  it("only changes the signed-in user's password", async () => {
    await db.user.create({
      data: { id: "other", username: "other", name: "Other", passwordHash: await bcrypt.hash(OLD, 4) },
    });
    await change(OLD, "new-password-2");
    const other = await db.user.findUniqueOrThrow({ where: { id: "other" } });
    expect(await bcrypt.compare(OLD, other.passwordHash)).toBe(true);
  });

  it("requires a session", async () => {
    session.user = null;
    await expect(change(OLD, "new-password-2")).rejects.toBeInstanceOf(RedirectSignal);
    expect(await bcrypt.compare(OLD, await hash())).toBe(true);
  });
});
