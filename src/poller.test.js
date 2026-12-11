import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises'
import { pathToFileURL, fileURLToPath } from 'node:url'
import test from 'node:test'
import { settings } from './config.js'
import { fixtureFeeds, mockSource, reference } from './fixture.js'
import { monitor, normalize } from './monitor.js'
import { createPoller } from './poller.js'
import { advance, emptyState, stateStore } from './state.js'

const minute = 60000
const seed = () => ({
  ...emptyState(),
  snapshots: Object.fromEntries(normalize(fixtureFeeds(-30)).map(pool => [pool.address, [pool]])),
})
const scan = (minutes, state) => monitor(mockSource(minutes), state.snapshots, 'mock')
const at = minutes => new Date(reference + minutes * minute).toISOString()

test('polling waits for scan and snapshot commit, then runs again at the configured cadence', async () => {
  const firstSave = Promise.withResolvers()
  const saveStarted = Promise.withResolvers()
  const queue = []
  let attempts = 0
  const poller = createPoller({
    scan: state => scan(attempts++ * 5, state),
    initialState: seed(),
    store: { save() { saveStarted.resolve(); return firstSave.promise } },
    intervalMs: 1234, retryMaxMs: 10000, cooldownMs: 30 * minute,
    schedule(run, delay) { queue.push({ run, delay }); return run },
    cancel(run) { assert.equal(run, queue.at(-1).run) },
  })
  const started = poller.start()
  await saveStarted.promise
  assert.equal(queue.length, 0)
  assert.equal(poller.status().report, null)
  firstSave.resolve()
  assert.equal((await started).report.generatedAt, at(0))
  assert.equal(queue[0].delay, 1234)
  await queue[0].run()
  assert.equal(attempts, 2)
  assert.equal(poller.status().report.generatedAt, at(5))
  assert.ok(poller.status().report.findings.every(pool => !pool.signals.length))
  assert.equal(queue[1].delay, 1234)
  poller.stop()
})

test('same pool and rule dedupe across restarts and re-arm after clear plus cooldown', async () => {
  const cooldown = 30 * minute
  const first = advance(seed(), await scan(0, seed()), cooldown)
  // Feed a sustained new-pool condition, an incomplete observation, then a clean reactivation.
  let state = JSON.parse(JSON.stringify(first.state))
  const address = '8'.repeat(44)
  const newPool = next => next.report.findings.find(pool => pool.address === address)
  for (const [minutes, condition, reason] of [
    [5, 'active', /already alerted/], [10, 'unknown', /waiting/], [15, 'active', /already alerted/],
    [20, 'clear', null], [25, 'active', /cooldown/], [30, 'active', null], [65, 'active', /already alerted/],
  ]) {
    const raw = await scan(minutes, state)
    const pool = newPool(raw)
    if (condition !== 'active') pool.signals = []
    if (condition === 'unknown') {
      pool.uncertain.push('New pool')
      pool.checks.push('New pool withheld · waiting for inputs.')
    }
    const next = advance(state, raw, cooldown)
    const result = newPool(next)
    assert.equal(result.signals.some(signal => signal.type === 'New pool'), minutes === 30)
    if (reason) assert.match(result.checks.join(' '), reason)
    state = next.state
  }
})

test('backoff grows and caps, retains an old report, and resets after a committed success', async () => {
  let attempt = 0
  let saved = 0
  const queue = []
  const poller = createPoller({
    async scan(state) {
      const current = attempt++
      if ([0, 1, 2, 5].includes(current)) throw new Error('Upstream HTTP 429')
      return scan(state.lastScanAt ? 5 : 0, state)
    },
    initialState: seed(),
    store: { async save() {
      if (attempt === 5) throw new Error('Write failed')
      saved++
    } },
    intervalMs: 1000, retryMaxMs: 5000, cooldownMs: 30 * minute,
    now: () => reference,
    schedule(run, delay) { queue.push({ run, delay }) },
  })
  const first = await poller.start()
  assert.equal(first.report, null)
  assert.equal(first.retryAt, new Date(reference + 2000).toISOString())
  await queue[0].run()
  await queue[1].run()
  assert.deepEqual(queue.map(item => item.delay), [2000, 4000, 5000])
  assert.equal(saved, 0)
  await queue[2].run()
  const oldReport = poller.status().report
  assert.equal(oldReport.generatedAt, at(0))
  assert.equal(queue[3].delay, 1000)
  await queue[3].run()
  assert.equal(poller.status().error, 'Write failed')
  assert.equal(poller.status().report, oldReport)
  assert.equal(queue[4].delay, 2000)
  await queue[4].run()
  assert.equal(poller.status().report, oldReport)
  assert.equal(queue[5].delay, 4000)
  await queue[5].run()
  assert.equal(poller.status().report.generatedAt, at(5))
  assert.equal(poller.status().retryAt, null)
  assert.equal(queue[6].delay, 1000)
  assert.equal(saved, 2)
})

test('one-shot failure returns no report and schedules no retry', async () => {
  const poller = createPoller({
    scan: async () => { throw new Error('RPC unavailable') },
    initialState: seed(),
    store: { save() { assert.fail('a failed scan must not save state') } },
    intervalMs: 1000, retryMaxMs: 5000, cooldownMs: 30 * minute,
    schedule() { assert.fail('one-shot must not schedule') },
  })
  assert.deepEqual(await poller.once(), { report: null, error: 'RPC unavailable', retryAt: null })
})

test('snapshot store restores Q11 data, preserves eligible reserve and volume history, and separates modes', async () => {
  const root = new URL('../.state/', import.meta.url)
  await mkdir(root, { recursive: true })
  const work = await mkdtemp(fileURLToPath(new URL('q12-test-', root)))
  const directory = pathToFileURL(work + '/')
  const liveFile = new URL('live-observations.json', directory)
  const mockFile = new URL('mock-observations.json', directory)
  try {
    const original = seed()
    await writeFile(liveFile, JSON.stringify(Object.fromEntries(
      Object.entries(original.snapshots).map(([address, history]) => [address, history[0]]))))
    assert.deepEqual(await stateStore(directory, 'mock').load(), emptyState())
    const migrated = await stateStore(directory, 'live').load()
    assert.deepEqual(migrated, original)
    const first = advance(migrated, await scan(0, migrated), 30 * minute)
    await stateStore(directory, 'mock').save(first.state)
    const restored = await stateStore(directory, 'mock').load()
    assert.deepEqual(restored, first.state)
    const early = advance(restored, await scan(1, restored), 30 * minute)
    assert.deepEqual(early.state.snapshots, restored.snapshots)
    const checks = early.report.findings.flatMap(pool => pool.checks)
    for (const type of ['Volume spike', 'Liquidity change', 'New pool', 'Price move']) {
      assert.ok(checks.some(check => check.startsWith(type + ' suppressed')))
    }
    const aged = advance(early.state, await scan(100, early.state), 30 * minute)
    assert.ok(Object.values(aged.state.snapshots).every(history => history.length === 1 && history[0].observedAt === at(100)))
    assert.deepEqual(await stateStore(directory, 'live').load(), migrated)
    await writeFile(mockFile, '{"version":1,"snapshots":[]}')
    await assert.rejects(stateStore(directory, 'mock').load(), /Could not load/)
    assert.ok((await readFile(liveFile, 'utf8')).includes('observedAt'))
  } finally {
    for (const file of [liveFile, mockFile]) {
      await unlink(file).catch(error => { if (error.code !== 'ENOENT') throw error })
    }
    await rmdir(directory)
  }
})

test('the live scheduler commits and uses market snapshots with a mocked clock and transport', async () => {
  let minutes = 0
  let saved
  const queue = []
  const { limits } = settings()
  const poller = createPoller({
    scan: state => monitor(mockSource(minutes), state.snapshots, 'live', limits, () => reference + minutes * minute),
    store: { async save(state) { saved = JSON.parse(JSON.stringify(state)) } },
    initialState: emptyState(),
    intervalMs: 5 * minute, retryMaxMs: 60 * minute, cooldownMs: 30 * minute,
    schedule(run, delay) { queue.push({ run, delay }) },
  })
  const first = await poller.start()
  assert.equal(first.report.mode, 'live')
  assert.deepEqual(first.report.findings.flatMap(pool => pool.signals.map(signal => signal.type)), ['New pool'])
  assert.equal(saved.lastScanAt, at(0))
  minutes = 5
  await queue[0].run()
  assert.equal(poller.status().report.generatedAt, at(5))
  assert.equal(poller.status().report.findings.flatMap(pool => pool.signals).length, 0)
  assert.equal(saved.snapshots['7'.repeat(44)].length, 2)
})
