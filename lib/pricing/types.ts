import type { TLocationInput, TPriceOffer } from "@/lib/schema";

export type PriceQueryOptions = {
  limit?: number;
  location?: TLocationInput;
};

export interface PriceProvider {
  id: string;
  label: string;
  supportedCountryCodes?: string[];
  fetchOffers(query: string, options?: PriceQueryOptions): Promise<TPriceOffer[]>;
}
