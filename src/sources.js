export const NEW_POOLS = '/onchain/networks/solana/new_pools'
export const TRENDING_POOLS = '/onchain/networks/solana/trending_pools'
export const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

async function request(url, options, label, fetcher) {
  try {
    const response = await fetcher(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) return { error: label + ' HTTP ' + response.status }
    return { data: await response.json() }
  } catch {
    return { error: label + ' unavailable or invalid JSON' }
  }
}

export function liveSource({ key, plan, rpcUrl, fetcher = fetch }) {
  const pro = plan === 'pro'
  const base = pro ? 'https://pro-api.coingecko.com' : 'https://api.coingecko.com'
  const headers = { [pro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: key }

  return {
    async pools() {
      const feeds = await Promise.all([NEW_POOLS, TRENDING_POOLS].map(async path => {
        const endpoint = path + '?page=1'
        const result = await request(base + '/api/v3' + endpoint, { headers }, 'CoinGecko ' + path, fetcher)
        const observedAt = new Date().toISOString()
        if (result.error) return { endpoint, error: result.error }
        if (!Array.isArray(result.data?.data)) return { endpoint, error: 'Invalid pool list: ' + endpoint }
        return { endpoint, observedAt, data: result.data.data }
      }))
      return feeds
    },
    async verify(addresses) {
      if (!addresses.length) return { accounts: [] }

      const result = await request(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getMultipleAccounts',
          params: [addresses, { encoding: 'base64', dataSlice: { offset: 0, length: 0 }, commitment: 'finalized' }],
        }),
      }, 'Solana RPC', fetcher)
      if (result.error) return result
      const { context, value } = result.data?.result ?? {}
      if (!Number.isSafeInteger(context?.slot) || !Array.isArray(value) ||
          value.length !== addresses.length ||
          value.some(account => account !== null &&
            !(typeof account?.owner === 'string' && ADDRESS.test(account.owner)))) {
        return { error: 'Solana RPC returned an invalid account result' }
      }
      return { slot: context.slot, accounts: value }
    },
  }
}
