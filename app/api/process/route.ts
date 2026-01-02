import { NextRequest, NextResponse } from "next/server";
import { runGemini } from "@/lib/gemini";
import { writeSnapshot } from "@/lib/fsstore";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const files = Array.from(form.values()).filter(
      (value): value is File => value instanceof File
    );

    if (files.length === 0) {
      return NextResponse.json({ error: "no images" }, { status: 400 });
    }

    const sessionId = crypto.randomUUID();
    const buffers = await Promise.all(
      files.map(async (file, index) => ({
        data: Buffer.from(await file.arrayBuffer()),
        mime: file.type || "image/jpeg",
        index
      }))
    );

    const snapshot = await runGemini(buffers);
    const withMeta = {
      ...snapshot,
      session_id: sessionId,
      captured_at: new Date().toISOString()
    };

    await writeSnapshot(withMeta);
    return NextResponse.json(withMeta);
  } catch (error) {
    console.error("[process-route]", error);
    return NextResponse.json(
      { error: "failed_to_process_images" },
      { status: 500 }
    );
  }
}
