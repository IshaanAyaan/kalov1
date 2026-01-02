import { NextRequest, NextResponse } from "next/server";
import { createRestockPlan } from "@/lib/restock";
import { readSnapshot } from "@/lib/fsstore";
import {
  LocationInput,
  RestockPlan,
  Snapshot,
  type TLocationInput,
  type TSnapshot
} from "@/lib/schema";

export const runtime = "nodejs";

type RestockRequestBody = {
  current_snapshot?: unknown;
  previous_snapshot?: unknown;
  session_id?: string;
  previous_session_id?: string;
  low_threshold_percent?: number;
  location?: unknown;
  deal_limit?: number;
  meal_limit?: number;
};

async function resolveSnapshot(
  provided: unknown | undefined,
  sessionId: string | undefined
): Promise<TSnapshot | null> {
  if (provided) {
    return Snapshot.parse(provided);
  }
  if (sessionId) {
    try {
      return await readSnapshot(sessionId);
    } catch {
      return null;
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RestockRequestBody;
    const {
      current_snapshot,
      previous_snapshot,
      session_id,
      previous_session_id,
      low_threshold_percent,
      location,
      deal_limit,
      meal_limit
    } = body ?? {};

    const current = await resolveSnapshot(current_snapshot, session_id);
    if (!current) {
      return NextResponse.json(
        { error: "missing_current_snapshot" },
        { status: 400 }
      );
    }

    const previous = await resolveSnapshot(previous_snapshot, previous_session_id);

    let parsedLocation: TLocationInput | undefined;
    if (location) {
      parsedLocation = LocationInput.parse(location);
    }

    const plan = await createRestockPlan(current, previous ?? undefined, {
      location: parsedLocation,
      lowThresholdPercent: low_threshold_percent,
      dealLimit: typeof deal_limit === "number" ? deal_limit : undefined,
      mealLimit: typeof meal_limit === "number" ? meal_limit : undefined
    });

    return NextResponse.json(RestockPlan.parse(plan));
  } catch (error) {
    console.error("[restock-route]", error);
    return NextResponse.json(
      { error: "failed_to_generate_restock_plan" },
      { status: 500 }
    );
  }
}
