import assert from 'node:assert/strict'
import test from 'node:test'
import { brief } from './brief.js'
import { fixtureFeeds, fixtureSource } from './fixture.js'
import { monitor, normalize } from './monitor.js'
import { liveSource } from './sources.js'

const previous = Object.fromEntries(normalize(fixtureFeeds(-30)).map(pool => [pool.address, pool]))

test('mock scan scores all three signals once and cites each source observation', async () => {
  const { report } = await monitor(fixtureSource, previous, 'mock')
  assert.deepEqual(report.findings.filter(pool => pool.score).map(pool => [pool.signals[0].type, pool.score]), [
    ['Volume spike', 40], ['Liquidity change', 35], ['New pool', 25],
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
  assert.match(output, /Data by Coingecko API/)
  assert.match(output, /Self-checks/)
})

test('self-checks withhold thin trade activity, repricing and missing pool accounts', async () => {
  const { report } = await monitor(fixtureSource, previous, 'mock')
  const find = name => report.findings.find(pool => pool.name.startsWith(name))
  for (const [name, reason] of [['GLINT', /too few/], ['FERN', /repricing/], ['DUNE', /finalized/]]) {
    assert.equal(find(name).score, 0)
    assert.match(find(name).checks.join(' '), reason)
  }
  const cold = await monitor(fixtureSource, {}, 'mock')
  assert.ok(cold.report.findings.every(pool => pool.checks.some(check => check.includes('waiting'))))
  assert.ok(cold.report.findings.every(pool => pool.signals.every(signal => signal.type !== 'Liquidity change')))
})

test('RPC failure suppresses new-pool alerts and total REST failure does not return a mock report', async () => {
  const partial = { ...fixtureSource, verify: async () => ({ error: 'Solana RPC unavailable' }) }
  const { report } = await monitor(partial, previous, 'mock')
  assert.deepEqual(report.warnings, ['Solana RPC unavailable'])
  assert.ok(report.findings.every(pool => pool.signals.every(signal => signal.type !== 'New pool')))
  const down = { ...fixtureSource, pools: async () => [{ error: 'Upstream HTTP 429' }] }
  await assert.rejects(monitor(down, {}, 'live'), /Upstream HTTP 429/)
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
