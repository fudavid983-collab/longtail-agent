import { advance } from './state.js'

export function createPoller({
  scan, store, initialState, intervalMs, retryMaxMs, cooldownMs,
  now = Date.now, schedule = setTimeout, cancel = clearTimeout, onSuccess = () => {}, onFailure = () => {},
}) {
  let state = initialState
  let failures = 0
  let timer
  let stopped = false
  let status = { report: null, error: null, retryAt: null }

  async function run(continuous = false) {
    let delay = intervalMs
    try {
      const next = advance(state, await scan(state), cooldownMs)
      await store.save(next.state)
      state = next.state
      status = { report: next.report, error: null, retryAt: null }
      failures = 0
    } catch (error) {
      failures++
      delay = Math.min(retryMaxMs, intervalMs * 2 ** failures)
      status = {
        ...status,
        error: error instanceof Error ? error.message : String(error),
        retryAt: continuous ? new Date(now() + delay).toISOString() : null,
      }
    }
    if (status.error) onFailure(status)
    else onSuccess(status.report)
    if (continuous && !stopped) timer = schedule(() => run(true), delay)
    return status
  }
  return {
    start: () => run(true),
    once: () => run(),
    status: () => status,
    stop() {
      stopped = true
      cancel(timer)
    },
  }
}
