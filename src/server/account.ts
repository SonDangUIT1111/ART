import "server-only";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { verifySession } from "./session";

/** A problem the user can fix (wrong current password, …). */
export class AccountError extends Error {}

/** bcrypt only reads the first 72 bytes of a password. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72;

async function currentUser() {
  const me = await verifySession();
  const user = me.id ? await db.user.findUnique({ where: { id: me.id } }) : null;
  if (!user) throw new AccountError("Không tìm thấy tài khoản. Hãy đăng xuất rồi đăng nhập lại.");
  return user;
}

export async function getAccount() {
  const user = await currentUser();
  return { name: user.name, username: user.username };
}

export async function changePassword(current: string, next: string) {
  const user = await currentUser();
  if (!(await bcrypt.compare(current, user.passwordHash))) {
    throw new AccountError("Mật khẩu hiện tại không đúng.");
  }
  if (next.length < PASSWORD_MIN) {
    throw new AccountError(`Mật khẩu mới cần ít nhất ${PASSWORD_MIN} ký tự.`);
  }
  if (new TextEncoder().encode(next).length > PASSWORD_MAX_BYTES) {
    throw new AccountError("Mật khẩu mới quá dài.");
  }
  if (next === current) throw new AccountError("Mật khẩu mới phải khác mật khẩu hiện tại.");

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next, 12) },
  });
}
