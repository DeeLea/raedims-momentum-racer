/*
 * AERODYNAMICS · market data for practice and backtests.
 * Candles come from Hyperliquid's public API (no key needed).
 * Added funding and open interest from Hyperliquid's meta endpoint.
 */
import type { Candle, Snapshot } from "./racer.js";

/** fetch candle data for an asset */
export async function candles(asset: string, interval = "4h", days = 120): Promise<Candle[]> {
  const endTime = Date.now();
  const startTime = endTime - days * 864e5;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "candleSnapshot", req: { coin: asset, interval, startTime, endTime } }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);
  const rows = (await r.json()) as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  return rows.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }));
}

/** fetch funding rate and open interest for an asset */
async function metaForAsset(asset: string): Promise<{ funding: number; openInterest: number }> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`meta data answered ${r.status}`);
  // Hyperliquid returns [{ universe: [...] }, [...asset contexts]]
  const [meta, assetData] = (await r.json()) as [
    { universe: { name: string }[] },
    { funding: string; openInterest: string }[]
  ];
  const universe = Array.isArray(meta) ? meta : meta.universe;
  const idx = universe.findIndex(u => u.name === asset);
  if (idx === -1) throw new Error(`asset ${asset} not found in meta response`);
  const data = assetData[idx];
  return { funding: +data.funding, openInterest: +data.openInterest };
}

/** combine candles, funding and open interest into a snapshot */
export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const candlesArr = (await candles(asset, interval, 20)).slice(-60);
  const { funding, openInterest } = await metaForAsset(asset);
  return { asset, interval, candles: candlesArr, funding, openInterest };
}
