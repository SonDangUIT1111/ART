"use server";

import { AuthError } from "next-auth";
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
    if (error instanceof AuthError) return "Sai tên đăng nhập hoặc mật khẩu.";
    throw error;
  }
}
