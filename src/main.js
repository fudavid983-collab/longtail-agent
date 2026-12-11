import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fixtureFeeds, mockSource, reference } from './fixture.js'
import { monitor, normalize } from './monitor.js'
import { brief } from './brief.js'
import { loadSettings } from './config.js'
import { createPoller } from './poller.js'
import { liveSource } from './sources.js'
import { emptyState, stateStore } from './state.js'

const config = await loadSettings(new URL('../.env', import.meta.url))
const { mode, host, port, limits } = config
const once = process.argv.includes('--once')
const live = mode === 'live' ? liveSource(config) : null
const store = stateStore(new URL('../.state/', import.meta.url), mode)
const seed = emptyState()
if (mode === 'mock') {
  const age = Math.max(limits.baselineMin, Math.min(30, limits.baselineMax))
  seed.snapshots = Object.fromEntries(normalize(fixtureFeeds(-age)).map(pool => [pool.address, [pool]]))
}
const poller = createPoller({
  ...config,
  store,
  initialState: await store.load(seed),
  scan(state) {
    const minutes = state.lastScanAt === null ? 0 : (Date.parse(state.lastScanAt) - reference) / 60000 + limits.baselineMin
    return monitor(live ?? mockSource(minutes), state.snapshots, mode, limits)
  },
  onSuccess(report) {
    if (!once) console.log('Scan ' + report.generatedAt + ' · ' + report.findings.length + ' pools · ' +
      report.findings.flatMap(pool => pool.signals).length + ' alerts')
  },
  onFailure({ error, retryAt }) {
    console.error('Scan failed · ' + error + (retryAt ? ' · retry at ' + retryAt : ''))
  }
})

if (once) {
  const { report } = await poller.once()
  if (report) console.log(brief(report))
  else process.exitCode = 1
} else {
  const assets = new Map([
    ['/', ['index.html', 'text/html']],
    ['/styles.css', ['styles.css', 'text/css']],
    ['/dashboard.js', ['dashboard.js', 'text/javascript']],
  ])
  const server = createServer(async (request, response) => {
    function send(status, type, body) {
      response.writeHead(status, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      })
      response.end(body)
    }

    if (request.method !== 'GET') return send(405, 'text/plain', 'Method not allowed')
    const path = request.url.split('?')[0]
    if (path === '/api/report' || path === '/brief.md') {
      const { report, error, retryAt } = poller.status()
      if (!report) return send(503, 'application/json', JSON.stringify({ mode, error: error || 'Initial scan in progress.', retryAt }))
      const latest = error ? {
        ...report,
        warnings: [...report.warnings, 'Showing the last successful scan. Latest scan failed · ' + error + ' · retry at ' + retryAt],
      } : report
      if (path === '/brief.md') {
        response.setHeader('Content-Disposition', 'attachment; filename="longtail-brief.md"')
        return send(200, 'text/markdown', brief(latest))
      }
      return send(200, 'application/json', JSON.stringify(latest))
    }

    const asset = assets.get(path)
    if (!asset) return send(404, 'text/plain', 'Not found')
    try {
      const body = await readFile(new URL('../public/' + asset[0], import.meta.url))
      return send(200, asset[1], body)
    } catch {
      return send(500, 'text/plain', 'Dashboard asset unavailable')
    }
  })
  server.listen(port, host, () => {
    console.log('Longtail Monitor · ' + mode + ' · http://' + host + ':' + port)
    void poller.start()
  })
  server.on('close', () => poller.stop())
}
