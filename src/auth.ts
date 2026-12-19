import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";

const credentialsSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { username: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) throw new CredentialsSignin();

        const user = await db.user.findUnique({
          where: { username: parsed.data.username },
        });
        const ok =
          user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
        if (!ok) throw new CredentialsSignin();

        return { id: user.id, name: user.name };
      },
    }),
  ],
  callbacks: {
    // Keep the user id on the session so server code can find the signed-in user.
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

