"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { set } from "idb-keyval";
import Dropzone from "../_components/Dropzone";
import type { TSnapshot } from "@/lib/schema";

const CURRENT_KEY = "kalo/currentSnapshot";

export default function CapturePage() {
  const router = useRouter();
  const [snapshot, setSnapshotState] = useState<TSnapshot | null>(null);
  const [saving, setSaving] = useState(false);

  const handleProcessed = async (result: TSnapshot) => {
    setSnapshotState(result);
    await set(CURRENT_KEY, result);
  };

  const goToReview = async () => {
    if (!snapshot) return;
    setSaving(true);
    await set(CURRENT_KEY, snapshot);
    router.push("/review");
  };

  return (
    <div className="container flex max-w-5xl flex-col gap-8 py-12">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-8 shadow-sm">
        <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
        <div className="relative">
          <h1 className="text-3xl font-semibold text-slate-900">Capture pantry photos</h1>
          <p className="mt-3 text-sm text-slate-600">
            Our AI will parse uploaded images into a structured snapshot. Aim for 3–12 photos with even lighting and readable labels.
          </p>
        </div>
      </div>

      <Dropzone onProcessed={handleProcessed} />

      <div className="grid gap-4 md:grid-cols-2">
        <ChecklistCard />
        <TipsCard />
      </div>

      {snapshot && (
        <div className="relative overflow-hidden rounded-3xl border border-accent/30 bg-accent/10 p-6 shadow-sm backdrop-blur">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-white/20" />
          <div className="relative">
            <h2 className="text-xl font-semibold text-slate-900">Snapshot ready</h2>
            <p className="mt-2 text-sm text-slate-600">
              The AI processed {snapshot.items.length} items. Review the details, adjust quantities, then generate a diff.
            </p>
            <div className="mt-4 flex flex-col gap-2 text-sm text-slate-600">
              <span>Session ID: {snapshot.session_id}</span>
              <span>Captured at: {new Date(snapshot.captured_at).toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={goToReview}
              disabled={saving}
              className="group relative mt-4 inline-flex items-center justify-center overflow-hidden rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/30 transition duration-300 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60"
            >
              <span className="relative z-10">{saving ? "Loading…" : "Continue to review"}</span>
              {!saving && (
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-white/30 opacity-0 transition duration-300 group-hover:opacity-100" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ChecklistCard() {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-accent/30 hover:shadow-lg">
      <h2 className="text-lg font-semibold text-slate-900">Capture checklist</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-600">
        <li>• Even lighting, no harsh glare</li>
        <li>• Stand 1–1.5 m away, keep camera level</li>
        <li>• Cover shelves left→right, top→bottom</li>
        <li>• Add close-ups for dense areas and barcodes</li>
      </ul>
    </div>
  );
}

function TipsCard() {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-accent/30 hover:shadow-lg">
      <h2 className="text-lg font-semibold text-slate-900">Session tips</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-600">
        <li>• Use portrait mode for tall shelves</li>
        <li>• Avoid motion blur; hold steady for 1s</li>
        <li>• Include expiry info when visible</li>
        <li>• Replace one blurry photo instead of retaking all</li>
      </ul>
    </div>
  );
}
