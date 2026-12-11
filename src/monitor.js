import { ADDRESS, NEW_POOLS } from './sources.js'
import { settings } from './config.js'

export const ATTRIBUTION = 'Data by CoinGecko API'
export const API_LINK = 'https://www.coingecko.com/en/api'
const { limits: defaults } = settings()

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
  if (current === null || current === undefined || !(baseline > 0)) return null
  const percent = (current - baseline) / baseline * 100
  return Number.isFinite(percent) ? percent : null
}

function round(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value)
}

export function evaluate(pool, previous, chain, limits) {
  const { metrics } = pool
  const { reserve, h1, h6, buys, sells, created, basePrice, quotePrice } =
    Object.fromEntries(Object.entries(metrics).map(([name, source]) => [name, source.value]))
  const observed = Date.parse(pool.observedAt)
  const age = (observed - Date.parse(created)) / 60000
  const trades = buys === null || sells === null ? null : buys + sells
  const signals = []
  const checks = []
  const uncertain = []
  function withhold(type, reason, incomplete = false) {
    checks.push(type + ' withheld · ' + reason)
    if (incomplete) uncertain.push(type)
  }

  const prior = previous?.metrics
  const elapsed = (observed - Date.parse(previous?.observedAt)) / 60000
  const window = limits.baselineMin + '–' + limits.baselineMax + ' minutes old'
  const priorHourly = h6 === null || h1 === null ? null : (h6 - h1) / 5
  if (h1 === null) {
    withhold('Volume spike', 'latest one-hour volume is missing.', true)
  } else if (h1 >= limits.volumeFloor) {
    if (!Number.isFinite(age) || age < 360) {
      withhold('Volume spike', 'a valid creation time and at least six hours of pool history are required.', !Number.isFinite(age))
    } else if (priorHourly === null || priorHourly < limits.priorHourFloor) {
      withhold('Volume spike', 'inconsistent or missing volume windows, or the earlier hourly average is below $' +
        round(limits.priorHourFloor) + '.', priorHourly === null || priorHourly < 0)
    } else if (h1 / priorHourly >= limits.volumeRatio) {
      if (trades === null || trades < limits.volumeTrades) {
        withhold('Volume spike', 'too few reported trades (' + (trades ?? 'missing') + ', minimum ' + limits.volumeTrades + ').', trades === null)
      } else if (prior?.h1?.value == null) {
        withhold('Volume spike', 'waiting for a one-hour volume observation ' + window + '.', true)
      } else if (h1 < prior.h1.value * limits.volumeSnapshotRatio) {
        withhold('Volume spike', 'latest hour volume $' + round(h1) + ' is below ' +
          limits.volumeSnapshotRatio + '× the saved $' + round(prior.h1.value) + ' observation.')
      } else {
        signals.push({
          type: 'Volume spike', score: 40,
          summary: '$' + round(h1) + ' in the latest hour, ' + round(h1 / priorHourly) +
            '× the preceding five-hour hourly average ($' + round(priorHourly) + '), across ' + trades +
            ' trades. The saved one-hour volume was $' + round(prior.h1.value) + ' ' + round(elapsed) + ' min earlier.',
          evidence: [metrics.h1, prior.h1, metrics.h6, metrics.buys, metrics.sells, metrics.created],
        })
      }
    }
  }

  const onNewFeed = pool.endpoint.startsWith(NEW_POOLS)
  if (onNewFeed && (!Number.isFinite(age) || age < 0)) {
    withhold('New pool', 'the creation timestamp is missing, invalid or in the future.', true)
  } else if (onNewFeed && age <= limits.newAge) {
    const reasons = []
    if (reserve < limits.newReserve) reasons.push('reserve $' + round(reserve) + ' is below $' + round(limits.newReserve))
    if (trades === null || trades < limits.newTrades) {
      reasons.push('latest-hour trade count ' + (trades ?? 'is missing') + ' (minimum ' + limits.newTrades + ')')
    }
    if (chain.status !== 'verified') reasons.push('finalized Solana account ' + chain.status)
    if (reasons.length) {
      withhold('New pool', reasons.join(' · ') + '.', trades === null || chain.status === 'unavailable')
    } else {
      signals.push({
        type: 'New pool', score: 25,
        summary: 'Pool age ' + round(age) + ' min, with $' + round(reserve) + ' in reserves and ' + trades + ' trades in the latest hour.',
        evidence: [metrics.created, metrics.reserve, metrics.buys, metrics.sells],
      })
    }
  } else if (!onNewFeed && !(age > limits.newAge)) uncertain.push('New pool')

  if (!prior) {
    withhold('Liquidity change', 'waiting for a previous reserve observation ' + window + '.', true)
    withhold('Price move', 'waiting for a previous price observation ' + window + '.', true)
  } else {
    const reserveChange = change(reserve, prior.reserve.value)
    const baseMove = basePrice > 0 ? change(basePrice, prior.basePrice.value) : null
    const quoteMove = quotePrice > 0 ? change(quotePrice, prior.quotePrice.value) : null
    if (reserveChange === null) {
      withhold('Liquidity change', 'a positive prior reserve is required.', prior.reserve.value === null)
    } else if (Math.abs(reserveChange) >= limits.reserveChange) {
      if (prior.reserve.value < limits.liquidityReserve) {
        withhold('Liquidity change', 'prior reserve $' + round(prior.reserve.value) + ' is below $' + round(limits.liquidityReserve) + '.')
      } else if (baseMove === null || quoteMove === null) {
        withhold('Liquidity change', 'positive base and quote prices are needed to check for repricing.', true)
      } else if (Math.abs(reserveChange) < Math.max(Math.abs(baseMove), Math.abs(quoteMove)) + limits.priceMargin) {
        withhold('Liquidity change', 'repricing could explain the ' + round(reserveChange) + '% USD reserve move. ' +
          'Base and quote moved ' + round(baseMove) + '% and ' + round(quoteMove) + '%. Required margin: ' +
          limits.priceMargin + ' percentage points.')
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
    if (baseMove === null) {
      withhold('Price move', 'positive current and prior base token USD prices are required.', true)
    } else if (Math.abs(baseMove) >= limits.priceChange) {
      const reasons = []
      if (reserve < limits.priceReserve) reasons.push('reserve $' + round(reserve) + ' is below $' + round(limits.priceReserve))
      if (trades === null || trades < limits.priceTrades) {
        reasons.push('latest-hour trade count ' + (trades ?? 'is missing') + ' (minimum ' + limits.priceTrades + ')')
      }
      if (reasons.length) {
        withhold('Price move', reasons.join(' · ') + '.', trades === null)
      } else {
        signals.push({
          type: 'Price move', score: 25,
          summary: 'Base token USD price moved ' + (baseMove > 0 ? '+' : '') + round(baseMove) + '% over ' +
            round(elapsed) + ' min, with $' + round(reserve) + ' in reserves and ' + trades + ' latest-hour trades.',
          evidence: [prior.basePrice, metrics.basePrice, metrics.reserve, metrics.buys, metrics.sells],
        })
      }
    }
  }
  return { ...pool, chain, signals, checks, uncertain }
}

export async function monitor(source, snapshots, mode, limits = defaults, now = Date.now) {
  const feeds = await source.pools()
  const errors = feeds.flatMap(feed => feed.error ? [feed.error] : [])
  if (errors.length) throw new Error(errors.join(' | '))
  if (!feeds.length || feeds.some(feed => !Array.isArray(feed.data) || !Number.isFinite(Date.parse(feed.observedAt)))) {
    throw new Error('Pool scan returned invalid observations.')
  }

  const candidates = normalize(feeds).filter(({ metrics }) => {
    const reserve = metrics.reserve.value
    const cap = metrics.cap.value || metrics.fdv.value
    return reserve !== null && reserve <= limits.reserveCeiling && (!cap || cap <= limits.capCeiling)
  })
  const confirmation = await source.verify(candidates.map(pool => pool.address))
  if (confirmation.error) throw new Error(confirmation.error)
  if (candidates.length && (confirmation.accounts?.length !== candidates.length || !Number.isSafeInteger(confirmation.slot))) {
    throw new Error('Solana RPC returned incomplete confirmation.')
  }

  const confirmedAt = new Date(now()).toISOString()
  const findings = candidates.map((pool, index) => {
    const account = confirmation.accounts?.[index]
    const chain = {
      status: account ? 'verified' : 'missing',
      slot: confirmation.slot ?? null,
      owner: account?.owner ?? null,
      observedAt: mode === 'mock' ? pool.observedAt : confirmedAt,
    }
    const baseline = (snapshots[pool.address] ?? []).findLast(item => {
      const minutes = (Date.parse(pool.observedAt) - Date.parse(item.observedAt)) / 60000
      return minutes >= limits.baselineMin && minutes <= limits.baselineMax
    })
    return evaluate(pool, baseline, chain, limits)
  })
  const generatedAt = mode === 'mock'
    ? new Date(Math.max(...feeds.map(feed => Date.parse(feed.observedAt)))).toISOString()
    : confirmedAt
  return { candidates, report: { mode, generatedAt, warnings: [], findings, attribution: ATTRIBUTION, limits } }
}
