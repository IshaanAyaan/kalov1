"use client";

import type { TRestockPlan } from "@/lib/schema";

type RestockPlannerProps = {
  plan: TRestockPlan | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
};

function formatReason(reason: TRestockPlan["restock"][number]["reason"]) {
  switch (reason) {
    case "below_threshold":
      return "Running low";
    case "missing":
      return "Missing now";
    case "consumption_trend":
      return "Dropping fast";
    default:
      return reason;
  }
}

function formatPercent(value: number | null | undefined) {
  if (value == null) return "n/a";
  return `${Math.round(value * 100)}%`;
}

export default function RestockPlanner({ plan, loading, error, onRetry }: RestockPlannerProps) {
  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <p className="text-sm text-slate-600">Generating restock insights…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50/90 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-red-600">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:border-red-400 hover:text-red-700"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!plan) return null;

  const actionableItems = plan.restock.filter((item) => item.reason === "below_threshold");

  const handleOrderClick = () => {
    if (typeof window === "undefined" || actionableItems.length === 0) return;

    const promptLines = actionableItems.map((item) => {
      const label = item.product_name ?? item.product_key;
      const bestDeal = item.deals[0];
      if (bestDeal) {
        return `- ${label} (running low): consider ${bestDeal.item_name} from ${bestDeal.store} at ${bestDeal.price_text}`;
      }
      return `- ${label} (running low)`;
    });

    const prompt = [
      "You are my grocery assistant. Order these low pantry items from Amazon Fresh. Prioritize quantity and price, keeping substitutions close to the original product when possible.",
      ...promptLines
    ].join("\n");

    const url = new URL("https://chatgpt.com/");
    url.searchParams.set("hints", "agent");
    url.searchParams.set("prompt", prompt);
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Restock planner</h2>
            <p className="text-xs text-slate-500">
              Generated {new Date(plan.generated_at).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {plan.location?.postal_code && (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                {plan.location.postal_code}
              </span>
            )}
            {actionableItems.length > 0 && (
              <button
                type="button"
                onClick={handleOrderClick}
                className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent transition hover:border-accent/60 hover:bg-accent/20"
              >
                Order low ingredients
              </button>
            )}
          </div>
        </div>

        {plan.restock.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            Nothing urgent to restock based on the latest comparison.
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {plan.restock.map((item) => (
              <li
                key={item.product_key}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {item.product_name ?? item.product_key}
                    </p>
                    <p className="text-xs text-slate-500">{item.product_key}</p>
                  </div>
                  <span
                    className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700"
                    title={item.notes ?? undefined}
                  >
                    {formatReason(item.reason)}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  Remaining: {formatPercent(item.estimated_remaining_percent)} · {item.category}
                </p>

                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <table className="min-w-full divide-y divide-slate-200 text-xs text-slate-600">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold">Store</th>
                        <th className="px-3 py-2 text-left font-semibold">Item</th>
                        <th className="px-3 py-2 text-left font-semibold">Price</th>
                        <th className="px-3 py-2 text-left font-semibold">Distance</th>
                        <th className="px-3 py-2 text-left font-semibold">Provider</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {item.deals.map((deal) => (
                        <tr key={`${deal.provider}-${deal.store}-${deal.item_name}-${deal.price}`}>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-800">{deal.store}</div>
                          </td>
                          <td className="px-3 py-2">
                            {deal.product_url ? (
                              <a
                                href={deal.product_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-accent underline-offset-2 hover:underline"
                              >
                                {deal.item_name}
                              </a>
                            ) : (
                              deal.item_name
                            )}
                            {deal.unit_size && (
                              <div className="text-[11px] text-slate-500">{deal.unit_size}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {deal.price_text}
                          </td>
                          <td className="px-3 py-2">
                            {deal.distance_km != null ? `${deal.distance_km} km` : "n/a"}
                          </td>
                          <td className="px-3 py-2">
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
                              {deal.provider}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </li>
            ))}
          </ul>
        )}

        {plan.failed_items.length > 0 && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-700">
            <p className="font-semibold">Price lookups skipped:</p>
            <ul className="mt-2 list-inside list-disc space-y-1">
              {plan.failed_items.map((failed) => (
                <li key={failed.product_key}>
                  {failed.product_key}: <span className="text-amber-600">{failed.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {plan.meal_ideas.length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">Meal ideas</h3>
          <p className="text-xs text-slate-500">Based on ingredients flagged for restocking.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {plan.meal_ideas.map((meal) => (
              <article
                key={meal.title}
                className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  {meal.thumbnail_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={meal.thumbnail_url}
                      alt={meal.title}
                      className="h-16 w-16 rounded-xl object-cover"
                    />
                  )}
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">{meal.title}</h4>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                      {meal.matched_ingredients.map((ingredient) => (
                        <span
                          key={ingredient}
                          className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700"
                        >
                          {ingredient}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                {meal.description && (
                  <p className="text-xs text-slate-600">
                    {meal.description.length > 240
                      ? `${meal.description.slice(0, 240)}…`
                      : meal.description}
                  </p>
                )}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Ingredients
                  </p>
                  <ul className="mt-1 list-inside list-disc text-xs text-slate-600">
                    {meal.ingredients.slice(0, 6).map((ingredient) => (
                      <li key={ingredient}>{ingredient}</li>
                    ))}
                  </ul>
                </div>
                <div className="mt-auto">
                  <a
                    href={meal.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-accent underline-offset-2 hover:underline"
                  >
                    View recipe →
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
