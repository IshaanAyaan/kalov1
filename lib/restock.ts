import { compareSnapshots } from "@/lib/compare";
import { generateMealIdeas, type MealIngredientSeed } from "@/lib/meals";
import { queryPriceOffers } from "@/lib/pricing";
import type {
  TComparison,
  TLocationInput,
  TRestockPlan,
  TRestockReason,
  TRestockRecommendation,
  TSnapshot
} from "@/lib/schema";

type ItemType = TSnapshot["items"][number];

type RestockCandidate = {
  product_key: string;
  reason: TRestockReason;
  source: ItemType;
  fromPrevious: boolean;
  notes: string[];
};

const REASON_PRIORITY: Record<TRestockReason, number> = {
  missing: 3,
  below_threshold: 2,
  consumption_trend: 1
};

function mergeCandidate(
  map: Map<string, RestockCandidate>,
  product_key: string,
  candidate: Omit<RestockCandidate, "product_key">
) {
  const existing = map.get(product_key);
  if (!existing) {
    map.set(product_key, { product_key, ...candidate });
    return;
  }
  if (REASON_PRIORITY[candidate.reason] > REASON_PRIORITY[existing.reason]) {
    existing.reason = candidate.reason;
  }
  existing.notes.push(...candidate.notes);
}

function buildSearchQuery(item: ItemType) {
  const parts = new Set<string>();
  const push = (value?: string | null) => {
    if (!value) return;
    const trimmed = value.trim();
    if (trimmed) {
      parts.add(trimmed);
    }
  };
  push(item.brand ?? undefined);
  push(item.product_name);
  push(item.variant ?? undefined);
  if (parts.size === 0) {
    push(item.product_key);
  }
  return Array.from(parts).join(" ");
}

function getItemByProductKey(snapshot: TSnapshot, productKey: string) {
  return snapshot.items.find((item) => item.product_key === productKey);
}

function collectCandidates(
  comparison: TComparison,
  current: TSnapshot,
  previous?: TSnapshot
) {
  const candidates = new Map<string, RestockCandidate>();

  for (const lowItem of comparison.low) {
    const item = getItemByProductKey(current, lowItem.product_key);
    if (!item) continue;
    mergeCandidate(candidates, lowItem.product_key, {
      reason: "below_threshold",
      source: item,
      fromPrevious: false,
      notes: [`Remaining ${(lowItem.estimated_remaining_percent ?? 0) * 100}%`]
    });
  }

  for (const missing of comparison.missing) {
    if (!previous) continue;
    const prevItem = getItemByProductKey(previous, missing.product_key);
    if (!prevItem) continue;
    mergeCandidate(candidates, missing.product_key, {
      reason: "missing",
      source: prevItem,
      fromPrevious: true,
      notes: ["Not detected in latest capture"]
    });
  }

  for (const delta of comparison.deltas) {
    if (delta.delta_percent == null || delta.delta_percent >= 0) continue;
    const drop = Math.abs(delta.delta_percent);
    if (drop < 0.15) continue;
    const item =
      getItemByProductKey(current, delta.product_key) ??
      (previous ? getItemByProductKey(previous, delta.product_key) : null);
    if (!item) continue;
    mergeCandidate(candidates, delta.product_key, {
      reason: "consumption_trend",
      source: item,
      fromPrevious: item.product_key !== delta.product_key ? true : false,
      notes: [`Usage accelerated (${(delta.delta_percent * 100).toFixed(0)} pts)`]
    });
  }

  return Array.from(candidates.values());
}

type RestockPlanOptions = {
  location?: TLocationInput;
  dealLimit?: number;
  mealLimit?: number;
  lowThresholdPercent?: number;
};

export async function createRestockPlan(
  current: TSnapshot,
  previous?: TSnapshot,
  options: RestockPlanOptions = {}
): Promise<TRestockPlan> {
  const threshold =
    options.lowThresholdPercent ?? current.low_threshold_percent ?? 0.25;
  const comparison = compareSnapshots(current, previous, threshold);

  const candidates = collectCandidates(comparison, current, previous);
  const restock: TRestockRecommendation[] = [];
  const failed: { product_key: string; reason: string }[] = [];

  for (const candidate of candidates) {
    const query = buildSearchQuery(candidate.source);
    if (!query) {
      failed.push({
        product_key: candidate.product_key,
        reason: "no_search_query"
      });
      continue;
    }
    const { offers, errors } = await queryPriceOffers(query, {
      limit: options.dealLimit ?? 5,
      location: options.location
    });
    if (offers.length === 0) {
      failed.push({
        product_key: candidate.product_key,
        reason: errors.join("; ") || "no_offers_found"
      });
      continue;
    }
    restock.push({
      product_key: candidate.product_key,
      product_name: candidate.source.product_name,
      reason: candidate.reason,
      estimated_remaining_percent: candidate.source.estimated_remaining_percent ?? null,
      category: candidate.source.category,
      size_amount: candidate.source.size_amount,
      size_unit: candidate.source.size_unit,
      deals: offers,
      notes: candidate.notes.length > 0 ? candidate.notes.join(" · ") : undefined
    });
  }

  const mealSeeds: MealIngredientSeed[] = candidates.map((candidate) => ({
    product_key: candidate.product_key,
    name: candidate.source.product_name ?? candidate.source.product_key
  }));
  const { ideas: mealIdeas } = await generateMealIdeas(mealSeeds, options.mealLimit ?? 6);

  return {
    session_id: current.session_id,
    generated_at: new Date().toISOString(),
    location: options.location,
    restock,
    meal_ideas: mealIdeas,
    failed_items: failed
  };
}
