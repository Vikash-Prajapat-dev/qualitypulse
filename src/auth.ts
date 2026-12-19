import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { createHash } from "node:crypto";
import { z } from "zod";

import { db } from "@/lib/db";
import { createRateLimiter } from "@/lib/rate-limit";
import { normalisePhone } from "@/lib/validation";

const loginAttempts = createRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000 });

// Compared against when the phone is unknown, so timing does not reveal accounts.
const dummyHash = bcrypt.hashSync("no-such-user", 12);

const credentialsSchema = z.object({
  phone: z.string().max(20).transform(normalisePhone),
  password: z.string().max(200),
});

// Changes when the password changes, which ends that user's other sessions.
export function passwordVersion(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Self-hosted on a LAN address that is not known in advance.
  trustHost: true,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  logger: {
    error(error) {
      // A mistyped password is routine, not a server error.
      // instanceof, because class names are minified in production builds.
      if (!(error instanceof CredentialsSignin)) console.error(error);
    },
  },
  providers: [
    Credentials({
      credentials: { phone: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { phone, password } = parsed.data;
        if (!loginAttempts.take(phone)) return null;

        const user = await db.user.findUnique({ where: { phone } });
        const valid = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
        if (!user || !user.active || !valid) return null;

        loginAttempts.reset(phone);
        return { id: user.id, name: user.name, pv: passwordVersion(user.passwordHash) };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.pv = (user as { pv?: string }).pv;
      return token;
    },
    session({ session, token }) {
      return { ...session, userId: token.sub, pv: token.pv as string | undefined };
    },
  },
});
