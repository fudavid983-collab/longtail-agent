import assert from 'node:assert/strict'
import test from 'node:test'
import { brief } from './brief.js'
import { fixtureFeeds, mockSource } from './fixture.js'
import { monitor, normalize } from './monitor.js'
import { liveSource } from './sources.js'
import { settings } from './config.js'
import { advance, emptyState } from './state.js'

const snapshots = Object.fromEntries(normalize(fixtureFeeds(-30)).map(pool => [pool.address, [pool]]))
const seed = { ...emptyState(), snapshots }
const fixtureSource = mockSource()

test('mock scan scores all four signals and cites each source observation', async () => {
  const { report } = advance(seed, await monitor(fixtureSource, snapshots, 'mock'), 0)
  assert.deepEqual(report.findings.filter(pool => pool.score).map(pool => [pool.signals[0].type, pool.score]), [
    ['Volume spike', 40], ['Liquidity change', 35], ['New pool', 25], ['Price move', 25],
  ])
  assert.equal(report.findings.length, 6)
  for (const pool of report.findings) {
    for (const item of pool.signals.flatMap(signal => signal.evidence)) {
      const feed = fixtureFeeds(item.observedAt === report.generatedAt ? 0 : -30)
        .find(candidate => candidate.endpoint === item.endpoint)
      const value = item.pointer.split('/').slice(1).reduce((object, segment) => object[segment], feed)
      assert.equal(String(item.value), String(value))
    }
  }
  const output = brief(report)
  assert.match(output, /MOCK · Synthetic/)
  assert.match(output, /Data by CoinGecko API/)
  assert.match(output, /getMultipleAccounts` · verified · finalized slot 10001 · 2026-12-11T08:00:00.000Z/)
  assert.match(output, /Self-checks/)
  for (const reason of [/too few reported trades/, /repricing could explain/, /finalized Solana account missing/]) {
    assert.match(output, reason)
  }
})

test('self-checks withhold thin trade activity, repricing and missing pool accounts', async () => {
  const { report } = await monitor(fixtureSource, snapshots, 'mock')
  const find = name => report.findings.find(pool => pool.name.startsWith(name))
  for (const [name, reason] of [['GLINT', /too few/], ['FERN', /repricing/], ['DUNE', /finalized/]]) {
    assert.ok(find(name).signals.every(signal => signal.type === 'Price move'))
    assert.match(find(name).checks.join(' '), reason)
  }
  const cold = await monitor(fixtureSource, {}, 'mock')
  assert.ok(cold.report.findings.every(pool => pool.checks.some(check => check.includes('waiting'))))
  assert.ok(cold.report.findings.every(pool => pool.signals.every(signal => signal.type !== 'Liquidity change')))
})

test('RPC errors and partial REST failures abort the scan', async () => {
  const partial = { ...fixtureSource, verify: async () => ({ error: 'Solana RPC unavailable' }) }
  await assert.rejects(monitor(partial, snapshots, 'live'), /Solana RPC unavailable/)
  const down = { ...fixtureSource, pools: async () => [fixtureFeeds()[0], { error: 'Upstream HTTP 429' }] }
  await assert.rejects(monitor(down, {}, 'live'), /Upstream HTTP 429/)
  const empty = { ...fixtureSource, pools: async () => [] }
  await assert.rejects(monitor(empty, {}, 'live'), /invalid observations/)
})

test('rule thresholds affect all four signals and a saved volume baseline is required', async () => {
  const { limits } = settings({
    VOLUME_RATIO: '8', NEW_POOL_MAX_AGE_MINUTES: '20',
    LIQUIDITY_CHANGE_PERCENT: '80', PRICE_CHANGE_PERCENT: '90',
  })
  const { report } = await monitor(fixtureSource, snapshots, 'mock', limits)
  assert.ok(report.findings.every(pool => pool.signals.length === 0))
  const cold = await monitor(fixtureSource, {}, 'mock')
  const moss = cold.report.findings.find(pool => pool.name.startsWith('MOSS'))
  assert.ok(moss.checks.some(check => /waiting for a one-hour volume observation/.test(check)))
  const noFreshGrowth = await monitor(mockSource(5), seedAfterZero(), 'mock')
  assert.ok(noFreshGrowth.report.findings.find(pool => pool.address === moss.address)
    .checks.some(check => /below 1.5× the saved/.test(check)))

  function seedAfterZero() {
    return Object.fromEntries(normalize(fixtureFeeds()).map(pool => [pool.address, [pool]]))
  }
})

test('key is accepted from local settings only and invalid timing values fail at startup', () => {
  assert.equal(settings({}, { COINGECKO_API_KEY: 'process-only' }).mode, 'mock')
  assert.equal(settings({ COINGECKO_API_KEY: 'local' }, { COINGECKO_API_KEY: 'process-only' }).key, 'local')
  assert.throws(() => settings({ POLL_INTERVAL_SECONDS: 'NaN' }), /POLL_INTERVAL_SECONDS/)
  assert.throws(() => settings({ BASELINE_MAX_MINUTES: '3' }), /Baseline windows/)
  assert.throws(() => settings({ RETRY_MAX_SECONDS: '10' }), /at least POLL_INTERVAL_SECONDS/)
})

test('live REST routes credentials only to CoinGecko and checks finalized accounts in one batch', async () => {
  for (const [plan, host, header] of [
    ['pro', 'pro-api.coingecko.com', 'x-cg-pro-api-key'],
    ['demo', 'api.coingecko.com', 'x-cg-demo-api-key'],
  ]) {
    const rpcUrl = 'https://rpc.example.invalid/'
    const calls = []
    const feeds = fixtureFeeds()
    const source = liveSource({ plan, key: 'test-fixture', rpcUrl, fetcher: async (url, options) => {
      calls.push({ url, options })
      if (url === rpcUrl) {
        return Response.json({ result: { context: { slot: 42 }, value: [null] } })
      }
      const feed = feeds.find(feed => url.endsWith(feed.endpoint))
      return Response.json({ data: feed.data })
    } })
    const result = await source.pools()
    const address = result[0].data[0].attributes.address
    assert.deepEqual(await source.verify([address]), { slot: 42, accounts: [null] })
    for (const { url, options } of calls.slice(0, 2)) {
      assert.equal(new URL(url).hostname, host)
      assert.deepEqual(options.headers, { [header]: 'test-fixture' })
      assert.equal(options.redirect, 'error')
    }
    assert.deepEqual(calls[2].options.headers, { 'Content-Type': 'application/json' })
    const rpc = JSON.parse(calls[2].options.body)
    assert.equal(rpc.method, 'getMultipleAccounts')
    assert.deepEqual(rpc.params[0], [address])
    assert.equal(rpc.params[1].commitment, 'finalized')
  }
})
