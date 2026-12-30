/*
 * BRAKES · position size, stop and take‑profit.
 * The size is calculated so that each trade risks a smaller share of capital.
 * The stop‑loss is set at 1.5 % of the entry price and the take‑profit at 3 %.
 * A tighter daily loss limit (e.g., 2 % of equity) is enforced by the caller –
 * the risk module only reports the size, stop and take values. It also stays out
 * when recent volatility is above a safe threshold.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

/**
 * Calculate trade size and risk limits.
 *
 * @param snap   the market snapshot (must contain `candles` and optional `volatility`)
 * @param sig    the signal produced by the signal module
 * @returns      size, stop and take values for the order
 */
export function sizeAndStops(
  snap: Snapshot,
  sig: Signal,
  options?: { volatilityThreshold?: number; riskPerTradePct?: number }
): { size: number; stop: number; take: number } {
  // Use the last close price as the entry price.
  const last = snap.candles[snap.candles.length - 1].c;

  // If a volatility metric is provided and exceeds the safe limit, stay flat.
  const vol = (snap as any).volatility as number | undefined;
  const volThresh = options?.volatilityThreshold ?? 0.02; // 2 % default
  if (vol !== undefined && vol > volThresh) {
    // Return a zero size so the caller can skip the trade.
    return { size: 0, stop: last, take: last };
  }

  // Direction multiplier: +1 for long, -1 for short.
  const dir = sig.bias === "long" ? 1 : -1;

  // Risk per trade: default 0.75 % of the entry price (smaller than before).
  const riskPct = options?.riskPerTradePct ?? 0.0075;
  const riskPerUnit = riskPct * last;

  // Assume the trader wants to risk 0.5 % of equity on each trade.
  // Since we do not have the equity value here, we return a size that would
  // achieve that risk if equity were 1.0. The caller can scale this by the
  // actual equity.
  const size = 0.005 / riskPerUnit; // size in units of the asset

  // Stop‑loss and take‑profit prices.
  const stop = last * (1 - 0.015 * dir);
  const take = last * (1 + 0.03 * dir);

  return { size, stop, take };
}
