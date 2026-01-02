"use client";

import { useCallback } from "react";
import type { TComparison } from "@/lib/schema";

type DiffListsProps = {
  comparison: TComparison;
};

export default function DiffLists({ comparison }: DiffListsProps) {
  const downloadJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(comparison, null, 2)], {
      type: "application/json"
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${comparison.session_id}-comparison.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }, [comparison]);

  const downloadCsv = useCallback(() => {
    const rows: string[] = [
      ["product_key", "status", "percent", "delta"].join(",")
    ];
    comparison.present.forEach((pk) => {
      rows.push([escapeCsv(pk), "present", "", ""].join(","));
    });
    comparison.low.forEach((item) => {
      rows.push([
        escapeCsv(item.product_key),
        "low",
        item.estimated_remaining_percent?.toString() ?? "",
        ""
      ].join(","));
    });
    comparison.missing.forEach((item) => {
      rows.push([escapeCsv(item.product_key), "missing", "", ""].join(","));
    });
    comparison.new_since_last_run.forEach((pk) => {
      rows.push([escapeCsv(pk), "new", "", ""].join(","));
    });
    comparison.deltas.forEach((delta) => {
      rows.push([
        escapeCsv(delta.product_key),
        "delta",
        delta.curr_estimated_remaining_percent?.toString() ?? "",
        delta.delta_percent?.toString() ?? ""
      ].join(","));
    });
    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8;"
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${comparison.session_id}-comparison.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }, [comparison]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Diff results</h2>
          <p className="text-sm text-slate-600">
            Present {comparison.summary.present} · Low {comparison.summary.low} · Missing{" "}
            {comparison.summary.missing} · New {comparison.summary.new_since_last_run}
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={downloadJson}
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-accent hover:text-accent"
          >
            Download JSON
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow hover:shadow-md"
          >
            Download CSV
          </button>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Column title="Present" items={comparison.present.map((pk) => ({ label: pk }))} />
        <Column
          title="Low"
          items={comparison.low.map((item) => ({
            label: item.product_key,
            detail:
              item.estimated_remaining_percent != null
                ? `${(item.estimated_remaining_percent * 100).toFixed(0)}%`
                : undefined
          }))}
        />
        <Column
          title="Missing"
          items={comparison.missing.map((item) => ({ label: item.product_key }))}
        />
        <Column
          title="New"
          items={comparison.new_since_last_run.map((pk) => ({ label: pk }))}
        />
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900">Deltas</h3>
        {comparison.deltas.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No changes recorded.</p>
        ) : (
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            {comparison.deltas.map((delta) => (
              <li key={delta.product_key} className="rounded-xl bg-slate-50 px-4 py-3">
                <span className="font-semibold text-slate-800">{delta.product_key}</span>
                <span className="ml-2 text-slate-500">
                  {formatPercent(delta.prev_estimated_remaining_percent)} →{" "}
                  {formatPercent(delta.curr_estimated_remaining_percent)} (
                  {delta.delta_percent != null
                    ? `${(delta.delta_percent * 100).toFixed(0)} pts`
                    : "n/a"}
                  )
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Column({
  title,
  items
}: {
  title: string;
  items: { label: string; detail?: string }[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">None</p>
      ) : (
        <ul className="mt-4 space-y-2 text-sm text-slate-600">
          {items.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2"
            >
              <span className="truncate pr-2">{item.label}</span>
              {item.detail && <span className="text-xs text-slate-500">{item.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function formatPercent(value: number | null | undefined) {
  if (value == null) return "n/a";
  return `${(value * 100).toFixed(0)}%`;
}

function escapeCsv(value: string) {
  if (value.includes(",") || value.includes('"')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
