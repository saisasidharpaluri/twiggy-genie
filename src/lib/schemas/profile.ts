import { z } from "zod";

export const DIET_VALUES = ["veg", "jain", "eggetarian", "nonveg"] as const;
export const dietSchema = z.enum(DIET_VALUES);
export type Diet = z.infer<typeof dietSchema>;

export const KNOWN_ALLERGENS = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
] as const;
export type KnownAllergen = (typeof KNOWN_ALLERGENS)[number];

export const SUPPORTED_CITIES = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
] as const;

export const profileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  diet: dietSchema,
  allergens: z.array(z.string()),
  defaultBudget: z.number().int().positive(),
  addressText: z.string().min(1),
  city: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  isEvalUser: z.boolean(),
});
export type ProfileDto = z.infer<typeof profileSchema>;

export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().trim().min(1).max(80).default("Twiggy User"),
  diet: dietSchema.default("veg"),
  allergens: z.array(z.string().trim().min(1)).default([]),
  defaultBudget: z.coerce.number().int().min(50).max(50000).default(500),
  addressText: z.string().trim().min(2).max(200).default("City Center"),
  city: z.string().trim().min(2).max(60).default("Bengaluru"),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    diet: dietSchema.optional(),
    allergens: z.array(z.string().trim().min(1)).optional(),
    defaultBudget: z.coerce.number().int().min(50).max(50000).optional(),
    addressText: z.string().trim().min(2).max(200).optional(),
    city: z.string().trim().min(2).max(60).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one profile field to update.",
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/**
 * Required automated-test contract for POST /api/eval/token
 */
export const evalTokenRequestSchema = z.object({
  diet: dietSchema.default("veg"),
  allergens: z.array(z.string().trim().min(1)).default([]),
  city: z.string().trim().min(2).max(60).default("Bengaluru"),
  budget: z.coerce.number().int().positive().max(100000).default(500),
  address: z.string().trim().min(2).max(200).optional(),
});
export type EvalTokenRequest = z.infer<typeof evalTokenRequestSchema>;
