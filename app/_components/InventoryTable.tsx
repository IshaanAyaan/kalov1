"use client";

import { useMemo } from "react";
import type { TSnapshot } from "@/lib/schema";

type InventoryTableProps = {
  items: TSnapshot["items"];
  onChange(items: TSnapshot["items"]): void;
};

const units = ["mL", "L", "g", "kg", "count"] as const;

export default function InventoryTable({ items, onChange }: InventoryTableProps) {
  const sortedItems = useMemo(
    () => [...items].sort((a, b) => a.product_key.localeCompare(b.product_key)),
    [items]
  );

  const updateItem = <K extends keyof TSnapshot["items"][number]>(
    index: number,
    key: K,
    value: TSnapshot["items"][number][K]
  ) => {
    const originalIndex = items.findIndex(
      (item) => item.product_key === sortedItems[index].product_key
    );
    if (originalIndex === -1) return;
    const next = items.map((item, idx) =>
      idx === originalIndex ? { ...item, [key]: value } : item
    );
    onChange(next);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">
          Parsed inventory ({items.length})
        </h2>
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">Product</th>
              <th className="px-3 py-3">Brand</th>
              <th className="px-3 py-3">Size</th>
              <th className="px-3 py-3 text-center">Remaining %</th>
              <th className="px-3 py-3 text-center">Conf. (P/I/V)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedItems.map((item, index) => (
              <tr key={item.product_key} className="align-top">
                <td className="px-3 py-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-semibold text-slate-500">
                      Product name
                    </label>
                    <input
                      value={item.product_name}
                      onChange={(event) =>
                        updateItem(index, "product_name", event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    />
                    <label className="text-xs font-semibold text-slate-500">
                      Variant / notes
                    </label>
                    <input
                      value={item.variant ?? ""}
                      onChange={(event) =>
                        updateItem(index, "variant", event.target.value || null)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                      placeholder="Optional"
                    />
                  </div>
                </td>
                <td className="px-3 py-4">
                  <label className="text-xs font-semibold text-slate-500">
                    Brand
                  </label>
                  <input
                    value={item.brand ?? ""}
                    onChange={(event) =>
                      updateItem(index, "brand", event.target.value || null)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    placeholder="Optional"
                  />
                </td>
                <td className="px-3 py-4">
                  <div className="grid grid-cols-[auto_1fr] items-center gap-3">
                    <label className="text-xs font-semibold text-slate-500">
                      Amount
                    </label>
                    <input
                      type="number"
                      value={item.size_amount ?? ""}
                      onChange={(event) =>
                        updateItem(
                          index,
                          "size_amount",
                          event.target.value ? Number(event.target.value) : null
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    />
                    <label className="text-xs font-semibold text-slate-500">
                      Unit
                    </label>
                    <select
                      value={item.size_unit ?? ""}
                      onChange={(event) =>
                        updateItem(
                          index,
                          "size_unit",
                          (event.target.value || null) as (typeof units)[number] | null
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="">—</option>
                      {units.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                    <label className="text-xs font-semibold text-slate-500">
                      Package count
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.package_count}
                      onChange={(event) =>
                        updateItem(index, "package_count", Number(event.target.value) || 1)
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </td>
                <td className="px-3 py-4 text-center">
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.01}
                    value={item.estimated_remaining_percent ?? ""}
                    onChange={(event) =>
                      updateItem(
                        index,
                        "estimated_remaining_percent",
                        event.target.value ? Number(event.target.value) : null
                      )
                    }
                    className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-center focus:border-accent focus:outline-none"
                  />
                </td>
                <td className="px-3 py-4 text-center text-xs text-slate-500">
                  {[
                    item.present_confidence,
                    item.identity_confidence,
                    item.volume_confidence
                  ]
                    .map((value) => value.toFixed(2))
                    .join(" / ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
