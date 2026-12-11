# Longtail Monitor

Longtail Monitor scans Solana DEX pools for volume spikes, new pools, liquidity changes and price moves. The dashboard and downloadable Markdown brief show the source fields behind each alert and explain why a candidate was withheld.

## Setup

Use Node.js 24 or newer. The project has no package dependencies. Copy the example on first setup.

```powershell
Copy-Item .env.example .env
npm.cmd start
```

Open **http://127.0.0.1:3000**. A blank key uses the synthetic market and Solana fixture, which runs offline. A fresh mock state shows six pools and four alerts on the first scan. Later scans advance the fixture clock by `BASELINE_MIN_MINUTES` and use the saved observations and alert history. On shells outside Windows PowerShell, use `npm` in place of `npm.cmd`.

- For Analyst access, set `COINGECKO_API_KEY` in the project's local `.env` and set `COINGECKO_API_PLAN=pro`. For a Demo key, set the plan to `demo`. Restart after editing config. The key is read only from `.env`, which Git ignores. Shell variables can override the other settings.
- Review [`.env.example`](.env.example) for polling, retry, cooldown, baseline, rule thresholds and network settings. The defaults are a five-minute poll after completion, exponential retries up to an hour and a 30-minute cooldown. Use a poll interval shorter than the maximum baseline age for cross-scan comparisons. For a faster mock demo, set `POLL_INTERVAL_SECONDS=15`.
- Run `npm.cmd run scan` for a single scan that writes a Markdown brief to standard output and commits the same local monitoring state as the server. Run `npm.cmd test` for the automated tests.
- To replay the first mock scan, stop the app and move `.state/mock-observations.json` to a backup location. Use one monitoring process per checkout, including one-shot commands.

### Local dashboard API

| Route | Result |
| --- | --- |
| `GET /api/report` | Latest successful scan as JSON, including mode, observation time, rule thresholds, findings, cited fields, Solana confirmation and self-checks. |
| `GET /brief.md` | The same scan as a downloadable Markdown brief. See the [sample mock brief](docs/mock-brief-sample.md). |

Both routes return HTTP 503 until the first successful scan. If either market feed, Solana RPC or the state write fails, the poller doubles its retry delay from the normal interval, up to the configured cap. A successful scan resets the delay. After an outage starts, the previous completed scan keeps its original time and carries a warning with the next retry time. One-shot failures exit with a nonzero status.

The monitor keeps separate mock and live state under `.state/`. Each successful scan saves observations and alert history together. Volume, reserve and price rules use the newest eligible saved observation, 5–90 minutes old by default. A continuous signal alerts once per pool and rule. A later episode can alert after the condition clears and the cooldown from the last alert expires.

## How CoinGecko API is used

The server requests page one of both Solana feeds and deduplicates by pool address, giving new-pools rows priority. Default watch limits are $1 million in reserves and $10 million in reported market cap or fallback FDV. Pools with unknown valuation can qualify by reserve. The server sends the key in the plan-specific CoinGecko header. [New Pools by Network](https://docs.coingecko.com/reference/latest-pools-network) · [Trending Pools by Network](https://docs.coingecko.com/reference/trending-pools-network)

| Signal | Points | Default criteria |
| --- | ---: | --- |
| Volume spike | +40 | Pool age ≥6h, latest-hour volume ≥$5,000 and ≥3× the preceding five-hour average. That average must be ≥$500, the latest hour must have ≥15 trades, and volume must be ≥1.5× the saved one-hour reading. |
| New pool | +25 | On the new-pools feed, age ≤120 minutes, reserve ≥$15,000, ≥10 latest-hour trades and a finalized Solana pool account. |
| Liquidity change | +35 | Absolute USD reserve move ≥30% from a prior reserve ≥$15,000. The move must exceed the larger absolute base or quote USD price move by ≥10 percentage points. |
| Price move | +25 | Absolute base-token USD price move ≥25% against the saved reading, current reserves ≥$15,000 and ≥15 latest-hour trades. |

Alerts carry endpoint names, response field paths, input values and timestamps. Scores are capped at 100 per pool per scan. The USD reserve check screens for repricing. Confirming a deposit or withdrawal would require transaction evidence. The dashboard and brief credit [Data by CoinGecko API](https://www.coingecko.com/en/api).

## How Solana is used

The server verifies candidate pool accounts in a single `getMultipleAccounts` request at finalized commitment and records account presence, owner, context slot and observation time. A valid response with a missing account withholds the new-pool signal. Account verification establishes on-chain presence. The market measurements come from CoinGecko. `SOLANA_RPC_URL` defaults to Solana's mainnet RPC. Mock mode simulates the results and labels them in the evidence. [Solana RPC reference](https://solana.com/developers/docs/rpc/http/getmultipleaccounts)

## Screenshots

First mock scan with six pools and four alerts.

![Desktop dashboard showing all four alert types](docs/dashboard.png)

Expanded reserve comparison with both snapshots and finalized account evidence.

![Liquidity evidence on desktop](docs/evidence.png)

Price evidence and the repricing self-check at a 390-pixel viewport.

![Price evidence and liquidity self-check on mobile](docs/mobile.png)
