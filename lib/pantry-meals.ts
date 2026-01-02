import { generateMealIdeas, type MealIngredientSeed } from "@/lib/meals";
import type { TMealPlan, TMealSeed, TSnapshot } from "@/lib/schema";

type PantryMealOptions = {
  mealLimit?: number;
  itemLimit?: number;
  minRemainingPercent?: number;
  minConfidence?: number;
};

function selectSeeds(
  snapshot: TSnapshot,
  options: Required<Pick<PantryMealOptions, "itemLimit" | "minRemainingPercent" | "minConfidence">>
): TMealSeed[] {
  return snapshot.items
    .filter((item) => {
      if (item.present_confidence < options.minConfidence) return false;
      if (item.estimated_remaining_percent == null) return true;
      return item.estimated_remaining_percent >= options.minRemainingPercent;
    })
    .slice(0, options.itemLimit)
    .map((item) => ({
      product_key: item.product_key,
      product_name: item.product_name,
      category: item.category,
      estimated_remaining_percent: item.estimated_remaining_percent ?? null,
      present_confidence: item.present_confidence
    }));
}

export async function createPantryMealPlan(
  snapshot: TSnapshot,
  options: PantryMealOptions = {}
): Promise<TMealPlan> {
  const normalizedOptions = {
    mealLimit: options.mealLimit ?? 6,
    itemLimit: options.itemLimit ?? 12,
    minRemainingPercent: options.minRemainingPercent ?? 0.25,
    minConfidence: options.minConfidence ?? 0.55
  } as Required<
    Pick<PantryMealOptions, "mealLimit" | "itemLimit" | "minRemainingPercent" | "minConfidence">
  >;

  const seeds = selectSeeds(snapshot, normalizedOptions);

  const ingredientSeeds: MealIngredientSeed[] = seeds.map((seed) => ({
    product_key: seed.product_key,
    name: seed.product_name ?? seed.product_key
  }));

  const { ideas, warnings: generatorWarnings } = await generateMealIdeas(
    ingredientSeeds,
    normalizedOptions.mealLimit
  );

  const warnings: string[] = [...generatorWarnings];
  if (seeds.length === 0) {
    warnings.push("No suitable pantry items found for meal ideas.");
  } else if (ideas.length === 0) {
    warnings.push("Unable to generate meal ideas for the current pantry selection.");
  }

  return {
    session_id: snapshot.session_id,
    generated_at: new Date().toISOString(),
    strategy: "pantry",
    seeds,
    meal_ideas: ideas,
    warnings
  };
}
