# Longtail Monitor · Solana brief

**MOCK · Synthetic fixture. All market and RPC values are simulated.**

Observation report generated at 2026-12-11T08:00:00.000Z.
[Data by CoinGecko API](https://www.coingecko.com/en/api) · live-mode source

## Alerts

### MOSS / SOL · 40/100

Solana pool `77777777777777777777777777777777777777777777`.

Simulated Solana `getMultipleAccounts` · verified · finalized slot 10001 · 2026-12-11T08:00:00.000Z · owner `11111111111111111111111111111111`

- **Volume spike (+40)** · $19,800 in the latest hour, 6.9× the preceding five-hour hourly average ($2,880), across 66 trades. The saved one-hour volume was $4,200 30 min earlier.
  - Volume, latest hour · USD = 19800 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/0/attributes/volume_usd/h1`
  - Volume, latest hour · USD = 4200 · 2026-12-11T07:30:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/0/attributes/volume_usd/h1`
  - Volume, six hours · USD = 34200 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/0/attributes/volume_usd/h6`
  - Buys, latest hour = 39 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/0/attributes/transactions/h1/buys`
  - Sells, latest hour = 27 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/0/attributes/transactions/h1/sells`
  - Created at · UTC = 2026-12-10T19:00:00.000Z · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/0/attributes/pool_created_at`

### REEF / USDC · 35/100

Solana pool `99999999999999999999999999999999999999999999`.

Simulated Solana `getMultipleAccounts` · verified · finalized slot 10001 · 2026-12-11T08:00:00.000Z · owner `11111111111111111111111111111111`

- **Liquidity change (+35)** · USD reserves moved -52.5% over 30 min ($102,000 → $48,500). Base / quote prices moved -2% / 0%.
  - Reserve · USD = 102000 · 2026-12-11T07:30:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/2/attributes/reserve_in_usd`
  - Reserve · USD = 48500 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/2/attributes/reserve_in_usd`
  - Base token price · USD = 0.01 · 2026-12-11T07:30:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/2/attributes/base_token_price_usd`
  - Base token price · USD = 0.0098 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/2/attributes/base_token_price_usd`
  - Quote token price · USD = 1 · 2026-12-11T07:30:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/2/attributes/quote_token_price_usd`
  - Quote token price · USD = 1 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/2/attributes/quote_token_price_usd`

### LUMA / SOL · 25/100

Solana pool `88888888888888888888888888888888888888888888`.

Simulated Solana `getMultipleAccounts` · verified · finalized slot 10001 · 2026-12-11T08:00:00.000Z · owner `11111111111111111111111111111111`

- **New pool (+25)** · Pool age 42 min, with $41,000 in reserves and 22 trades in the latest hour.
  - Created at · UTC = 2026-12-11T07:18:00.000Z · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/new_pools?page=1` · `/data/0/attributes/pool_created_at`
  - Reserve · USD = 41000 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/new_pools?page=1` · `/data/0/attributes/reserve_in_usd`
  - Buys, latest hour = 14 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/new_pools?page=1` · `/data/0/attributes/transactions/h1/buys`
  - Sells, latest hour = 8 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/new_pools?page=1` · `/data/0/attributes/transactions/h1/sells`

### FERN / USDC · 25/100

Solana pool `BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB`.

Simulated Solana `getMultipleAccounts` · verified · finalized slot 10001 · 2026-12-11T08:00:00.000Z · owner `11111111111111111111111111111111`

- **Price move (+25)** · Base token USD price moved -46% over 30 min, with $40,000 in reserves and 24 latest-hour trades.
  - Base token price · USD = 0.01 · 2026-12-11T07:30:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/4/attributes/base_token_price_usd`
  - Base token price · USD = 0.0054 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/4/attributes/base_token_price_usd`
  - Reserve · USD = 40000 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/4/attributes/reserve_in_usd`
  - Buys, latest hour = 11 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/4/attributes/transactions/h1/buys`
  - Sells, latest hour = 13 · 2026-12-11T08:00:00.000Z · `/onchain/networks/solana/trending_pools?page=1` · `/data/4/attributes/transactions/h1/sells`

## Self-checks

- LUMA / SOL · `88888888888888888888888888888888888888888888` · Volume spike withheld · a valid creation time and at least six hours of pool history are required.
- FERN / USDC · `BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB` · Liquidity change withheld · repricing could explain the -50% USD reserve move. Base and quote moved -46% and 0%. Required margin: 10 percentage points.
- GLINT / SOL · `AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` · Volume spike withheld · too few reported trades (4, minimum 15).
- DUNE / SOL · `CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC` · New pool withheld · finalized Solana account missing.
