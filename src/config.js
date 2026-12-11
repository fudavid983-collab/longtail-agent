import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'

const tuning = {
  reserveCeiling: ['RESERVE_CEILING_USD', 1000000],
  capCeiling: ['CAP_CEILING_USD', 10000000],
  volumeFloor: ['VOLUME_FLOOR_USD', 5000],
  volumeRatio: ['VOLUME_RATIO', 3],
  priorHourFloor: ['VOLUME_PRIOR_HOUR_FLOOR_USD', 500],
  volumeTrades: ['VOLUME_MIN_TRADES', 15],
  volumeSnapshotRatio: ['VOLUME_SNAPSHOT_RATIO', 1.5],
  newAge: ['NEW_POOL_MAX_AGE_MINUTES', 120],
  newReserve: ['NEW_POOL_MIN_RESERVE_USD', 15000],
  newTrades: ['NEW_POOL_MIN_TRADES', 10],
  reserveChange: ['LIQUIDITY_CHANGE_PERCENT', 30],
  liquidityReserve: ['LIQUIDITY_MIN_PRIOR_RESERVE_USD', 15000],
  priceMargin: ['LIQUIDITY_PRICE_MARGIN_POINTS', 10, 0],
  priceChange: ['PRICE_CHANGE_PERCENT', 25],
  priceReserve: ['PRICE_MIN_RESERVE_USD', 15000],
  priceTrades: ['PRICE_MIN_TRADES', 15],
  baselineMin: ['BASELINE_MIN_MINUTES', 5],
  baselineMax: ['BASELINE_MAX_MINUTES', 90],
}

export function settings(local = {}, environment = {}) {
  const values = { ...local, ...environment }
  function number(name, fallback, min = 0.000001) {
    const raw = values[name]?.trim()
    const value = raw ? Number(raw) : fallback
    if (!Number.isFinite(value) || value < min) throw new Error(name + ' must be a number ≥ ' + min + '.')
    return value
  }
  function integer(name, fallback, min, max) {
    const value = number(name, fallback, min)
    if (!Number.isInteger(value) || value > max) throw new Error(name + ' must be an integer from ' + min + ' to ' + max + '.')
    return value
  }
  const limits = Object.fromEntries(Object.entries(tuning).map(([field, [name, fallback, min]]) =>
    [field, number(name, fallback, min)]))
  if (limits.baselineMin < 1 || limits.baselineMax <= limits.baselineMin || limits.baselineMax > 1440) {
    throw new Error('Baseline windows must satisfy 1 ≤ minimum < maximum ≤ 1440 minutes.')
  }
  const key = local.COINGECKO_API_KEY?.trim()
  const plan = values.COINGECKO_API_PLAN?.trim() || 'pro'
  if (key && !['pro', 'demo'].includes(plan)) throw new Error('COINGECKO_API_PLAN must be pro or demo.')
  const intervalMs = integer('POLL_INTERVAL_SECONDS', 300, 1, 86400) * 1000
  const retryMaxMs = integer('RETRY_MAX_SECONDS', 3600, 1, 86400) * 1000
  if (retryMaxMs < intervalMs) throw new Error('RETRY_MAX_SECONDS must be at least POLL_INTERVAL_SECONDS.')
  return {
    key, plan, limits, intervalMs, retryMaxMs,
    mode: key ? 'live' : 'mock',
    cooldownMs: number('ALERT_COOLDOWN_MINUTES', 30, 0) * 60000,
    host: values.HOST?.trim() || '127.0.0.1',
    port: integer('PORT', 3000, 1, 65535),
    rpcUrl: values.SOLANA_RPC_URL?.trim() || 'https://api.mainnet-beta.solana.com',
  }
}

export async function loadSettings(file) {
  let local = {}
  try {
    local = parseEnv(await readFile(file, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return settings(local, process.env)
}
