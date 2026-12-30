/*
 * PIT STRATEGY · what kind of market is this?
 * The regime is decided from the last 20 candles:
 *   - If the 14‑period ATR is higher than the median ATR of the last 20 candles → volatile
 *   - Otherwise, if the 20‑period EMA is above the 50‑period EMA → trending
 *   - Otherwise, if the 20‑period EMA is below the 50‑period EMA → ranging
 *   - If we cannot compute enough data, we return "unknown"
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

/** simple exponential moving average */
function ema(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let emaPrev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) {
    emaPrev = values[i] * k + emaPrev * (1 - k);
  }
  return emaPrev;
}

/** average true range over the last n candles */
function atr(candles: { h: number; l: number; c: number }[], period: number): number | null {
  if (candles.length < period + 1) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i].c;
    const h = candles[i].h;
    const l = candles[i].l;
    const prevC = candles[i - 1].c;
    const tr = Math.max(h - l, Math.abs(h - prevC), Math.abs(l - prevC));
    trs.push(tr);
  }
  const sum = trs.slice(-period).reduce((a, b) => a + b, 0);
  return sum / period;
}

/** median of an array of numbers */
function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function regimeOf(snap: Snapshot): Regime {
  const candles = snap.candles;
  if (candles.length < 50) return "unknown"; // need enough data for 50‑EMA

  const closes = candles.map(c => c.c);
  const highs = candles.map(c => c.h);
  const lows = candles.map(c => c.l);

  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const atr14 = atr(candles, 14);
  const atrMedian = median(candles.map(c => c.h - c.l)); // simple median of ranges

  if (atr14 === null || ema20 === null || ema50 === null) return "unknown";

  if (atr14 > atrMedian) return "volatile";
  if (ema20 > ema50) return "trending";
  if (ema20 < ema50) return "ranging";
  return "unknown";
}
