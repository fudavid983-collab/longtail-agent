import { ADDRESS, NEW_POOLS } from './sources.js'

export const ATTRIBUTION = 'Data by Coingecko API'
export const API_LINK = 'https://www.coingecko.com/en/api'
export const LIMITS = {
  reserveCeiling: 1000000,
  capCeiling: 10000000,
  volumeFloor: 5000,
  volumeRatio: 3,
  priorHourFloor: 500,
  volumeTrades: 15,
  newAge: 120,
  newReserve: 15000,
  newTrades: 10,
  reserveChange: 30,
  priceMargin: 10,
  baselineMin: 5,
  baselineMax: 90,
}

const fields = {
  name: ['Pool name', 'name'],
  cap: ['Reported market cap · USD', 'market_cap_usd'],
  fdv: ['Fully diluted valuation · USD', 'fdv_usd'],
  created: ['Created at · UTC', 'pool_created_at'],
  reserve: ['Reserve · USD', 'reserve_in_usd'],
  h1: ['Volume, latest hour · USD', 'volume_usd.h1'],
  h6: ['Volume, six hours · USD', 'volume_usd.h6'],
  buys: ['Buys, latest hour', 'transactions.h1.buys'],
  sells: ['Sells, latest hour', 'transactions.h1.sells'],
  basePrice: ['Base token price · USD', 'base_token_price_usd'],
  quotePrice: ['Quote token price · USD', 'quote_token_price_usd'],
}

function number(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

export function normalize(feeds) {
  const pools = new Map()
  for (const feed of feeds) {
    for (const [index, row] of (feed.data ?? []).entries()) {
      const address = row?.attributes?.address
      if (typeof address !== 'string' || !ADDRESS.test(address) || pools.has(address)) continue
      const metrics = Object.fromEntries(Object.entries(fields).map(([key, [label, path]]) => {
        const value = path.split('.').reduce((object, segment) => object?.[segment], row.attributes)
        return [key, {
          label,
          value: ['name', 'created'].includes(key) ? (typeof value === 'string' ? value : null) : number(value),
          endpoint: feed.endpoint,
          pointer: '/data/' + index + '/attributes/' + path.replaceAll('.', '/'),
          observedAt: feed.observedAt,
          poolId: typeof row.id === 'string' ? row.id : 'solana_' + address,
        }]
      }))
      const name = metrics.name.value || address
      pools.set(address, { address, name, observedAt: feed.observedAt, endpoint: feed.endpoint, metrics })
    }
  }
  return [...pools.values()]
}

function change(current, baseline) {
  if (current === null || !(baseline > 0)) return null
  const percent = (current - baseline) / baseline * 100
  return Number.isFinite(percent) ? percent : null
}

function round(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value)
}

export function evaluate(pool, previous, chain) {
  const { metrics } = pool
  const { reserve, h1, h6, buys, sells, created, basePrice, quotePrice } =
    Object.fromEntries(Object.entries(metrics).map(([name, source]) => [name, source.value]))
  const observed = Date.parse(pool.observedAt)
  const age = (observed - Date.parse(created)) / 60000
  const trades = buys === null || sells === null ? null : buys + sells
  const signals = []
  const checks = []

  const priorHourly = h6 === null || h1 === null ? null : (h6 - h1) / 5
  if (h1 >= LIMITS.volumeFloor) {
    if (age < 360 || !Number.isFinite(age) || priorHourly === null || priorHourly < LIMITS.priorHourFloor) {
      checks.push('Volume spike withheld · insufficient prior trading history or inconsistent volume windows.')
    } else if (h1 / priorHourly >= LIMITS.volumeRatio) {
      if (trades >= LIMITS.volumeTrades) {
        signals.push({
          type: 'Volume spike', score: 40,
          summary: '$' + round(h1) + ' in the latest hour, ' + round(h1 / priorHourly) +
            '× the preceding five-hour hourly average ($' + round(priorHourly) + '), across ' + trades + ' trades.',
          evidence: [metrics.h1, metrics.h6, metrics.buys, metrics.sells, metrics.created],
        })
      } else {
        checks.push('Volume spike withheld · too few reported trades to corroborate the volume jump.')
      }
    }
  }

  if (pool.endpoint.startsWith(NEW_POOLS) && age >= 0 && age <= LIMITS.newAge) {
    if (reserve >= LIMITS.newReserve && trades >= LIMITS.newTrades && chain.status === 'verified') {
      signals.push({
        type: 'New pool', score: 25,
        summary: 'Pool age ' + round(age) + ' min, with $' + round(reserve) + ' in reserves and ' + trades + ' trades in the latest hour.',
        evidence: [metrics.created, metrics.reserve, metrics.buys, metrics.sells],
      })
    } else {
      checks.push('New pool withheld · requires minimum reserves, trade count and a finalized Solana account.')
    }
  }

  const prior = previous?.metrics
  const elapsed = (observed - Date.parse(previous?.observedAt)) / 60000
  if (!prior || elapsed < LIMITS.baselineMin || elapsed > LIMITS.baselineMax) {
    checks.push('Liquidity comparison waiting for a previous reserve observation 5–90 minutes old.')
  } else {
    const reserveChange = change(reserve, prior.reserve.value)
    if (reserveChange === null || prior.reserve.value < LIMITS.newReserve) {
      checks.push('Liquidity comparison withheld · missing reserve or thin prior reserve.')
    } else if (Math.abs(reserveChange) >= LIMITS.reserveChange) {
      const baseMove = change(basePrice, prior.basePrice.value)
      const quoteMove = change(quotePrice, prior.quotePrice.value)
      if (baseMove === null || quoteMove === null ||
          Math.abs(reserveChange) < Math.max(Math.abs(baseMove), Math.abs(quoteMove)) + LIMITS.priceMargin) {
        checks.push('Liquidity change withheld · token repricing could explain the USD reserve move, or price inputs are missing.')
      } else {
        signals.push({
          type: 'Liquidity change', score: 35,
          summary: 'USD reserves moved ' + (reserveChange > 0 ? '+' : '') + round(reserveChange) + '% over ' +
            round(elapsed) + ' min ($' + round(prior.reserve.value) + ' → $' + round(reserve) + '). ' +
            'Base / quote prices moved ' + round(baseMove) + '% / ' + round(quoteMove) + '%.',
          evidence: [prior.reserve, metrics.reserve, prior.basePrice, metrics.basePrice, prior.quotePrice, metrics.quotePrice],
        })
      }
    }
  }
  return { ...pool, chain, signals, checks, score: signals.reduce((sum, signal) => sum + signal.score, 0) }
}

export async function monitor(source, previous, mode) {
  const feeds = await source.pools()
  const warnings = feeds.flatMap(feed => feed.error ? [feed.error] : [])
  if (feeds.every(feed => feed.error)) throw new Error(warnings.join(' | '))

  const candidates = normalize(feeds).filter(({ metrics }) => {
    const reserve = metrics.reserve.value
    const cap = metrics.cap.value || metrics.fdv.value
    return reserve !== null && reserve <= LIMITS.reserveCeiling && (!cap || cap <= LIMITS.capCeiling)
  })
  const confirmation = await source.verify(candidates.map(pool => pool.address))
  if (confirmation.error) warnings.push(confirmation.error)

  const findings = candidates.map((pool, index) => {
    const account = confirmation.accounts?.[index]
    const chain = {
      status: account ? 'verified' : account === null ? 'missing' : 'unavailable',
      slot: confirmation.slot ?? null,
      owner: account?.owner ?? null,
    }
    return evaluate(pool, previous[pool.address], chain)
  }).sort((a, b) => b.score - a.score || a.address.localeCompare(b.address))

  const generatedAt = mode === 'mock' ? feeds[0].observedAt : new Date().toISOString()
  const cutoff = Date.parse(generatedAt) - LIMITS.baselineMax * 60000
  const observations = Object.fromEntries(Object.entries(previous).filter(([, pool]) => Date.parse(pool.observedAt) >= cutoff))
  for (const pool of candidates) {
    const recorded = observations[pool.address]
    // Retain a usable baseline when a manual restart arrives between scheduled scans.
    if (!recorded || Date.parse(pool.observedAt) - Date.parse(recorded.observedAt) >= LIMITS.baselineMin * 60000) {
      observations[pool.address] = pool
    }
  }
  return {
    observations,
    report: { mode, generatedAt, warnings, findings, attribution: ATTRIBUTION, limits: LIMITS },
  }
}
