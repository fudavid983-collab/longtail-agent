# Longtail Monitor

Longtail Monitor watches the first page of new and trending Solana DEX pools. It scores unusual activity, explains withheld signals, and produces a Markdown brief with CoinGecko evidence for each alert. This project was created for the Long Tail AI Agents track in December 2026.

## Setup

Use Node.js 24 or newer. The project has no package dependencies.

```powershell
Copy-Item .env.example .env
npm.cmd start
```

Open **http://127.0.0.1:3000**. Leave the key blank to run the bundled synthetic market and RPC fixture. The dashboard and brief label mock data, and the fixture runs without network access. On shells outside Windows PowerShell, use `npm` in place of `npm.cmd`.

- Run `npm.cmd run scan` for a one-shot Markdown brief, or use **Download brief** in the dashboard.
- Run `npm.cmd test` to verify scoring, source citations, false-positive checks and upstream request construction.
- For Analyst access, set `COINGECKO_API_KEY` in the local `.env` using the blank field from [`.env.example`](.env.example), and keep `COINGECKO_API_PLAN=pro`. For a Demo key set `COINGECKO_API_PLAN=demo`. Restart after changing these settings. An environment variable exported by the parent shell takes precedence over `.env`.
- `SOLANA_RPC_URL` defaults to Solana's public mainnet RPC. Set it for a different Solana mainnet RPC. `PORT` defaults to 3000. Set `HOST=0.0.0.0` in the deployment environment when the host requires it. The default bind address is loopback.
- In a proxy environment, configure `HTTP_PROXY` and `HTTPS_PROXY` with no trailing spaces and set `NODE_USE_ENV_PROXY=1` in the shell before launching Node.

Live mode scans on startup and waits five minutes between scans. It keeps a local reserve baseline in `.state/live-observations.json`. Run one monitoring process per checkout so it owns that file. For a change in liquidity, wait for a pool to appear in two scans five to ninety minutes apart. An upstream outage produces warnings and the dashboard can retain the last successful report with its original observation timestamp.

## How Coingecko API is used

The server fetches [New Pools by Network](https://docs.coingecko.com/reference/latest-pools-network) and [Trending Pools by Network](https://docs.coingecko.com/reference/trending-pools-network), both with the network ID `solana` and `page=1`. It deduplicates by pool address, giving the new-pools feed priority. It monitors pools with reserves up to $1 million and with a reported market cap or fallback FDV up to $10 million when available. Pools with unknown valuation may qualify by reserve.

| Signal | Score | Evidence and checks |
| --- | ---: | --- |
| Volume spike | +40 | For pools at least six hours old, compare the latest one-hour volume to `(six-hour volume − one-hour volume) ÷ 5`. Require at least $5,000 in the latest hour, a 3× increase, an earlier hourly average of at least $500 and at least 15 trades in the latest hour. |
| New pool | +25 | Use the reported creation time to find pools up to 120 minutes old in the new-pools feed. Require at least $15,000 in reserve, at least 10 trades in the latest hour and a finalized Solana pool account. |
| Liquidity change | +35 | Compare USD reserve values from two observations five to ninety minutes apart. Require at least $15,000 in prior reserve and a change of at least 30%. The absolute reserve move must exceed the larger absolute token price move by at least 10 percentage points. |

The score sums the signals that pass. Each evidence line identifies the pool, endpoint, response field, observation time and input value in the report. The brief and dashboard show linked **Data by Coingecko API** attribution. The price check screens for a common cause of false liquidity signals. A USD reserve change alone cannot identify the underlying deposit or withdrawal. The watch scope is limited to page one of each feed.

The server sends the key in the CoinGecko authentication header. The browser receives the resulting report. Keep the key in local configuration and inject it as a secret when deploying.

## How Solana is used

CoinGecko supplies Solana DEX pool activity. The server calls Solana mainnet [getMultipleAccounts](https://solana.com/developers/docs/rpc/http/getmultipleaccounts) at finalized commitment with the selected pool addresses and retains each result's account status, owner and context slot. New-pool alerts require account presence. Missing accounts or unavailable RPC are shown as such in the report. In mock mode the fixture simulates the RPC result.

## Screenshots

Dashboard overview with synthetic alerts.

![Dashboard overview in mock mode](docs/dashboard.png)

Expanded reserve comparison and its timestamped inputs.

![Liquidity change evidence in mock mode](docs/evidence.png)
