"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { get, set, del } from "idb-keyval";
import InventoryTable from "../_components/InventoryTable";
import ThresholdSlider from "../_components/ThresholdSlider";
import type { TSnapshot } from "@/lib/schema";
import { Snapshot } from "@/lib/schema";

const CURRENT_KEY = "kalo/currentSnapshot";
const PREVIOUS_KEY = "kalo/previousSnapshot";
const THRESHOLD_KEY = "kalo/lowThreshold";

export default function ReviewPage() {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<TSnapshot | null>(null);
  const [previousSnapshot, setPreviousSnapshot] = useState<TSnapshot | null>(null);
  const [threshold, setThreshold] = useState(0.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const current = (await get<TSnapshot>(CURRENT_KEY)) ?? null;
      const previous = (await get<TSnapshot>(PREVIOUS_KEY)) ?? null;
      const storedThreshold = (await get<number>(THRESHOLD_KEY)) ?? current?.low_threshold_percent ?? 0.25;

      if (!mounted) return;
      setSnapshot(current);
      setPreviousSnapshot(previous);
      setThreshold(storedThreshold);
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleItemsChange = async (items: TSnapshot["items"]) => {
    if (!snapshot) return;
    const updated = { ...snapshot, items };
    setSnapshot(updated);
    await set(CURRENT_KEY, updated);
  };

  const handleThresholdChange = async (value: number) => {
    setThreshold(value);
    if (snapshot) {
      const updated = { ...snapshot, low_threshold_percent: value };
      setSnapshot(updated);
      await set(CURRENT_KEY, updated);
    }
    await set(THRESHOLD_KEY, value);
  };

  const handleUploadPrevious = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = Snapshot.parse(JSON.parse(text));
      setPreviousSnapshot(parsed);
      await set(PREVIOUS_KEY, parsed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load snapshot");
    } finally {
      event.target.value = "";
    }
  };

  const handleClearPrevious = async () => {
    setPreviousSnapshot(null);
    await del(PREVIOUS_KEY);
  };

  const handleComputeDiff = async () => {
    if (!snapshot) return;
    await set(CURRENT_KEY, { ...snapshot, low_threshold_percent: threshold });
    router.push("/result");
  };

  if (loading) {
    return (
      <div className="container py-12">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-8 text-center shadow-sm">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
          <p className="relative text-sm text-slate-600">Loading snapshot…</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="container py-12">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-8 text-center shadow-sm">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
          <p className="relative text-sm text-slate-600">
            No snapshot found. Start by{" "}
            <a className="font-semibold text-accent" href="/capture">
              uploading pantry photos
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container flex max-w-6xl flex-col gap-8 py-12">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
          <div className="relative">
            <h1 className="text-2xl font-semibold text-slate-900">Review inventory</h1>
            <p className="mt-2 text-sm text-slate-600">
              Adjust item details or remaining percentages before generating the diff. Changes are stored locally for this session.
            </p>
            <p className="mt-4 text-xs text-slate-500">
              Session ID: {snapshot.session_id} · Captured {new Date(snapshot.captured_at).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent" />
          <div className="relative">
            <h2 className="text-lg font-semibold text-slate-900">Previous snapshot</h2>
            {previousSnapshot ? (
              <div className="mt-2 space-y-2 text-sm text-slate-600">
                <p>{previousSnapshot.session_id}</p>
                <p>{new Date(previousSnapshot.captured_at).toLocaleString()}</p>
                <button
                  type="button"
                  onClick={handleClearPrevious}
                  className="text-xs font-semibold text-red-500 hover:underline"
                >
                  Remove baseline
                </button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-600">
                Upload a previous run JSON to use as the comparison baseline.
              </p>
            )}
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-accent">
              <input
                type="file"
                accept="application/json"
                onChange={handleUploadPrevious}
                className="hidden"
              />
              <span className="group relative inline-flex items-center justify-center overflow-hidden rounded-full border border-accent px-4 py-2 text-xs transition duration-300 hover:-translate-y-0.5">
                <span className="relative z-10">Upload snapshot JSON</span>
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-accent/20 via-transparent to-accent/20 opacity-0 transition duration-300 group-hover:opacity-100" />
              </span>
            </label>
            {error && (
              <p className="mt-2 text-xs text-red-500">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>

      <InventoryTable items={snapshot.items} onChange={handleItemsChange} />

      <ThresholdSlider value={threshold} onChange={handleThresholdChange} />

      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative">
            <h2 className="text-lg font-semibold text-slate-900">Ready to diff</h2>
            <p className="text-sm text-slate-600">
              Generate present, low, missing, and new lists using the current snapshot.
            </p>
          </div>
          <button
            type="button"
            onClick={handleComputeDiff}
            className="group relative inline-flex items-center justify-center overflow-hidden rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/30 transition duration-300 hover:-translate-y-0.5"
          >
            <span className="relative z-10">Compute diff</span>
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-white/30 opacity-0 transition duration-300 group-hover:opacity-100" />
          </button>
        </div>
      </div>
    </div>
  );
}
