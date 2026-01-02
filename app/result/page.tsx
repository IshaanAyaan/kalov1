"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { get } from "idb-keyval";
import DiffLists from "../_components/DiffLists";
import PantryMeals from "../_components/PantryMeals";
import RestockPlanner from "../_components/RestockPlanner";
import type {
  TComparison,
  TLocationInput,
  TMealPlan,
  TRestockPlan,
  TSnapshot
} from "@/lib/schema";

const CURRENT_KEY = "kalo/currentSnapshot";
const PREVIOUS_KEY = "kalo/previousSnapshot";
const THRESHOLD_KEY = "kalo/lowThreshold";

export default function ResultPage() {
  const [comparison, setComparison] = useState<TComparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshotContext, setSnapshotContext] = useState<{
    current: TSnapshot;
    previous: TSnapshot | null;
    threshold: number;
  } | null>(null);
  const [restockPlan, setRestockPlan] = useState<TRestockPlan | null>(null);
  const [restockLoading, setRestockLoading] = useState(false);
  const [restockError, setRestockError] = useState<string | null>(null);
  const [detectedLocation, setDetectedLocation] = useState<TLocationInput | null>(null);
  const latestRestockRequest = useRef<symbol | null>(null);
  const [mealPlan, setMealPlan] = useState<TMealPlan | null>(null);
  const [mealLoading, setMealLoading] = useState(false);
  const [mealError, setMealError] = useState<string | null>(null);
  const latestMealRequest = useRef<symbol | null>(null);

  const requestBrowserLocation = useCallback(async (): Promise<TLocationInput | null> => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      return null;
    }
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve(null), 4000);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          window.clearTimeout(timer);
          resolve({
            latitude: Number(position.coords.latitude.toFixed(5)),
            longitude: Number(position.coords.longitude.toFixed(5))
          });
        },
        () => {
          window.clearTimeout(timer);
          resolve(null);
        },
        {
          enableHighAccuracy: false,
          timeout: 3000
        }
      );
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [curr, prev, threshold] = await Promise.all([
          get<TSnapshot>(CURRENT_KEY),
          get<TSnapshot>(PREVIOUS_KEY),
          get<number>(THRESHOLD_KEY)
        ]);

        if (!curr) {
          throw new Error("No current snapshot found.");
        }

        const response = await fetch("/api/compare", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            current_snapshot: curr,
            previous_snapshot: prev ?? undefined,
            low_threshold_percent:
              threshold ?? curr.low_threshold_percent ?? 0.25
          })
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Comparison failed.");
        }

        const payload = (await response.json()) as TComparison;
        if (!mounted) return;
        const effectiveThreshold = threshold ?? curr.low_threshold_percent ?? 0.25;
        setSnapshotContext({
          current: curr,
          previous: prev ?? null,
          threshold: effectiveThreshold
        });
        setComparison(payload);
        setLoading(false);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : "Unexpected error.");
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const loadRestockPlan = useCallback(
    async (opts?: { refreshLocation?: boolean }) => {
      if (!snapshotContext) return;
      const requestId = Symbol("restock");
      latestRestockRequest.current = requestId;
      setRestockLoading(true);
      setRestockError(null);
      try {
        let location = detectedLocation ?? null;
        if (!location || opts?.refreshLocation) {
          const freshLocation = await requestBrowserLocation();
          if (latestRestockRequest.current !== requestId) {
            return;
          }
          if (freshLocation) {
            location = freshLocation;
            setDetectedLocation(freshLocation);
          } else if (opts?.refreshLocation) {
            setDetectedLocation(null);
            location = null;
          }
        }

        const response = await fetch("/api/restock", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            current_snapshot: snapshotContext.current,
            previous_snapshot: snapshotContext.previous ?? undefined,
            low_threshold_percent: snapshotContext.threshold,
            location: location ?? undefined,
            deal_limit: 5,
            meal_limit: 6
          })
        });

        if (latestRestockRequest.current !== requestId) {
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Restock planner failed.");
        }

        const plan = (await response.json()) as TRestockPlan;
        if (latestRestockRequest.current !== requestId) {
          return;
        }
        setRestockPlan(plan);
        setRestockError(null);
      } catch (err) {
        if (latestRestockRequest.current !== requestId) {
          return;
        }
        setRestockPlan(null);
        setRestockError(err instanceof Error ? err.message : "Unable to generate restock plan.");
      } finally {
        if (latestRestockRequest.current === requestId) {
          setRestockLoading(false);
        }
      }
    },
    [snapshotContext, detectedLocation, requestBrowserLocation]
  );

  useEffect(() => {
    if (!snapshotContext) return;
    loadRestockPlan();
  }, [snapshotContext, loadRestockPlan]);

  const handleRestockRetry = useCallback(() => {
    loadRestockPlan({ refreshLocation: true });
  }, [loadRestockPlan]);

  const loadMealPlan = useCallback(async () => {
    if (!snapshotContext) return;
    const requestId = Symbol("meal");
    latestMealRequest.current = requestId;
    setMealLoading(true);
    setMealError(null);
    try {
      const response = await fetch("/api/meals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          snapshot: snapshotContext.current,
          meal_limit: 6,
          item_limit: 12
        })
      });

      if (latestMealRequest.current !== requestId) {
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Meal suggestions failed.");
      }

      const plan = (await response.json()) as TMealPlan;
      if (latestMealRequest.current !== requestId) {
        return;
      }
      setMealPlan(plan);
      setMealError(null);
    } catch (err) {
      if (latestMealRequest.current !== requestId) {
        return;
      }
      setMealPlan(null);
      setMealError(err instanceof Error ? err.message : "Unable to generate meal ideas.");
    } finally {
      if (latestMealRequest.current === requestId) {
        setMealLoading(false);
      }
    }
  }, [snapshotContext]);

  useEffect(() => {
    if (!snapshotContext) return;
    loadMealPlan();
  }, [snapshotContext, loadMealPlan]);

  const handleMealRetry = useCallback(() => {
    loadMealPlan();
  }, [loadMealPlan]);

  if (loading) {
    return (
      <div className="container py-12">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-8 text-center shadow-sm">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
          <p className="relative text-sm text-slate-600">Computing diff…</p>
        </div>
      </div>
    );
  }

  if (error || !comparison) {
    return (
      <div className="container py-12">
        <div className="relative overflow-hidden rounded-3xl border border-red-200 bg-red-50/90 p-8 text-center shadow-sm">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-red-200/40 via-transparent to-transparent" />
          <div className="relative">
            <p className="text-sm text-red-600">{error ?? "Unable to load comparison."}</p>
            <div className="mt-5 flex justify-center gap-4">
              <Link
                href="/review"
                className="group relative inline-flex items-center justify-center overflow-hidden rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 transition duration-300 hover:-translate-y-0.5"
              >
                <span className="relative z-10">Back to review</span>
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-white/30 opacity-0 transition duration-300 group-hover:opacity-100" />
              </Link>
              <Link
                href="/capture"
                className="group relative inline-flex items-center justify-center overflow-hidden rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/30 transition duration-300 hover:-translate-y-0.5"
              >
                <span className="relative z-10">Start new capture</span>
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-white/30 opacity-0 transition duration-300 group-hover:opacity-100" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container flex max-w-6xl flex-col gap-8 py-12">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
        <div className="relative">
          <h1 className="text-2xl font-semibold text-slate-900">Comparison summary</h1>
          <p className="mt-2 text-sm text-slate-600">
            Session {comparison.session_id} · Total detected {comparison.summary.total_detected}
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-600">
            <Badge label="Present" value={comparison.summary.present} />
            <Badge label="Low" value={comparison.summary.low} accent />
            <Badge label="Missing" value={comparison.summary.missing} />
            <Badge label="New" value={comparison.summary.new_since_last_run} />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/review"
              className="group relative inline-flex items-center justify-center overflow-hidden rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition duration-300 hover:-translate-y-0.5 hover:border-accent hover:text-accent"
            >
              <span className="relative z-10">Adjust inventory</span>
              <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-accent/20 via-transparent to-accent/20 opacity-0 transition duration-300 group-hover:opacity-100" />
            </Link>
            <Link
              href="/capture"
              className="group relative inline-flex items-center justify-center overflow-hidden rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow-lg transition duration-300 hover:-translate-y-0.5"
            >
              <span className="relative z-10">Capture again</span>
              <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-white/30 opacity-0 transition duration-300 group-hover:opacity-100" />
            </Link>
          </div>
        </div>
      </div>

      <DiffLists comparison={comparison} />
      <PantryMeals
        plan={mealPlan}
        loading={mealLoading}
        error={mealError}
        onRetry={handleMealRetry}
      />
      <RestockPlanner
        plan={restockPlan}
        loading={restockLoading}
        error={restockError}
        onRetry={handleRestockRetry}
      />
    </div>
  );
}

function Badge({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition duration-300 ${
        accent
          ? "border-accent/30 bg-accent/10 text-accent"
          : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      <span>{label}</span>
      <span className="rounded-full bg-white/90 px-2 py-0.5 text-slate-800 shadow-sm">
        {value}
      </span>
    </span>
  );
}
