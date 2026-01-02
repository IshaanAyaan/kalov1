import { GoogleGenerativeAI } from "@google/generative-ai";
import { API_KEY_ENV_VARS, gatherModelCandidates, resolveApiKey } from "@/lib/gemini";
import type { TMealIdea } from "@/lib/schema";

export type MealIngredientSeed = {
  product_key: string;
  name: string;
};

const MEALDB_BASE_URL = "https://www.themealdb.com/api/json/v1/1";

const MAX_INGREDIENT_LOOKUPS = 4;
const MAX_MEALS_PER_INGREDIENT = 3;
const MAX_DESCRIPTION_LENGTH = 280;

type MealIdeaResult = {
  ideas: TMealIdea[];
  warnings: string[];
};

type GeminiMeal = {
  title: string;
  description?: string | null;
  ingredients?: unknown;
  matched_item_keys?: unknown;
};

const GEMINI_MEAL_PROMPT = `
You are a culinary assistant that creates comforting meal ideas using pantry staples.
You will be given pantry items the user currently has on hand.
Propose approachable meals that can be made primarily from those items plus assumed basics
like salt, pepper, butter or oil, onions, garlic, basic spices, and water or stock.

Constraints:
- Generate at most {LIMIT} distinct meals. If fewer than {LIMIT} make sense, return fewer.
- Every meal must reference at least one of the provided pantry item product_keys in matched_item_keys.
- Keep dish names descriptive yet concise (4-8 words max).
- Descriptions must be <= ${MAX_DESCRIPTION_LENGTH} characters and focus on the outcome.
- Ingredients list should contain 4-8 bullet strings combining quantity and ingredient (e.g. "1 can tomato soup").
- When using a pantry item, call it out clearly in the ingredients list.
- Avoid suggesting a meal that is predominantly a beverage or dessert unless explicitly suitable.
- Only include realistic combinations the user could cook without speciality equipment.
- Do NOT reference unavailable items beyond standard pantry basics.
- Output strict JSON matching this schema:
  {{ "meals": [
      {{
        "title": string,
        "description": string,
        "ingredients": string[],
        "matched_item_keys": string[]
      }}
    ]}}
- Ensure all matched_item_keys correspond exactly to one of the provided product_key values.
`;

function normalizeIngredientName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .join(" ");
}

async function fetchJson(url: string) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`mealdb_http_${response.status}`);
  }
  return response.json();
}

async function fetchMealsForIngredient(ingredient: string) {
  const url = `${MEALDB_BASE_URL}/filter.php?i=${encodeURIComponent(ingredient)}`;
  try {
    const payload = await fetchJson(url);
    return Array.isArray(payload.meals) ? payload.meals.slice(0, MAX_MEALS_PER_INGREDIENT) : [];
  } catch {
    return [];
  }
}

async function fetchMealDetails(id: string) {
  const url = `${MEALDB_BASE_URL}/lookup.php?i=${encodeURIComponent(id)}`;
  const payload = await fetchJson(url);
  if (!Array.isArray(payload.meals) || payload.meals.length === 0) return null;
  return payload.meals[0];
}

function extractIngredients(meal: any) {
  const result: string[] = [];
  for (let i = 1; i <= 20; i++) {
    const ingredient = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];
    if (!ingredient || typeof ingredient !== "string") continue;
    const trimmedIngredient = ingredient.trim();
    if (!trimmedIngredient) continue;
    const entry = measure && typeof measure === "string" && measure.trim()
      ? `${measure.trim()} ${trimmedIngredient}`
      : trimmedIngredient;
    result.push(entry);
  }
  return result;
}

function createSearchUrl(title: string) {
  const encoded = encodeURIComponent(`${title} recipe`);
  return `https://www.google.com/search?q=${encoded}`;
}

function ensureDescription(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length <= MAX_DESCRIPTION_LENGTH) return trimmed;
  return `${trimmed.slice(0, MAX_DESCRIPTION_LENGTH - 1)}…`;
}

async function generateMealIdeasFromMealDB(
  seeds: MealIngredientSeed[],
  limit: number
): Promise<TMealIdea[]> {
  if (seeds.length === 0) return [];

  const normalizedSeeds = new Map<string, { ingredient: string; productKeys: Set<string> }>();
  for (const seed of seeds) {
    const normalized = normalizeIngredientName(seed.name);
    if (!normalized) continue;
    const existing = normalizedSeeds.get(normalized);
    if (existing) {
      existing.productKeys.add(seed.product_key);
    } else {
      normalizedSeeds.set(normalized, {
        ingredient: normalized,
        productKeys: new Set([seed.product_key])
      });
    }
  }

  const entries = Array.from(normalizedSeeds.entries())
    .map(([key, value]) => ({
      ingredient: value.ingredient,
      productKeys: Array.from(value.productKeys)
    }))
    .slice(0, MAX_INGREDIENT_LOOKUPS);

  const ideas: TMealIdea[] = [];
  const seenTitles = new Set<string>();

  for (const entry of entries) {
    const meals = await fetchMealsForIngredient(entry.ingredient);
    for (const meal of meals) {
      const id = meal.idMeal;
      if (!id) continue;
      const details = await fetchMealDetails(id);
      if (!details) continue;
      const title = typeof details.strMeal === "string" ? details.strMeal.trim() : null;
      if (!title || seenTitles.has(title.toLowerCase())) continue;

      const idea: TMealIdea = {
        title,
        description: ensureDescription(
          typeof details.strInstructions === "string"
            ? details.strInstructions.trim()
            : null
        ),
        source_url:
          typeof details.strSource === "string" && details.strSource?.trim()
            ? details.strSource.trim()
            : `https://www.themealdb.com/meal/${id}`,
        thumbnail_url:
          typeof details.strMealThumb === "string" && details.strMealThumb.trim()
            ? details.strMealThumb.trim()
            : null,
        ingredients: extractIngredients(details),
        matched_ingredients: [entry.ingredient],
        originating_items: entry.productKeys
      };
      ideas.push(idea);
      seenTitles.add(title.toLowerCase());
      if (ideas.length >= limit) return ideas;
    }
  }

  return ideas;
}

async function generateMealIdeasWithGemini(
  seeds: MealIngredientSeed[],
  limit: number
): Promise<MealIdeaResult> {
  if (seeds.length === 0) {
    return { ideas: [], warnings: [] };
  }

  const resolved = resolveApiKey();
  if (!resolved) {
    const expected = API_KEY_ENV_VARS.join(", ");
    return {
      ideas: [],
      warnings: [
        `Gemini meal ideas unavailable: missing API key. Set one of ${expected}.`
      ]
    };
  }

  const { apiKey, source } = resolved;
  const genAI = new GoogleGenerativeAI(apiKey);
  const candidates = await gatherModelCandidates(apiKey);
  if (candidates.length === 0) {
    return {
      ideas: [],
      warnings: [
        "Gemini meal ideas unavailable: no accessible Gemini models for generateContent."
      ]
    };
  }

  const pantryItems = seeds.map((seed) => ({
    product_key: seed.product_key,
    display_name: seed.name
  }));

  const prompt = GEMINI_MEAL_PROMPT.replace("{LIMIT}", String(limit)).concat(
    "\n\nPantry items JSON:\n",
    JSON.stringify(pantryItems, null, 2),
    "\nRemember to respond ONLY with JSON."
  );

  const seedLookup = new Map<string, string>();
  for (const entry of pantryItems) {
    seedLookup.set(entry.product_key, entry.display_name);
  }

  const errors: string[] = [];

  for (const modelName of candidates) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const response = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      });
      const text = response.response.text().trim();
      if (!text) {
        throw new Error("empty response");
      }
      const parsed = JSON.parse(text) as { meals?: GeminiMeal[] };
      if (!parsed || !Array.isArray(parsed.meals)) {
        throw new Error("invalid payload");
      }
      const ideas: TMealIdea[] = [];
      for (const rawMeal of parsed.meals.slice(0, limit)) {
        if (!rawMeal || typeof rawMeal.title !== "string") continue;
        const title = rawMeal.title.trim();
        if (!title) continue;

        const matchedKeys =
          Array.isArray(rawMeal.matched_item_keys) && rawMeal.matched_item_keys.length > 0
            ? rawMeal.matched_item_keys
                .map((key) => (typeof key === "string" ? key.trim() : ""))
                .filter((key) => key && seedLookup.has(key))
            : [];
        if (matchedKeys.length === 0) continue;

        const ingredients =
          Array.isArray(rawMeal.ingredients) && rawMeal.ingredients.length > 0
            ? rawMeal.ingredients
                .map((value) =>
                  typeof value === "string" ? value.trim() : ""
                )
                .filter(Boolean)
            : [];
        if (ingredients.length === 0) continue;

        const matchedIngredients = matchedKeys.map((key) => seedLookup.get(key) ?? key);

        ideas.push({
          title,
          description: ensureDescription(
            typeof rawMeal.description === "string" ? rawMeal.description : null
          ),
          source_url: createSearchUrl(title),
          thumbnail_url: null,
          ingredients,
          matched_ingredients: matchedIngredients,
          originating_items: matchedKeys
        });
      }

      if (ideas.length === 0) {
        throw new Error("no valid meals generated");
      }

      const warnings: string[] = [];
      if (errors.length > 0) {
        warnings.push(`Gemini succeeded after retrying models. Previous attempts: ${errors.join("; ")}.`);
      }
      return { ideas, warnings };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : typeof error === "string" ? error : "unknown error";
      errors.push(`${modelName}: ${message}`);
      const normalized = message.toLowerCase();
      if (
        normalized.includes("not found") ||
        normalized.includes("unsupported") ||
        normalized.includes("invalid payload") ||
        normalized.includes("invalid json") ||
        normalized.includes("empty response")
      ) {
        continue;
      }
      if (normalized.includes("permission") || normalized.includes("unauthorized")) {
        return {
          ideas: [],
          warnings: [
            `Gemini meal ideas failed for model ${modelName} (key from ${source}): ${message}`
          ]
        };
      }
    }
  }

  const detail =
    errors.length > 0
      ? `Tried models ${errors.join("; ")}`
      : `No Gemini models attempted (source env var ${source}).`;
  return {
    ideas: [],
    warnings: [`Gemini meal ideas failed: ${detail}`]
  };
}

export async function generateMealIdeas(
  seeds: MealIngredientSeed[],
  limit = 6
): Promise<MealIdeaResult> {
  if (seeds.length === 0) {
    return { ideas: [], warnings: [] };
  }

  const mealDbIdeas = await generateMealIdeasFromMealDB(seeds, limit);
  if (mealDbIdeas.length > 0) {
    return { ideas: mealDbIdeas, warnings: [] };
  }

  return generateMealIdeasWithGemini(seeds, limit);
}
