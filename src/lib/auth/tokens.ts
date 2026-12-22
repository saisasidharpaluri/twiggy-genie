import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiTokens, users, type User } from "@/lib/db/schema";
import { generateOpaqueToken, sha256 } from "@/lib/utils/hash";

const DEFAULT_TOKEN_TTL_HOURS = 24 * 30; // 30 days

export interface CreatedBearerToken {
  id: string;
  token: string;
  expiresAt: Date;
}

export async function createBearerToken(
  userId: string,
  label = "mcp",
  ttlHours = DEFAULT_TOKEN_TTL_HOURS
): Promise<CreatedBearerToken> {
  const rawToken = generateOpaqueToken("twg", 24);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  const [created] = await db
    .insert(apiTokens)
    .values({
      userId,
      tokenHash,
      label,
      expiresAt,
    })
    .returning({ id: apiTokens.id });

  if (!created) {
    throw new Error("Failed to persist bearer token.");
  }

  return {
    id: created.id,
    token: rawToken,
    expiresAt,
  };
}

export function extractBearerToken(
  authHeader: string | null
): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

export async function resolveUserFromBearerToken(
  rawToken: string
): Promise<User | null> {
  const tokenHash = sha256(rawToken);
  const now = new Date();

  const [row] = await db
    .select({ user: users })
    .from(apiTokens)
    .innerJoin(users, eq(apiTokens.userId, users.id))
    .where(
      and(
        eq(apiTokens.tokenHash, tokenHash),
        isNull(apiTokens.revokedAt),
        or(isNull(apiTokens.expiresAt), gt(apiTokens.expiresAt, now))
      )
    )
    .limit(1);

  return row?.user ?? null;
}

export async function revokeBearerToken(rawToken: string): Promise<boolean> {
  const tokenHash = sha256(rawToken);
  const updated = await db
    .update(apiTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiTokens.tokenHash, tokenHash), isNull(apiTokens.revokedAt)))
    .returning({ id: apiTokens.id });

  return updated.length > 0;
}
