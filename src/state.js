import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { ADDRESS } from './sources.js'

export const emptyState = () => ({ version: 1, lastScanAt: null, snapshots: {}, alerts: {} })

const validTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
const record = value => value && typeof value === 'object' && !Array.isArray(value)
const snapshot = (address, pool) => pool?.address === address && validTime(pool.observedAt) &&
  ['reserve', 'h1', 'basePrice', 'quotePrice'].every(key =>
    Object.hasOwn(pool.metrics?.[key] ?? {}, 'value'))

function parseState(raw) {
  if (!record(raw)) throw new Error('Invalid state.')
  const state = raw.version === undefined
    ? { ...emptyState(), snapshots: Object.fromEntries(Object.entries(raw).map(([address, pool]) => [address, [pool]])) }
    : raw
  if (state.version !== 1 || !(state.lastScanAt === null || validTime(state.lastScanAt)) ||
      !record(state.snapshots) || !record(state.alerts)) throw new Error('Invalid state.')
  for (const [address, history] of Object.entries(state.snapshots)) {
    if (!ADDRESS.test(address) || !Array.isArray(history) || !history.every((pool, index) =>
      snapshot(address, pool) && (!index || Date.parse(pool.observedAt) > Date.parse(history[index - 1].observedAt)))) {
      throw new Error('Invalid pool snapshot history.')
    }
  }
  for (const [address, rules] of Object.entries(state.alerts)) {
    if (!ADDRESS.test(address) || !record(rules) || !Object.values(rules).every(alert =>
      validTime(alert?.lastSentAt) && typeof alert.active === 'boolean')) throw new Error('Invalid alert history.')
  }
  return state
}

export function stateStore(directory, mode) {
  const filename = mode + '-observations.json'
  const file = new URL(filename, directory)
  return {
    async load(seed = emptyState()) {
      try {
        return parseState(JSON.parse(await readFile(file, 'utf8')))
      } catch (error) {
        if (error.code === 'ENOENT') return seed
        throw new Error('Could not load .state/' + filename + '.', { cause: error })
      }
    },
    async save(state) {
      await mkdir(directory, { recursive: true })
      const temp = new URL(filename + '.' + randomUUID() + '.tmp', directory)
      try {
        await writeFile(temp, JSON.stringify(state), { flag: 'wx' })
        await rename(temp, file)
      } catch (error) {
        await unlink(temp).catch(() => {})
        throw error
      }
    },
  }
}

export function advance(state, { candidates, report }, cooldownMs) {
  const { generatedAt, limits } = report
  const time = Date.parse(generatedAt)
  const snapshots = {}
  const cutoff = time - limits.baselineMax * 60000
  for (const [address, history] of Object.entries(state.snapshots)) {
    const recent = history.filter(pool => Date.parse(pool.observedAt) >= cutoff)
    if (recent.length) snapshots[address] = recent
  }
  for (const pool of candidates) {
    const history = snapshots[pool.address] ??= []
    const latest = history.at(-1)
    // Sample at the baseline cadence so rapid polls leave a bounded history.
    if (!latest || Date.parse(pool.observedAt) - Date.parse(latest.observedAt) >= limits.baselineMin * 60000) {
      history.push(pool)
    }
  }

  const alerts = { ...state.alerts }
  const findings = report.findings.map(({ uncertain, ...pool }) => {
    const rules = { ...alerts[pool.address] }
    const checks = [...pool.checks]
    for (const [type, alert] of Object.entries(rules)) {
      if (uncertain.includes(type) || pool.signals.some(signal => signal.type === type)) continue
      if (time - Date.parse(alert.lastSentAt) >= cooldownMs) delete rules[type]
      else rules[type] = { ...alert, active: false }
    }
    const signals = pool.signals.filter(({ type }) => {
      const alert = rules[type]
      if (alert?.active) {
        checks.push(type + ' suppressed · this episode already alerted at ' + alert.lastSentAt + '.')
        return false
      }
      if (alert && time - Date.parse(alert.lastSentAt) < cooldownMs) {
        checks.push(type + ' suppressed · cooldown from the alert at ' + alert.lastSentAt + ' is still active.')
        return false
      }
      rules[type] = { lastSentAt: generatedAt, active: true }
      return true
    })
    if (Object.keys(rules).length) alerts[pool.address] = rules
    else delete alerts[pool.address]
    return { ...pool, signals, checks, score: Math.min(100, signals.reduce((sum, signal) => sum + signal.score, 0)) }
  }).sort((a, b) => b.score - a.score || a.address.localeCompare(b.address))
  return {
    state: { ...state, lastScanAt: generatedAt, snapshots, alerts },
    report: { ...report, cooldownMinutes: cooldownMs / 60000, findings },
  }
}
