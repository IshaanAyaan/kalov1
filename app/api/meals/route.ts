import { NextRequest, NextResponse } from "next/server";
import { readSnapshot } from "@/lib/fsstore";
import { createPantryMealPlan } from "@/lib/pantry-meals";
import { MealPlan, Snapshot, type TSnapshot } from "@/lib/schema";

export const runtime = "nodejs";

type MealRequestBody = {
  snapshot?: unknown;
  session_id?: string;
  meal_limit?: number;
  item_limit?: number;
  min_remaining_percent?: number;
  min_confidence?: number;
};

async function resolveSnapshot(input?: unknown, sessionId?: string): Promise<TSnapshot | null> {
  if (input) {
    return Snapshot.parse(input);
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
    const body = (await req.json()) as MealRequestBody;
    const snapshot = await resolveSnapshot(body.snapshot, body.session_id);
    if (!snapshot) {
      return NextResponse.json({ error: "missing_snapshot" }, { status: 400 });
    }

    const plan = await createPantryMealPlan(snapshot, {
      mealLimit: typeof body.meal_limit === "number" ? body.meal_limit : undefined,
      itemLimit: typeof body.item_limit === "number" ? body.item_limit : undefined,
      minRemainingPercent:
        typeof body.min_remaining_percent === "number" ? body.min_remaining_percent : undefined,
      minConfidence:
        typeof body.min_confidence === "number" ? body.min_confidence : undefined
    });

    return NextResponse.json(MealPlan.parse(plan));
  } catch (error) {
    console.error("[meals-route]", error);
    return NextResponse.json({ error: "failed_to_generate_meals" }, { status: 500 });
  }
}
