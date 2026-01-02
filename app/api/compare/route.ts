import { NextRequest, NextResponse } from "next/server";
import { Comparison, Snapshot } from "@/lib/schema";
import { compareSnapshots } from "@/lib/compare";
import { readSnapshot } from "@/lib/fsstore";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      current_snapshot,
      previous_snapshot,
      session_id,
      previous_session_id,
      low_threshold_percent
    } = body ?? {};

    const current = current_snapshot
      ? Snapshot.parse(current_snapshot)
      : session_id
        ? await readSnapshot(session_id)
        : null;

    if (!current) {
      return NextResponse.json(
        { error: "missing_current_snapshot" },
        { status: 400 }
      );
    }

    const previous = previous_snapshot
      ? Snapshot.parse(previous_snapshot)
      : previous_session_id
        ? await readSnapshot(previous_session_id).catch(() => null)
        : null;

    const comparison = compareSnapshots(
      current,
      previous ?? undefined,
      low_threshold_percent ?? current.low_threshold_percent ?? 0.25
    );

    return NextResponse.json(Comparison.parse(comparison));
  } catch (error) {
    console.error("[compare-route]", error);
    return NextResponse.json(
      { error: "failed_to_compare" },
      { status: 500 }
    );
  }
}
