import { NEW_POOLS, TRENDING_POOLS } from './sources.js'

export const reference = Date.parse('2026-12-11T08:00:00Z')
const owner = '11111111111111111111111111111111'
const scenario = [
  { key: '7', name: 'MOSS / SOL', age: 780, reserve: 84000, previous: 82000, h1: 19800, h6: 34200, priorH1: 4200, buys: 39, sells: 27 },
  { key: '8', name: 'LUMA / SOL', age: 42, reserve: 41000, previous: 39100, h1: 7200, h6: 7200, buys: 14, sells: 8 },
  { key: '9', name: 'REEF / USDC', age: 1600, reserve: 48500, previous: 102000, h1: 3400, h6: 21000, buys: 12, sells: 11 },
  { key: 'A', name: 'GLINT / SOL', age: 810, reserve: 32500, previous: 32000, h1: 12100, h6: 19000, buys: 3, sells: 1 },
  { key: 'B', name: 'FERN / USDC', age: 920, reserve: 40000, previous: 80000, h1: 4050, h6: 24000, buys: 11, sells: 13, price: '0.0054' },
  { key: 'C', name: 'DUNE / SOL', age: 75, reserve: 26000, previous: 24000, h1: 4400, h6: 4700, buys: 9, sells: 3 },
]

export function fixtureFeeds(minutes = 0) {
  const observedAt = new Date(reference + minutes * 60000).toISOString()
  const rows = scenario.map(({ key, name, age, reserve, previous, h1, h6, priorH1, buys, sells, price }) => {
    const address = key.repeat(44)
    return {
      id: 'solana_' + address,
      type: 'pool',
      attributes: {
        address,
        name,
        pool_created_at: new Date(reference - age * 60000).toISOString(),
        reserve_in_usd: String(minutes < 0 ? previous : reserve),
        market_cap_usd: null,
        fdv_usd: '270000',
        base_token_price_usd: minutes < 0 ? '0.01' : price ?? '0.0098',
        quote_token_price_usd: name.endsWith('/ SOL') ? '160' : '1',
        volume_usd: { h1: String(minutes < 0 ? priorH1 ?? h1 : h1), h6: String(h6) },
        transactions: { h1: { buys, sells } },
      },
    }
  })
  return [
    { endpoint: NEW_POOLS + '?page=1', observedAt, data: rows.filter(row => ['8', 'C'].includes(row.attributes.address[0])) },
    { endpoint: TRENDING_POOLS + '?page=1', observedAt, data: rows },
  ]
}

export function mockSource(minutes = 0) {
  return {
    async pools() { return fixtureFeeds(minutes) },
    async verify(addresses) {
      return { slot: 10001 + Math.floor(minutes), accounts: addresses.map(address => address.startsWith('C') ? null : { owner }) }
    },
  }
}
