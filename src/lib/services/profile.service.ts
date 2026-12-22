import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  toAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/auth/middleware";
import { createBearerToken } from "@/lib/auth/tokens";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { getCityCentroid, normalizeCityName } from "@/lib/geo/cities";
import { normalizeAllergen } from "@/lib/guardrails/allergens";
import { AppError } from "@/lib/schemas/errors";
import type {
  EvalTokenRequest,
  LoginInput,
  SignupInput,
  UpdateProfileInput,
} from "@/lib/schemas/profile";

function sanitizeAllergenList(allergens: readonly string[]): string[] {
  return [...new Set(allergens.map(normalizeAllergen).filter(Boolean))];
}

export async function createUserAccount(
  input: SignupInput
): Promise<AuthenticatedUser> {
  const email = input.email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    throw new AppError(
      "EMAIL_IN_USE",
      "An account with this email already exists.",
      409
    );
  }

  const city = normalizeCityName(input.city);
  const coords = getCityCentroid(city);
  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      name: input.name,
      diet: input.diet,
      allergens: sanitizeAllergenList(input.allergens),
      defaultBudget: input.defaultBudget,
      addressText: input.addressText,
      city,
      lat: coords.lat,
      lng: coords.lng,
      isEvalUser: false,
    })
    .returning();

  if (!created) {
    throw new AppError("INTERNAL_ERROR", "Failed to create user account.", 500);
  }

  return toAuthenticatedUser(created);
}

export async function authenticateUser(
  input: LoginInput
): Promise<AuthenticatedUser> {
  const email = input.email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user || !user.passwordHash) {
    throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  return toAuthenticatedUser(user);
}

/**
 * Required automated-test contract backing POST /api/eval/token:
 * Creates a fresh isolated user with the requested profile and returns
 * an opaque Bearer token usable directly against /mcp and /api/*.
 */
export async function createEvalUserWithToken(
  input: EvalTokenRequest
): Promise<{ user: AuthenticatedUser; token: string }> {
  const city = normalizeCityName(input.city);
  const coords = getCityCentroid(city);
  const email = `eval-${randomUUID()}@eval.twiggy.local`;

  const [created] = await db
    .insert(users)
    .values({
      email,
      passwordHash: null,
      name: "Eval User",
      diet: input.diet,
      allergens: sanitizeAllergenList(input.allergens),
      defaultBudget: input.budget,
      addressText: input.address ?? `${city} Central`,
      city,
      lat: coords.lat,
      lng: coords.lng,
      isEvalUser: true,
    })
    .returning();

  if (!created) {
    throw new AppError("INTERNAL_ERROR", "Failed to create eval user.", 500);
  }

  const { token } = await createBearerToken(created.id, "eval", 24 * 7);
  return {
    user: toAuthenticatedUser(created),
    token,
  };
}

export async function getProfile(userId: string): Promise<AuthenticatedUser> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError("NOT_FOUND", "User profile not found.", 404);
  }

  return toAuthenticatedUser(user);
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<AuthenticatedUser> {
  const current = await getProfile(userId);
  const nextCity = input.city ? normalizeCityName(input.city) : current.city;
  const shouldRefreshCoords =
    input.city !== undefined &&
    input.lat === undefined &&
    input.lng === undefined;
  const centroid = shouldRefreshCoords ? getCityCentroid(nextCity) : null;

  const [updated] = await db
    .update(users)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.diet !== undefined ? { diet: input.diet } : {}),
      ...(input.allergens !== undefined
        ? { allergens: sanitizeAllergenList(input.allergens) }
        : {}),
      ...(input.defaultBudget !== undefined
        ? { defaultBudget: input.defaultBudget }
        : {}),
      ...(input.addressText !== undefined
        ? { addressText: input.addressText }
        : {}),
      city: nextCity,
      lat: input.lat ?? centroid?.lat ?? current.lat,
      lng: input.lng ?? centroid?.lng ?? current.lng,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new AppError("NOT_FOUND", "User profile not found.", 404);
  }

  return toAuthenticatedUser(updated);
}
