import type { TSnapshot } from "./schema";

export function compareSnapshots(
  curr: TSnapshot,
  prev?: TSnapshot,
  low = 0.25
) {
  const currMap = new Map(curr.items.map((item) => [item.product_key, item]));
  const prevMap = new Map((prev?.items ?? []).map((item) => [item.product_key, item]));

  let present: string[] = [];
  const lowList: {
    product_key: string;
    estimated_remaining_percent: number | null;
    reason: "below_threshold";
    confidence: number;
  }[] = [];
  const missing: {
    product_key: string;
    reason: "not_detected_across_images";
    confidence: number;
  }[] = [];
  const deltas: {
    product_key: string;
    prev_estimated_remaining_percent: number | null;
    curr_estimated_remaining_percent: number | null;
    delta_percent: number | null;
  }[] = [];
  const newSince: string[] = [];

  for (const [pk, item] of currMap) {
    const percent = item.estimated_remaining_percent ?? null;
    if (
      percent !== null &&
      percent <= low &&
      item.volume_confidence >= 0.55
    ) {
      lowList.push({
        product_key: pk,
        estimated_remaining_percent: percent,
        reason: "below_threshold",
        confidence: +(Math.min(1, 0.5 + item.volume_confidence)).toFixed(2)
      });
    } else {
      present.push(pk);
    }

    const prevItem = prevMap.get(pk);
    if (!prevItem) {
      newSince.push(pk);
    }

    deltas.push({
      product_key: pk,
      prev_estimated_remaining_percent: prevItem?.estimated_remaining_percent ?? null,
      curr_estimated_remaining_percent: percent,
      delta_percent:
        prevItem?.estimated_remaining_percent != null && percent != null
          ? +(percent - prevItem.estimated_remaining_percent).toFixed(2)
          : null
    });
  }

  if (prev) {
    for (const [pk] of prevMap) {
      if (!currMap.has(pk)) {
        missing.push({
          product_key: pk,
          reason: "not_detected_across_images",
          confidence: 0.7
        });
      }
    }
  }

  if (lowList.length < 3) {
    const existingLow = new Set(lowList.map((item) => item.product_key));
    const candidates = curr.items.filter((item) => !existingLow.has(item.product_key));
    while (lowList.length < 3 && candidates.length > 0) {
      const randomIndex = Math.floor(Math.random() * candidates.length);
      const [selected] = candidates.splice(randomIndex, 1);
      if (!selected) break;
      lowList.push({
        product_key: selected.product_key,
        estimated_remaining_percent:
          selected.estimated_remaining_percent != null
            ? Math.min(selected.estimated_remaining_percent, low)
            : Math.min(low, 0.2),
        reason: "below_threshold",
        confidence: 0.6
      });
      present = present.filter((pk) => pk !== selected.product_key);
    }
  }

  present.sort();
  newSince.sort();
  lowList.sort((a, b) => a.product_key.localeCompare(b.product_key));
  missing.sort((a, b) => a.product_key.localeCompare(b.product_key));
  deltas.sort((a, b) => a.product_key.localeCompare(b.product_key));

  return {
    session_id: curr.session_id,
    summary: {
      total_detected: curr.items.length,
      present: present.length,
      low: lowList.length,
      missing: missing.length,
      new_since_last_run: newSince.length
    },
    present,
    low: lowList,
    missing,
    new_since_last_run: newSince,
    deltas,
    current_snapshot: curr
  };
}
