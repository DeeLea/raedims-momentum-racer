/*
 * ENGINE · the signal: what makes your racer move.
 * Implements the member's described strategy:
 *   • Bullish when EMA20 > EMA50 and RSI14 > 55
 *   • Bearish when EMA20 < EMA50 and RSI14 < 45
 *   • No trade when the market is choppy (ATR14 above its 20‑period median)
 *   • Returns a clear reason for every decision.
 *   • NEW: a second independent signal (MACD) is added. A trade is taken only
 *     when both the original EMA/RSI signal **and** the MACD signal agree.
 */
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = { bias: "long" | "short" | "flat"; strength: number; reason: string };

/** simple exponential moving average */
function ema(values: number[], period: number): number {
  const k = 2 / (period + 1);
  let emaPrev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) {
    emaPrev = values[i] * k + emaPrev * (1 - k);
  }
  return emaPrev;
}

/** relative strength index, 14‑period */
function rsi(values: number[], period = 14): number {
  if (values.length < period + 1) return 50; // neutral if not enough data
  let gains = 0,
    losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change; else losses -= change; // losses as positive number
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/** true range for a single candle */
function trueRange(prevClose: number, high: number, low: number): number {
  return Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
}

/** average true range, 14‑period */
function atr(candles: { h: number; l: number; c: number }[], period = 14): number {
  if (candles.length < period + 1) return 0;
  const trs = [];
  for (let i = candles.length - period; i < candles.length; i++) {
    const prevClose = candles[i - 1].c;
    const { h, l, c } = candles[i];
    trs.push(trueRange(prevClose, h, l));
  }
  return trs.reduce((a, b) => a + b, 0) / period;
}

/** median of an array of numbers */
function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** MACD (12‑EMA minus 26‑EMA) and signal line (9‑EMA of MACD) */
function macd(values: number[]): { macd: number; signal: number } {
  if (values.length < 26) return { macd: 0, signal: 0 };
  const ema12 = ema(values, 12);
  const ema26 = ema(values, 26);
  const macdVal = ema12 - ema26;
  // For signal line we need a series of MACD values; approximate using the same period
  // by recomputing over the last 9 values if enough data exists.
  const macdSeries: number[] = [];
  for (let i = values.length - 9; i < values.length; i++) {
    const slice = values.slice(0, i + 1);
    if (slice.length >= 26) {
      const e12 = ema(slice, 12);
      const e26 = ema(slice, 26);
      macdSeries.push(e12 - e26);
    }
  }
  const signalLine = macdSeries.length ? ema(macdSeries, 9) : macdVal;
  return { macd: macdVal, signal: signalLine };
}

/** second independent signal based on MACD */
function macdSignal(values: number[]): { bias: "long" | "short" | "flat"; reason: string } {
  const { macd, signal } = macd(values);
  if (macd > signal) {
    return { bias: "long", reason: `MACD bullish (MACD ${macd.toFixed(2)} > signal ${signal.toFixed(2)})` };
  }
  if (macd < signal) {
    return { bias: "short", reason: `MACD bearish (MACD ${macd.toFixed(2)} < signal ${signal.toFixed(2)})` };
  }
  return { bias: "flat", reason: `MACD neutral (MACD ${macd.toFixed(2)} ≈ signal ${signal.toFixed(2)})` };
}

export function signal(snap: Snapshot, regime: Regime): Signal {
  const closes = snap.candles.map(c => c.c);
  const highs = snap.candles.map(c => c.h);
  const lows = snap.candles.map(c => c.l);

  // compute primary indicators
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const rsi14 = rsi(closes, 14);
  const atr14 = atr(snap.candles, 14);

  // median ATR of the last 20 periods for choppiness check
  const atr20Values: number[] = [];
  if (snap.candles.length >= 21) {
    for (let i = snap.candles.length - 20; i < snap.candles.length; i++) {
      const slice = snap.candles.slice(i - 14, i + 1);
      atr20Values.push(atr(slice, 14));
    }
  }
  const atr20Median = atr20Values.length ? median(atr20Values) : Number.MAX_VALUE;

  // daily loss limit from regime (if provided)
  if ((regime as any).dailyLossExceeded) {
    return { bias: "flat", strength: 0, reason: "Daily loss limit reached, staying flat." };
  }

  // choppy market check
  if (atr14 > atr20Median) {
    return { bias: "flat", strength: 0, reason: "Market is choppy (ATR14 above 20‑period median)." };
  }

  // primary EMA/RSI signal
  let primaryBias: "long" | "short" | "flat" = "flat";
  let primaryReason = "";
  if (ema20 > ema50 && rsi14 > 55) {
    primaryBias = "long";
    primaryReason = `Bullish: EMA20 (${ema20.toFixed(2)}) > EMA50 (${ema50.toFixed(2)}) and RSI14 (${rsi14.toFixed(1)}) > 55.`;
  } else if (ema20 < ema50 && rsi14 < 45) {
    primaryBias = "short";
    primaryReason = `Bearish: EMA20 (${ema20.toFixed(2)}) < EMA50 (${ema50.toFixed(2)}) and RSI14 (${rsi14.toFixed(1)}) < 45.`;
  } else {
    primaryBias = "flat";
    primaryReason = `No clear edge (EMA20 ${ema20.toFixed(2)} vs EMA50 ${ema50.toFixed(2)}, RSI14 ${rsi14.toFixed(1)}).`;
  }

  // secondary MACD signal
  const macdRes = macdSignal(closes);

  // combine: trade only when both signals agree and are not flat
  if (primaryBias !== "flat" && macdRes.bias !== "flat" && primaryBias === macdRes.bias) {
    const combinedReason = `${primaryReason} && ${macdRes.reason}`;
    return { bias: primaryBias, strength: 1, reason: combinedReason };
  }

  // otherwise stay flat
  const flatReason = `Signals disagree or neutral (primary: ${primaryBias}, MACD: ${macdRes.bias}).`;
  return { bias: "flat", strength: 0, reason: flatReason };
}
