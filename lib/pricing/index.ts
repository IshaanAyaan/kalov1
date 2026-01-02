import type { TLocationInput, TPriceOffer } from "@/lib/schema";
import { StaticCatalogProvider } from "./providers/static";
import type { PriceProvider, PriceQueryOptions } from "./types";

const PROVIDERS: PriceProvider[] = [new StaticCatalogProvider()];

function providerSupports(provider: PriceProvider, location?: TLocationInput) {
  if (!location?.country_code) return true;
  if (!provider.supportedCountryCodes || provider.supportedCountryCodes.length === 0) return true;
  const code = location.country_code.toUpperCase();
  return provider.supportedCountryCodes.some((entry) => entry.toUpperCase() === code);
}

export async function queryPriceOffers(
  query: string,
  options: PriceQueryOptions = {}
): Promise<{ offers: TPriceOffer[]; errors: string[] }> {
  const location = options.location;
  const providers = PROVIDERS.filter((provider) => providerSupports(provider, location));

  const offers: TPriceOffer[] = [];
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      const providerOffers = await provider.fetchOffers(query, {
        ...options,
        location
      });
      for (const offer of providerOffers) {
        offers.push(offer);
      }
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : typeof error === "string" ? error : "unknown";
      errors.push(`${provider.id}:${reason}`);
    }
  }

  offers.sort((a, b) => {
    if (a.price === b.price) {
      if (a.distance_km == null && b.distance_km == null) return 0;
      if (a.distance_km == null) return 1;
      if (b.distance_km == null) return -1;
      return a.distance_km - b.distance_km;
    }
    return a.price - b.price;
  });

  const limit = options.limit ?? 5;
  const unique: TPriceOffer[] = [];
  const seen = new Set<string>();
  for (const offer of offers) {
    const key = `${offer.store}-${offer.item_name}-${offer.price}-${offer.currency}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(offer);
    if (unique.length >= limit) break;
  }

  return { offers: unique, errors };
}
