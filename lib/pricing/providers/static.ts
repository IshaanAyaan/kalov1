import staticOffers from "@/data/static-offers.json";
import type { TLocationInput, TPriceOffer } from "@/lib/schema";
import type { PriceProvider, PriceQueryOptions } from "../types";

type StaticOfferRecord = (typeof staticOffers)["stores"][number];

function toRad(value: number) {
  return (value * Math.PI) / 180;
}

function distanceKm(a: TLocationInput, store: StaticOfferRecord) {
  if (a.latitude == null || a.longitude == null) return null;
  const R = 6371; // km
  const dLat = toRad(store.latitude - a.latitude);
  const dLon = toRad(store.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(store.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const aCalc = sinLat * sinLat + sinLon * sinLon * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(aCalc), Math.sqrt(1 - aCalc));
  return Number((R * c).toFixed(2));
}

function tokenize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function scoreOffer(queryTokens: string[], keywords: string[]) {
  const keywordTokens = new Set<string>();
  keywords.forEach((entry) => {
    tokenize(entry).forEach((token) => keywordTokens.add(token));
  });
  let score = 0;
  for (const token of queryTokens) {
    if (keywordTokens.has(token)) {
      score += 2;
    } else if (
      keywordTokens.has(token.replace(/s$/, "")) ||
      keywordTokens.has(`${token}s`)
    ) {
      score += 1;
    }
  }
  return score;
}

export class StaticCatalogProvider implements PriceProvider {
  id = "static";

  label = "Local reference catalogue";

  async fetchOffers(query: string, options: PriceQueryOptions = {}): Promise<TPriceOffer[]> {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) {
      return [];
    }
    const limit = options.limit ?? 5;
    const location = options.location;
    const results: TPriceOffer[] = [];

    for (const store of staticOffers.stores) {
      for (const offer of store.offers) {
        const score = scoreOffer(queryTokens, offer.keywords);
        if (score <= 0) continue;
        results.push({
          provider: this.id,
          store: store.name,
          item_name: offer.item_name,
          price: Number(offer.price.toFixed(2)),
          currency: store.currency,
          price_text: `${store.currency} ${offer.price.toFixed(2)}`,
          unit_size: offer.unit_size ?? null,
          product_url: offer.product_url ?? null,
          distance_km: location ? distanceKm(location, store) : null,
          fetched_at: new Date().toISOString()
        });
      }
    }

    results.sort((a, b) => {
      if (a.price === b.price) {
        if (a.distance_km == null && b.distance_km == null) return 0;
        if (a.distance_km == null) return 1;
        if (b.distance_km == null) return -1;
        return a.distance_km - b.distance_km;
      }
      return a.price - b.price;
    });

    return results.slice(0, limit);
  }
}
