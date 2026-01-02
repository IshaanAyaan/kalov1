"use client";

import type { TMealPlan } from "@/lib/schema";

type PantryMealsProps = {
  plan: TMealPlan | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
};

export default function PantryMeals({ plan, loading, error, onRetry }: PantryMealsProps) {
  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <p className="text-sm text-slate-600">Gathering meal ideas from your pantry…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">Meal ideas are still warming up. Check back shortly.</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-accent/40 hover:text-accent"
            >
              Refresh
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!plan) return null;

  return (
    <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">What to cook now</h2>
          <p className="text-xs text-slate-500">
            Based on {plan.seeds.length} pantry staples with good stock.
          </p>
        </div>
      </div>

      {plan.meal_ideas.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No meal ideas available for the current pantry snapshot.
        </p>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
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
                  <h3 className="text-sm font-semibold text-slate-900">{meal.title}</h3>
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
                  {meal.description.length > 260
                    ? `${meal.description.slice(0, 260)}…`
                    : meal.description}
                </p>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Key ingredients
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
      )}
    </div>
  );
}
