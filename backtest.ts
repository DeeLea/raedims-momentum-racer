/*
 * TEST TRACK · replays your racer on past candles.
 * Run it with: npm run backtest <asset>
 * This version adds a simple fee model (0.1% per trade side),
 * reports win rate, total return and the worst draw‑down on the
 * out‑of‑sample period (the last 30% of the data, which was not used
 * for any tuning). The back‑test still uses the same decision logic
 * as the live racer.
 */
import { candles } from "./data.js";
import { decide } from "./racer.js";

// ----- configuration -----
const FEE_RATE = 0.001; // 0.1 % per side, applied on entry and exit
const TRAIN_RATIO = 0.7; // first 70 % of candles are considered "training"

// ----- helper functions -----
/**
 * Apply entry and exit fees to a trade return.
 * @param grossReturn the raw return (e.g. 0.02 for +2 %).
 * @returns net return after fees.
 */
function applyFees(grossReturn: number): number {
  // fee on entry and fee on exit, both proportional to trade size
  const feeFactor = 1 - 2 * FEE_RATE; // lose fee twice
  return grossReturn * feeFactor;
}

/**
 * Compute the worst (maximum) draw‑down of an equity curve.
 * @param equitySeries array of equity values over time.
 * @returns draw‑down as a positive fraction (e.g. 0.15 for 15 %).
 */
function worstDrawdown(equitySeries: number[]): number {
  let peak = equitySeries[0];
  let maxDd = 0;
  for (const eq of equitySeries) {
    if (eq > peak) peak = eq;
    const dd = (peak - eq) / peak;
    if (dd > maxDd) maxDd = dd;
  }
  return maxDd;
}

// ----- main back‑test logic -----
const asset = process.argv[2] ?? "BTC";
const all = await candles(asset, "4h", 180);
if (all.length < 120) throw new Error("Not enough candle data for back‑test.");

// split into training (not used here) and testing windows
const splitIdx = Math.floor(all.length * TRAIN_RATIO);
const testCandles = all.slice(splitIdx - 60); // keep a look‑back window for the first decision

let equity = 1; // start with 1 unit of capital
let wins = 0;
let trades = 0;
const equityCurve: number[] = [equity];

for (let i = 60; i < testCandles.length - 1; i++) {
  const snap = { asset, interval: "4h", candles: testCandles.slice(i - 60, i + 1) };
  const d = await decide(snap);
  if (d.action === "flat") continue;

  // raw price move before fees
  const priceMove = (testCandles[i + 1].c - testCandles[i].c) / testCandles[i].c;
  const direction = d.action === "long" ? 1 : -1;
  const grossReturn = direction * priceMove * d.size;
  const netReturn = applyFees(grossReturn);

  equity *= 1 + netReturn;
  equityCurve.push(equity);
  trades++;
  if (netReturn > 0) wins++;
}

const winRate = trades ? Math.round((wins / trades) * 100) : 0;
const totalReturn = ((equity - 1) * 100).toFixed(1);
const maxDd = (worstDrawdown(equityCurve) * 100).toFixed(1);

console.log(
  `${asset} · ${trades} trades · win rate ${winRate}% · return ${totalReturn}% · worst draw‑down ${maxDd}%`
);
