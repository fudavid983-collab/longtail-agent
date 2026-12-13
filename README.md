# Longtail Monitor

Longtail Monitor helps Solana market researchers spot unusual activity in smaller DEX pools and decide what deserves a closer look. It scans for volume spikes, new pools, reserve changes and price moves. Each alert shows the numbers, source fields and observation times behind it. The dashboard also explains why candidates were withheld, including when a USD reserve change could be explained by token repricing.

## Run the mock demo

Use Node.js 24 or newer. The project has zero package dependencies. From a fresh checkout in PowerShell:

```powershell
Copy-Item .env.example .env
npm.cmd start
```

Open **http://127.0.0.1:3000**. Keep `COINGECKO_API_KEY` blank in the local `.env` to use the offline fixture. The first scan with fresh mock state shows six pools and four alerts. Expand **REEF / USDC** for the reserve and price comparison and **FERN / USDC** for the price alert and liquidity self-check. Select **Download brief** to get the same scan as Markdown. All fixture market values and Solana account checks are simulated. [Sample mock brief](docs/mock-brief-sample.md)

The first scan runs at startup. The default interval between scans is five minutes. To see a second mock scan sooner, stop the app, set `POLL_INTERVAL_SECONDS=15` in `.env`, and restart. Mock observation time advances five minutes per scan with the default baseline settings. To replay the first scan, stop the app and move `.state/mock-observations.json` to a backup path before restarting.

```powershell
npm.cmd test
npm.cmd run scan
```

`scan` prints one Markdown brief and saves the resulting state. Stop the dashboard server before running it so that only one process writes state. On other shells, use `npm` in place of `npm.cmd`.

## Run with a CoinGecko Analyst key

Create the ignored local `.env` from [`.env.example`](.env.example) if it does not already exist. In a private editor, fill the blank `COINGECKO_API_KEY=` entry with your Analyst key and keep `COINGECKO_API_PLAN=pro`. The server reads the key from `.env` at startup. For a CoinGecko Demo key, use `COINGECKO_API_PLAN=demo`. Restart after editing configuration. `SOLANA_RPC_URL` defaults to the Solana mainnet RPC.

Run `npm.cmd start`, open the same local URL and check that the dashboard shows **LIVE** after a successful scan. Leave the server running for successive scans so pools can accumulate eligible baseline observations. The default five-minute polling interval and 5–90 minute baseline window are configurable in `.env.example`.

## Authenticated run evidence

On December 13, 2026, five authenticated scans covered **118 distinct Solana pools** and emitted **six alerts** under the default rules. In the captured dashboard scan at `02:20:40.410 UTC`, LAURA / WBTC triggered a volume spike using a saved observation from the first scan, and RAGEPROMPT / SOL triggered a new-pool alert. Solana RPC verified all **38 pool accounts** in that scan at finalized slot `480837933`. [Live Markdown brief](evidence-q25/round-02-brief.md) · [Run report](REPORT-Q25.md)

## Architecture

1. A Node.js poller fetches the two market feeds, merges rows by pool address and batches Solana account checks for the pools in scope.
2. The rules engine compares current measurements against thresholds and, where required, the newest eligible saved observation. It records alert evidence and withheld reasons.
3. The poller commits observations and per-pool, per-rule alert history together before publishing the report. Mock and live state live under `.state/`. A continuous signal alerts once. It can alert again after it clears and the cooldown from the last alert expires (30 minutes by default).
4. The browser dashboard reads `GET /api/report`, and `GET /brief.md` downloads the same scan. Both return HTTP 503 until the first successful report. Feed, RPC or state-write failures trigger exponential backoff and mark any retained report as stale with a next retry time.

## How CoinGecko API is used

The server fetches page one of the Solana new-pools and trending-pools feeds. When a pool appears in both, the new-pools row takes priority. The watch scope defaults to at most $1 million in USD reserves and $10 million in reported market cap or fallback FDV. Pools with unknown valuation can qualify by reserve. The key is passed in the server-side CoinGecko header for the selected plan. [New pools API](https://docs.coingecko.com/reference/latest-pools-network) · [Trending pools API](https://docs.coingecko.com/reference/trending-pools-network)

| Signal | Points | Default criteria |
| --- | ---: | --- |
| Volume spike | +40 | At least six hours of pool history. Latest-hour volume is at least $5,000, 3× the preceding five-hour hourly average and 1.5× the saved one-hour volume. The earlier hourly average is at least $500 and the latest hour has at least 15 trades. |
| New pool | +25 | On the new-pools feed, age at most 120 minutes, at least $15,000 in reserves and 10 latest-hour trades, and a present finalized Solana pool account. |
| Liquidity change | +35 | Absolute USD reserve change of at least 30% from a prior reserve of at least $15,000. The change must exceed the larger absolute base-token or quote-token USD price move by at least 10 percentage points. |
| Price move | +25 | Absolute base-token USD price change of at least 25% against the saved reading, with at least $15,000 in current reserves and 15 latest-hour trades. |

Scores are capped at 100 per pool per scan. Alert evidence includes endpoint, response field path, value and timestamp. The reserve rule screens for repricing. Establishing a deposit or withdrawal requires transaction evidence. The dashboard and Markdown brief credit [Data by CoinGecko API](https://www.coingecko.com/en/api).

## How Solana is used

The server checks candidate pool accounts in a single `getMultipleAccounts` call with finalized commitment. The report includes account presence, owner, context slot and observation time. A valid response with a missing account withholds the new-pool signal. This verifies on-chain account presence, while CoinGecko supplies the market measurements. [Solana RPC reference](https://solana.com/developers/docs/rpc/http/getmultipleaccounts)

## Demo links

| Asset | Status |
| --- | --- |
| Hosted app | `[HOSTED_DEMO_URL]` · pending |
| Public source | `[PUBLIC_GITHUB_REPO_URL]` · pending |
| Demo video | `[DEMO_VIDEO_URL]` · pending recording and upload |
| Build-in-public post | `[BUILD_IN_PUBLIC_POST_URL]` · pending |
| Live screenshot | [Authenticated local dashboard](evidence-q25/dashboard-live.png) |

## Screenshots

![Live dashboard showing 38 evaluated pools, two alerts, and saved and current volume evidence](evidence-q25/dashboard-live.png)

The following three captures show the synthetic mock fixture.

![Mock dashboard with six pools and four alerts](docs/dashboard.png)

![Expanded mock liquidity alert showing reserve snapshots and simulated finalized account evidence](docs/evidence.png)

![Mobile mock dashboard showing price evidence and a withheld liquidity alert](docs/mobile.png)
