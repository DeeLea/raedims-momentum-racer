# Raedims Momentum Racer

## What it does
My racer trades BTC, ETH, and SOL perpetual futures on Hyperliquid using 5‑minute candles. It looks for a bullish trend when the 20‑period EMA is above the 50‑period EMA and the RSI (14) is above 55; it looks for a bearish trend when the 20‑EMA is below the 50‑EMA and the RSI is below 45.

## Method
A trade is entered only if the EMA crossover and the RSI signal agree and the market is not flagged as choppy (ATR(14) below its 20‑period median). Position size is 1% of equity per trade with up to 3× leverage. A hard stop‑loss is set at 1. 5% of entry price (or 0. 5% equity loss) and a take‑profit at 3% of entry price. If the daily loss reaches 5% of equity the racer stays flat for the rest of the day. It places at most one order per minute and must complete at least 10 trades each week to be ranked.

- data.ts: AERODYNAMICS · market data for practice and backtests.
- risk.ts: BRAKES · position size, stop and take‑profit.
- agent.ts: Raedims Momentum Racer · a trading racer for the Elyra Arena.
- arena.ts: RACE · drives your racer in the Elyra Arena: the weekly race on simulated capital and REAL prices.
- racer.ts: THE CAR · puts the parts together: pit strategy → engine → brakes.
- regime.ts: PIT STRATEGY · what kind of market is this?
- signal.ts: ENGINE · the signal: what makes your racer move.
- journal.ts: TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
- backtest.ts: TEST TRACK · replays your racer on past candles.

## Data
Real public sources read by data.ts: Hyperliquid. No invented numbers: every figure comes from the source at the time of the run.

## What I changed from the starter
The first version was built in the Elyra Builder Studio from my own description.
- risk.ts: Make it safer: smaller size, tighter daily loss limit, and stay out when volatility is extreme.

## Limits
Paper trading only in the Arena (BTC, ETH and SOL perpetuals, max 3x). It has not been tested with real funds. Next: improve it from its weekly results.
