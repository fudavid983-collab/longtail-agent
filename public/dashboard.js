const displayTime = iso => new Date(iso).toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
const format = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 12 })
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const byId = id => document.getElementById(id)
let rendered = ''

function node(tag, className, text) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

function link(text, url) {
  const anchor = node('a', '', text)
  anchor.href = url
  return anchor
}

function timestamp(iso) {
  const time = node('time', '', new Date(iso).toISOString().replace('T', ' ').replace('Z', ' UTC'))
  time.dateTime = iso
  return time
}

function total(label, value) {
  const block = node('div', 'total')
  block.append(node('span', '', label), node('strong', '', value))
  return block
}

function evidence(signal) {
  const block = node('section', 'signal')
  block.append(node('h4', '', signal.type + ' · +' + signal.score), node('p', '', signal.summary))
  const list = node('dl', 'evidence')
  for (const item of signal.evidence) {
    const row = node('div', 'evidence-row')
    const value = typeof item.value === 'number' ? format.format(item.value) : item.value
    const details = node('dd', '')
    details.append(node('strong', '', value), timestamp(item.observedAt),
      node('code', '', item.endpoint + ' · ' + item.pointer))
    row.append(node('dt', '', item.label), details)
    list.append(row)
  }
  block.append(list)
  return block
}

function finding(pool, mock, open) {
  const group = node('details', 'finding')
  group.dataset.address = pool.address
  group.open = open.has(pool.address)
  const head = node('summary', 'pool-header')
  const title = node('span', 'pool-title')
  title.append(node('strong', '', pool.name), node('small', '', pool.address))
  const flags = node('span', 'flags')
  for (const signal of pool.signals) flags.append(node('span', 'flag', signal.type))
  if (!pool.signals.length) flags.append(node('span', 'flag muted', pool.checks.length ? 'Withheld' : 'No alert'))
  const score = node('span', 'score', pool.score + ' / 100')
  head.append(title, flags, score, node('span', 'chevron', '⌄'))
  group.append(head)

  const body = node('div', 'finding-body')
  const slot = pool.chain.slot === null ? '' : ' · finalized slot ' + format.format(pool.chain.slot)
  const chain = node('p', 'chain', (mock ? 'Simulated Solana' : 'Solana') +
    ' getMultipleAccounts · ' + pool.chain.status + slot)
  chain.append(document.createTextNode(' · '), timestamp(pool.chain.observedAt))
  if (!mock) {
    chain.append(document.createTextNode(' · '),
      link('Pool explorer', 'https://www.geckoterminal.com/solana/pools/' + pool.address))
  }
  body.append(chain)
  if (pool.chain.owner) body.append(node('p', 'chain-owner', 'Account owner ' + pool.chain.owner))
  for (const signal of pool.signals) body.append(evidence(signal))
  if (pool.checks.length) {
    const checks = node('section', 'checks')
    checks.append(node('h4', '', 'Self-checks and alert history'))
    const list = node('ul', '')
    for (const check of pool.checks) list.append(node('li', '', check))
    checks.append(list)
    body.append(checks)
  }
  group.append(body)
  return group
}

function showMode(mode) {
  const badge = byId('mode')
  badge.dataset.mode = mode
  badge.textContent = mode === 'mock' ? 'MOCK · simulated market and RPC' : 'LIVE · CoinGecko and Solana RPC'
}

function render(report) {
  const mock = report.mode === 'mock'
  showMode(report.mode)
  byId('attribution').textContent = report.attribution
  byId('download').hidden = false
  const scans = report.findings
  const warnings = byId('warnings')
  warnings.replaceChildren(...report.warnings.map(warning => node('p', '', warning)))
  warnings.hidden = !report.warnings.length
  const summary = byId('summary')
  summary.replaceChildren(
    total('Pools evaluated', scans.length),
    total('Pools with alerts', scans.filter(pool => pool.score > 0).length),
    total('New alerts', scans.flatMap(pool => pool.signals).length),
    total('Scan timestamp', displayTime(report.generatedAt)),
  )
  summary.hidden = false
  byId('status').textContent = scans.length ? '' : 'No pools met the watch criteria in this scan.'
  const findings = byId('findings')
  const open = new Set([...findings.querySelectorAll('details[open]')].map(group => group.dataset.address))
  findings.replaceChildren(...scans.map(pool => finding(pool, mock, open)))
  const rules = byId('rules-list')
  const l = report.limits
  const descriptions = [
    'Watch scope · first page of Solana new and trending pools. Pool reserve up to ' +
      currency.format(l.reserveCeiling) + '. Reported market cap or FDV up to ' + currency.format(l.capCeiling) +
      ' when available.',
    'Volume spike (+40) · pool at least 6 hours old, latest hour ≥ ' + currency.format(l.volumeFloor) + ' and ≥ ' +
      l.volumeRatio + '× the preceding five-hour hourly average. Prior average ≥ ' + currency.format(l.priorHourFloor) +
      ', latest hour has ≥ ' + l.volumeTrades + ' trades, and volume is ≥ ' + l.volumeSnapshotRatio + '× the saved hour.',
    'New pool (+25) · new-pools feed, age ≤ ' + l.newAge + ' minutes, reserve ≥ ' + currency.format(l.newReserve) +
      ', ≥ ' + l.newTrades + ' trades and a finalized pool account.',
    'Liquidity change (+35) · USD reserve moves ≥ ' + l.reserveChange + '% from a ' + l.baselineMin + '–' + l.baselineMax +
      ' minute baseline with ≥ ' + currency.format(l.liquidityReserve) + ' of prior reserve. The move must exceed the larger ' +
      'absolute token price move by ≥ ' + l.priceMargin + ' percentage points.',
    'Price move (+25) · base token USD price moves ≥ ' + l.priceChange + '% from a ' + l.baselineMin + '–' +
      l.baselineMax + ' minute baseline, with ≥ ' + currency.format(l.priceReserve) + ' in reserve and ≥ ' +
      l.priceTrades + ' latest-hour trades.',
    'Alert delivery · one alert per pool and rule while the signal persists. Cooldown is ' +
      report.cooldownMinutes + ' minutes from the last alert.',
  ]
  rules.replaceChildren(...descriptions.map(description => node('li', '', description)))
  byId('rules').hidden = false
}

async function refresh() {
  try {
    const response = await fetch('/api/report')
    const body = await response.text()
    if (body === rendered) return
    const report = JSON.parse(body)
    if (response.ok) render(report)
    else {
      showMode(report.mode)
      byId('status').textContent = report.error + (report.retryAt ? ' · retry at ' + displayTime(report.retryAt) : '')
    }
    rendered = body
  } catch {
    byId('status').textContent = 'Dashboard could not fetch the scan. Retrying shortly.'
    rendered = ''
  } finally {
    setTimeout(refresh, 10000)
  }
}

void refresh()
