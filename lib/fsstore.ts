import fs from "fs/promises";
import path from "path";
import { Snapshot, type TSnapshot } from "./schema";

const DATA_DIR = path.join(process.cwd(), "data");
const memoryStore = new Map<string, TSnapshot>();
const USE_MEMORY =
  process.env.DATA_STORE?.toLowerCase() === "memory" ||
  process.env.NEXT_RUNTIME === "edge";

export async function writeSnapshot(snapshot: TSnapshot) {
  if (USE_MEMORY) {
    memoryStore.set(snapshot.session_id, snapshot);
    return;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, `${snapshot.session_id}.json`);
  await fs.writeFile(file, JSON.stringify(snapshot, null, 2), "utf-8");
}

export async function readSnapshot(sessionId: string): Promise<TSnapshot> {
  if (USE_MEMORY) {
    const snapshot = memoryStore.get(sessionId);
    if (!snapshot) {
      throw new Error(`Snapshot ${sessionId} not found`);
    }
    return snapshot;
  }
  const file = path.join(DATA_DIR, `${sessionId}.json`);
  const raw = await fs.readFile(file, "utf-8");
  const parsed = JSON.parse(raw);
  return Snapshot.parse(parsed);
}
