# Q12 Long Tail Sprint Report

Q12 builds on the accepted Q11 skeleton at `7b46ffb`.

## Completed

- Both modes scan on startup and poll serially at a configurable interval. Each completed scan atomically saves a rolling window of reserve, one-hour volume and price observations along with alert history. Q11 live snapshots load into the new format.
- Alert deduplication is per pool and rule. An active episode appears once, including across restarts. A fresh episode can alert when the prior signal has cleared and its cooldown has expired.
- A failed CoinGecko feed, Solana RPC call or snapshot write triggers capped exponential backoff. The dashboard and brief identify the last successful scan as stale during a failure and show the next retry time. A valid RPC response with a missing account is handled as a rule self-check.
- All four rules have configurable thresholds. The fourth signal uses CoinGecko's base-token USD price across two snapshots and requires minimum trade activity and reserves. Both feeds expose the required price field. [CoinGecko new-pools schema](https://docs.coingecko.com/reference/latest-pools-network) · [CoinGecko trending-pools schema](https://docs.coingecko.com/reference/trending-pools-network)
- Dashboard rows expand in one click to show source paths, inputs, timestamps, and finalized Solana account evidence. The brief preserves self-check reasons and both formats link the CoinGecko attribution.

## Verification

`npm.cmd test` passed **12 of 12** on Node.js 24.16.0. Tests covered both polling modes, state commit before publication, Q11 state migration, snapshot age and recovery, per-rule deduplication, cooldown re-arming, incomplete observations, capped backoff, stale-report retention, one-shot failure, rule configuration, cited market values, and CoinGecko and Solana request construction.

Ran the app end to end with the mock fixture and a 15-second wall-clock poll. The fixture advances its observation clock five minutes each scan.

| Fixture time (UTC) | Verified result |
| --- | --- |
| 08:00 | HTTP report showed six pools and four alerts. The downloadable brief contained the four evidence trails and the thin-trading, repricing and missing-account checks. |
| 08:05 | The poller committed the next scan. The browser refreshed to zero new alerts and the still-eligible new pool was marked as already alerted. |
| 08:10 | A new process loaded the saved state and continued with zero duplicate alerts. |
| 08:15 | The one-shot CLI resumed the same state, printed a brief and exited successfully. |

Headless Edge verification covered the dashboard at 1280 pixels and expanded evidence at 390 pixels without horizontal overflow. The screenshots capture the first scan. [Mock brief](docs/mock-brief-sample.md) · [Desktop dashboard](docs/dashboard.png) · [Expanded reserve evidence](docs/evidence.png) · [Mobile price evidence](docs/mobile.png)

Authenticated CoinGecko and the full live pipeline remain pending an Analyst key. Q11 previously verified an independent Solana mainnet RPC call.

## After the key arrives

| Step | Estimated time |
| --- | ---: |
| Set the Analyst key in local `.env` and run a live scan. Confirm both CoinGecko feeds, finalized RPC and visible live status. | 10–15 min |
| Observe consecutive live scans, including a restart. Check volume and reserve baselines, cited fields and alert history. Wait for qualifying market activity if needed. | 25–45 min, plus any wait for an organic signal |
| Publish the repository and host the demo after authorization. Configure the host to supply the server's private `.env` file and smoke-test the live URL. | 45–90 min |
| Record and upload the demo video, prepare the build-in-public post and complete manual submission. | 75–120 min |

Estimated hands-on time is **35–60 minutes** for local live verification and **2 hours 35 minutes to 4 hours 30 minutes** including the remaining publication and submission work.

## Submission checklist

| Item | Status |
| --- | --- |
| Running app or demo URL | Local mock run verified. Hosted live URL pending. |
| Public source repository | Q12 prepared in the local Git repository. Public release pending. |
| Demo video up to three minutes | Recording and upload pending. |
| README, env sample, CoinGecko and Solana sections, and two to four screenshots | Complete locally with three screenshots. |
| Linked data attribution | Verified in the dashboard and downloaded brief. |
| Build-in-public post | Pending manual posting. |
| Contest entry | Pending manual submission. |
