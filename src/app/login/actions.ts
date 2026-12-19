"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";

export async function login(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: "/",
    });
    return null;
  } catch (error) {
    // signIn throws a redirect on success; only auth failures are handled here.
    if (error instanceof CredentialsSignin) return "Sai tên đăng nhập hoặc mật khẩu.";
    if (error instanceof AuthError) {
      // Database down, missing AUTH_SECRET, …: not the user's fault, so say so
      // and keep the real cause in the server logs.
      console.error("[login] sign-in failed:", error.type, error.cause ?? error);
      return "Lỗi máy chủ, chưa đăng nhập được. Thử lại sau ít phút.";
    }
    throw error;
  }
}
