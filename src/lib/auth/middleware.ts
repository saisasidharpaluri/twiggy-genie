import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, type User } from "@/lib/db/schema";
import { AppError } from "@/lib/schemas/errors";
import type { Diet, ProfileDto } from "@/lib/schemas/profile";
import { getSessionUserId } from "./session";
import { extractBearerToken, resolveUserFromBearerToken } from "./tokens";

export interface AuthenticatedUser extends ProfileDto {
  diet: Diet;
}

export function toAuthenticatedUser(user: User): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    diet: user.diet,
    allergens: user.allergens ?? [],
    defaultBudget: user.defaultBudget,
    addressText: user.addressText,
    city: user.city,
    lat: user.lat,
    lng: user.lng,
    isEvalUser: user.isEvalUser,
  };
}

/**
 * Resolves the authenticated user from either:
 * 1) Authorization: Bearer <token> (preferred for MCP & eval grader)
 * 2) Signed HttpOnly session cookie (used by the Twiggy Genie web app)
 */
export async function getOptionalAuthUser(
  request?: Request
): Promise<AuthenticatedUser | null> {
  if (request) {
    const bearer = extractBearerToken(request.headers.get("authorization"));
    if (bearer) {
      const user = await resolveUserFromBearerToken(bearer);
      return user ? toAuthenticatedUser(user) : null;
    }
  }

  const userId = await getSessionUserId(request);
  if (!userId) return null;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return user ? toAuthenticatedUser(user) : null;
}

export async function requireAuth(
  request?: Request
): Promise<AuthenticatedUser> {
  const user = await getOptionalAuthUser(request);
  if (!user) {
    throw new AppError(
      "UNAUTHORIZED",
      "Authentication required. Provide a valid Bearer token or sign in.",
      401
    );
  }
  return user;
}
