import { createServer } from 'node:http'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fixtureFeeds, fixtureSource } from './fixture.js'
import { monitor, normalize } from './monitor.js'
import { brief } from './brief.js'
import { liveSource } from './sources.js'

const key = process.env.COINGECKO_API_KEY?.trim()
const mode = key ? 'live' : 'mock'
const plan = (process.env.COINGECKO_API_PLAN || 'pro').trim()
if (key && !['pro', 'demo'].includes(plan)) throw new Error('COINGECKO_API_PLAN must be pro or demo.')
const port = Number(process.env.PORT || 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1–65535.')
const source = key ? liveSource({
  key, plan, rpcUrl: process.env.SOLANA_RPC_URL?.trim() || 'https://api.mainnet-beta.solana.com',
}) : fixtureSource
const stateDirectory = new URL('../.state/', import.meta.url)
const stateFile = new URL('live-observations.json', stateDirectory)
const stateTemp = new URL('live-observations.' + process.pid + '.tmp', stateDirectory)
const interval = 5 * 60 * 1000

let previous = mode === 'mock'
  ? Object.fromEntries(normalize(fixtureFeeds(-30)).map(pool => [pool.address, pool]))
  : {}
if (mode === 'live') {
  try {
    previous = JSON.parse(await readFile(stateFile, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Could not load .state/live-observations.json.')
  }
}

let report
let scanError
async function scan() {
  try {
    const result = await monitor(source, previous, mode)
    if (mode === 'live') {
      await mkdir(stateDirectory, { recursive: true })
      await writeFile(stateTemp, JSON.stringify(result.observations))
      await rename(stateTemp, stateFile)
    }
    previous = result.observations
    report = result.report
    scanError = null
  } catch (error) {
    scanError = error.message
    console.error('Scan failed:', scanError)
  }
}

if (process.argv.includes('--once')) {
  await scan()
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
      const message = scanError || 'Initial scan in progress.'
      if (!report) return send(503, 'application/json', JSON.stringify({ mode, error: message }))
      const latest = scanError ? { ...report, warnings: [...report.warnings, 'Latest scan failed · ' + scanError] } : report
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
  const host = process.env.HOST?.trim() || '127.0.0.1'
  server.listen(port, host, () => console.log('Longtail Monitor · ' + mode + ' · http://' + host + ':' + port))
  async function poll() {
    await scan()
    if (mode === 'live') setTimeout(poll, interval)
  }
  void poll()
}
