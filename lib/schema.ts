import { z } from "zod";

export const Evidence = z.object({
  imageIndex: z.number(),
  bbox: z
    .tuple([z.number(), z.number(), z.number(), z.number()])
    .nullable()
    .optional(),
  ocrText: z.string().nullable().optional()
});

export const Item = z.object({
  product_key: z.string(),
  brand: z.string().nullable(),
  product_name: z.string(),
  variant: z.string().nullable(),
  size_amount: z.number().nullable(),
  size_unit: z.enum(["mL", "L", "g", "kg", "count"]).nullable(),
  package_count: z.number().int().default(1),
  barcode: z.string().nullable(),
  category: z.enum([
    "pantry",
    "spice",
    "condiment",
    "snack",
    "canned",
    "baking",
    "beverage",
    "other"
  ]),
  estimated_remaining_amount: z.number().nullable(),
  estimated_remaining_unit: z.string().nullable(),
  estimated_remaining_percent: z.number().min(0).max(1).nullable(),
  present_confidence: z.number().min(0).max(1),
  identity_confidence: z.number().min(0).max(1),
  volume_confidence: z.number().min(0).max(1),
  images_evidence: z.array(Evidence),
  notes: z.string().nullable().optional()
});

export const Snapshot = z.object({
  session_id: z.string(),
  captured_at: z.string(),
  low_threshold_percent: z.number().default(0.25),
  items: z.array(Item),
  warnings: z.array(z.string()).default([])
});

export const Comparison = z.object({
  session_id: z.string(),
  summary: z.object({
    total_detected: z.number(),
    present: z.number(),
    low: z.number(),
    missing: z.number(),
    new_since_last_run: z.number()
  }),
  present: z.array(z.string()),
  low: z.array(
    z.object({
      product_key: z.string(),
      estimated_remaining_percent: z.number().nullable(),
      reason: z.literal("below_threshold"),
      confidence: z.number()
    })
  ),
  missing: z.array(
    z.object({
      product_key: z.string(),
      reason: z.literal("not_detected_across_images"),
      confidence: z.number()
    })
  ),
  new_since_last_run: z.array(z.string()),
  deltas: z.array(
    z.object({
      product_key: z.string(),
      prev_estimated_remaining_percent: z.number().nullable(),
      curr_estimated_remaining_percent: z.number().nullable(),
      delta_percent: z.number().nullable()
    })
  ),
  current_snapshot: Snapshot
});

export type TSnapshot = z.infer<typeof Snapshot>;
export type TComparison = z.infer<typeof Comparison>;

export const LocationInput = z
  .object({
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    postal_code: z.string().min(3).max(20).optional(),
    country_code: z.string().min(2).max(2).optional(),
    radius_km: z.number().positive().max(100).optional()
  })
  .refine(
    (value) =>
      value.latitude == null ||
      value.longitude != null ||
      value.postal_code != null,
    {
      message: "longitude or postal_code is required when latitude is provided",
      path: ["longitude"]
    }
  )
  .refine(
    (value) => value.longitude == null || value.latitude != null,
    {
      message: "latitude is required when longitude is provided",
      path: ["latitude"]
    }
  );

export const PriceOffer = z.object({
  provider: z.string(),
  store: z.string(),
  item_name: z.string(),
  price: z.number(),
  currency: z.string(),
  price_text: z.string(),
  unit_size: z.string().nullable(),
  product_url: z.string().url().nullable(),
  distance_km: z.number().nullable(),
  fetched_at: z.string()
});

export const RestockReason = z.enum([
  "below_threshold",
  "missing",
  "consumption_trend"
]);

export const RestockRecommendation = z.object({
  product_key: z.string(),
  product_name: z.string().nullable(),
  reason: RestockReason,
  estimated_remaining_percent: z.number().nullable(),
  category: Item.shape.category,
  size_amount: Item.shape.size_amount,
  size_unit: Item.shape.size_unit,
  deals: z.array(PriceOffer),
  notes: z.string().nullable().optional()
});

export const MealIdea = z.object({
  title: z.string(),
  description: z.string().nullable(),
  source_url: z.string().url(),
  thumbnail_url: z.string().url().nullable(),
  ingredients: z.array(z.string()),
  matched_ingredients: z.array(z.string()),
  originating_items: z.array(z.string())
});

export const MealSeed = z.object({
  product_key: z.string(),
  product_name: z.string().nullable(),
  category: Item.shape.category,
  estimated_remaining_percent: z.number().nullable(),
  present_confidence: z.number().min(0).max(1)
});

export const RestockPlan = z.object({
  session_id: z.string(),
  generated_at: z.string(),
  location: LocationInput.optional(),
  restock: z.array(RestockRecommendation),
  meal_ideas: z.array(MealIdea),
  failed_items: z
    .array(
      z.object({
        product_key: z.string(),
        reason: z.string()
      })
    )
    .default([])
});

export const MealPlan = z.object({
  session_id: z.string(),
  generated_at: z.string(),
  strategy: z.enum(["restock", "pantry"]),
  seeds: z.array(MealSeed),
  meal_ideas: z.array(MealIdea),
  warnings: z.array(z.string()).default([])
});

export type TLocationInput = z.infer<typeof LocationInput>;
export type TPriceOffer = z.infer<typeof PriceOffer>;
export type TRestockRecommendation = z.infer<typeof RestockRecommendation>;
export type TMealIdea = z.infer<typeof MealIdea>;
export type TRestockPlan = z.infer<typeof RestockPlan>;
export type TRestockReason = z.infer<typeof RestockReason>;
export type TMealSeed = z.infer<typeof MealSeed>;
export type TMealPlan = z.infer<typeof MealPlan>;
