import { API_LINK } from './monitor.js'

const markdown = value => String(value).replace(/[\r\n]/g, ' ').replace(/[\\`*_{}\[\]<>()#!|]/g, '\\$&')

export function brief(report) {
  const mock = report.mode === 'mock'
  const lines = [
    '# Longtail Monitor · Solana brief',
    '',
    mock ? '**MOCK · Synthetic fixture. All market and RPC values are simulated.**' : '**LIVE · CoinGecko market data and Solana RPC**',
    '',
    'Observation report generated at ' + report.generatedAt + '.',
    '[' + report.attribution + '](' + API_LINK + ')' + (mock ? ' · live-mode source' : ''),
    '',
    '## Alerts',
    '',
  ]
  for (const warning of report.warnings) lines.push('- Data warning · ' + warning)
  if (!report.findings.some(pool => pool.score)) lines.push('No alerts for the pools evaluated in this scan.', '')
  for (const pool of report.findings.filter(item => item.score)) {
    const name = markdown(pool.name)
    lines.push('### ' + name + ' · ' + pool.score + '/100', '', 'Solana pool `' + pool.address + '`.', '')
    if (!mock) lines.push('[GeckoTerminal pool](https://www.geckoterminal.com/solana/pools/' + pool.address + ')', '')
    lines.push((mock ? 'Simulated Solana' : 'Solana') + ' `getMultipleAccounts` · ' + pool.chain.status +
      ' · finalized slot ' + pool.chain.slot + ' · ' + pool.chain.observedAt +
      (pool.chain.owner ? ' · owner `' + pool.chain.owner + '`' : ''), '')
    for (const signal of pool.signals) {
      lines.push('- **' + signal.type + ' (+' + signal.score + ')** · ' + signal.summary)
      for (const item of signal.evidence) {
        lines.push('  - ' + item.label + ' = ' + markdown(item.value) + ' · ' + item.observedAt +
          ' · `' + item.endpoint + '` · `' + item.pointer + '`')
      }
    }
    lines.push('')
  }
  const withheld = report.findings.filter(pool => pool.checks.length)
  if (withheld.length) {
    lines.push('## Self-checks', '')
    for (const pool of withheld) {
      for (const reason of pool.checks) lines.push('- ' + markdown(pool.name) + ' · `' + pool.address + '` · ' + reason)
    }
    lines.push('')
  }
  return lines.join('\n')
}
