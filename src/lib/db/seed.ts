import { readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "dotenv";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, getPool } from "./index";
import { dishes, restaurants } from "./schema";

config({ path: ".env.local" });
config({ path: ".env" });

const restaurantRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  cuisine: z.string().min(1),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number().min(0).max(5),
  open_hours: z.string().min(1),
  is_open: z.boolean(),
  price_band: z.number().int().min(1).max(4),
});

const dishRowSchema = z.object({
  id: z.string().min(1),
  restaurant_id: z.string().min(1),
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
});

const BATCH_SIZE = 500;

async function main(): Promise<void> {
  const datasetDir = path.resolve(process.cwd(), "twiggy_genie_dataset");
  const restaurantsRaw = JSON.parse(
    await readFile(path.join(datasetDir, "restaurants.json"), "utf-8")
  );
  const dishesRaw = JSON.parse(
    await readFile(path.join(datasetDir, "dishes.json"), "utf-8")
  );

  const parsedRestaurants = z.array(restaurantRowSchema).parse(restaurantsRaw);
  const parsedDishes = z.array(dishRowSchema).parse(dishesRaw);

  console.log(
    `Validated ${parsedRestaurants.length} restaurants and ${parsedDishes.length} dishes.`
  );

  await db
    .insert(restaurants)
    .values(
      parsedRestaurants.map((r) => ({
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
      }))
    )
    .onConflictDoUpdate({
      target: restaurants.id,
      set: {
        name: sql`excluded.name`,
        city: sql`excluded.city`,
        cuisine: sql`excluded.cuisine`,
        description: sql`excluded.description`,
        lat: sql`excluded.lat`,
        lng: sql`excluded.lng`,
        rating: sql`excluded.rating`,
        openHours: sql`excluded.open_hours`,
        isOpen: sql`excluded.is_open`,
        priceBand: sql`excluded.price_band`,
      },
    });

  for (let i = 0; i < parsedDishes.length; i += BATCH_SIZE) {
    const batch = parsedDishes.slice(i, i + BATCH_SIZE);
    await db
      .insert(dishes)
      .values(
        batch.map((d) => ({
          id: d.id,
          restaurantId: d.restaurant_id,
          name: d.name,
          vegType: d.veg_type,
          jainFriendly: d.jain_friendly,
          spiceLevel: d.spice_level,
          allergens: d.allergens,
          price: d.price,
          prepMinutes: d.prep_minutes,
          rating: d.rating,
        }))
      )
      .onConflictDoUpdate({
        target: dishes.id,
        set: {
          restaurantId: sql`excluded.restaurant_id`,
          name: sql`excluded.name`,
          vegType: sql`excluded.veg_type`,
          jainFriendly: sql`excluded.jain_friendly`,
          spiceLevel: sql`excluded.spice_level`,
          allergens: sql`excluded.allergens`,
          price: sql`excluded.price`,
          prepMinutes: sql`excluded.prep_minutes`,
          rating: sql`excluded.rating`,
        },
      });
  }

  const [restaurantCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(restaurants);
  const [closedCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(restaurants)
    .where(eq(restaurants.isOpen, false));
  const [dishCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dishes);
  const [jainCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dishes)
    .where(eq(dishes.jainFriendly, true));

  console.log("Seed complete:", {
    restaurants: restaurantCountRow?.count ?? 0,
    closedRestaurants: closedCountRow?.count ?? 0,
    dishes: dishCountRow?.count ?? 0,
    jainFriendlyDishes: jainCountRow?.count ?? 0,
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (globalThis.__twiggyPgPool) {
      await getPool().end();
    }
  });
