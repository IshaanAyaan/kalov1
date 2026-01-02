import type { TPriceOffer } from "@/lib/schema";
import type { PriceProvider, PriceQueryOptions } from "../types";

const BASE_URL = "https://groceries.asda.com/search/";
const PROXY_PREFIX = "https://r.jina.ai/";

const CURRENCY_MAP: Record<string, string> = {
  "£": "GBP",
  "€": "EUR",
  "$": "USD"
};

function extractCurrencySymbol(value: string) {
  const match = value.match(/([£€$])/);
  return match ? match[1] : null;
}

function parsePrice(line: string) {
  const symbol = extractCurrencySymbol(line);
  const numeric = Number.parseFloat(line.replace(/[^0-9.,]/g, "").replace(",", ""));
  if (!Number.isFinite(numeric)) {
    return null;
  }
  const currency = symbol ? CURRENCY_MAP[symbol] ?? symbol : "GBP";
  return { numeric, currency };
}

function looksLikeSize(value: string) {
  return /\b(\d+(\.\d+)?\s*(g|kg|ml|l|oz|pack|x|lb|lbs|litre|litres))\b/i.test(value);
}

export class AsdaProvider implements PriceProvider {
  id = "asda";

  label = "ASDA Groceries";

  supportedCountryCodes = ["GB", "UK"];

  async fetchOffers(query: string, options: PriceQueryOptions = {}): Promise<TPriceOffer[]> {
    const limit = options.limit ?? 5;
    const url = `${PROXY_PREFIX}${BASE_URL}${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "kalo-restock-bot/1.0 (+https://github.com/)"
      },
      cache: "no-store"
    });
    if (!response.ok) {
      throw new Error(`asda_provider_http_${response.status}`);
    }
    const body = await response.text();
    const lines = body.split(/\r?\n/).map((line) => line.trim());

    const offers: TPriceOffer[] = [];
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (!line.startsWith("### [")) continue;
      const match = line.match(/^### \[(.+?)\]\((.+?)\)/);
      if (!match) continue;
      const [, name, href] = match;
      // locate price
      let priceText: string | null = null;
      let unitSize: string | null = null;

      for (let forward = index + 1; forward < Math.min(lines.length, index + 8); forward++) {
        const candidate = lines[forward];
        if (!candidate) continue;
        if (candidate.startsWith("[") && candidate.includes("](")) {
          continue;
        }
        if (candidate.startsWith("(") && candidate.endsWith(")")) {
          continue;
        }
        if (candidate.toLowerCase().includes("add")) {
          break;
        }
        const parsed = parsePrice(candidate);
        if (parsed) {
          priceText = candidate;
          const price = parsed.numeric;
          const currency = parsed.currency;
          if (!unitSize) {
            for (let backward = index - 1; backward >= Math.max(0, index - 4); backward--) {
              const previous = lines[backward];
              if (!previous || previous.startsWith("[") || previous.startsWith("!")) {
                continue;
              }
              if (looksLikeSize(previous)) {
                unitSize = previous;
                break;
              }
            }
          }
          const offer: TPriceOffer = {
            provider: this.id,
            store: "Asda Groceries (online)",
            item_name: name.trim(),
            price,
            currency,
            price_text: priceText,
            unit_size: unitSize ?? null,
            product_url: href?.startsWith("http")
              ? href
              : href
                ? new URL(href, BASE_URL).toString()
                : null,
            distance_km: null,
            fetched_at: new Date().toISOString()
          };
          offers.push(offer);
          break;
        }
      }
      if (offers.length >= limit) break;
    }

    return offers;
  }
}
