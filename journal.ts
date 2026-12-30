/*
 * TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
 * The function writes a JSON line with the decision, the market snapshot and a placeholder for the outcome.
 * The outcome will be filled in by the next round when the trade result is known.
 */
import { appendFile } from "node:fs/promises";
import type { Decision, Snapshot } from "./racer.js";

/**
 * Record a decision and its inputs.
 * The outcome is not yet known, so we store `null` and will update it in the next round.
 */
export async function record(snap: Snapshot, d: Decision) {
  const last = snap.candles[snap.candles.length - 1]?.c ?? null;
  const entry = {
    at: new Date().toISOString(),
    asset: snap.asset,
    price: last,
    ...d,
    outcome: null,
  };
  await appendFile("journal.jsonl", JSON.stringify(entry) + "\n");
}
