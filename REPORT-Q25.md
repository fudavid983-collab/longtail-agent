# Q25 Long Tail real-run report

The authenticated run completed **5 Solana monitoring rounds** before the December 15, 2026, 23:59 UTC deadline. It evaluated **118 distinct pools** and emitted **6 live alerts** under the default rules.

## CoinGecko authentication

- A single `GET /api/v3/key` call at `2026-12-13T02:14:59.422Z` returned **HTTP 200**. The account and key limits were **500 requests/minute** and **500,000 monthly credits**. The account reported 500,000 remaining at probe time. The probe captured the quotas, which match the published Analyst plan. [CoinGecko API usage](https://docs.coingecko.com/reference/api-usage) · [CoinGecko plan limits](https://www.coingecko.com/en/api/pricing)
- All 26 variable names in `.env.example` matched the settings loader. The credential is read only from the local `.env`, with `COINGECKO_API_PLAN=pro` selecting the authenticated host and header. Git ignores `.env`, and the staged content check found no matching credential.
- The monitor used the existing network proxy, default five-minute polling, the 5–90-minute baseline window, and the 30-minute alert cooldown. Round 5 was an intentional follow-up just over one minute after round 4 to look for a persistent live signal. The two CoinGecko feed requests per round were paced serially. The local run guard was configured to halt outbound scan requests on 429 or CoinGecko 401/403. The usage check, 10 feed calls and 5 finalized Solana RPC calls all returned HTTP 200.

## Monitoring rounds

| Round | Report generated (UTC) | Pools evaluated | Eligible saved baselines | Live alerts emitted | Finalized accounts and slot |
| --- | --- | ---: | ---: | ---: | --- |
| 1 · one-shot CLI | `2026-12-13T02:15:26.739Z` | 38 | 0 | 0 | RPC HTTP 200 |
| 2 · dashboard startup | `2026-12-13T02:20:40.410Z` | 38 | 18 | 2 | 38/38 · 480837933 |
| 3 · scheduled dashboard poll | `2026-12-13T02:25:43.489Z` | 38 | 18 | 2 | 38/38 · 480839350 |
| 4 · dashboard restart | `2026-12-13T02:30:56.797Z` | 38 | 18 | 1 | 38/38 · 480840820 |
| 5 · focused follow-up | `2026-12-13T02:32:04.917Z` | 38 | 18 | 1 | 38/38 · 480841137 |

CoinGecko observations span `2026-12-13T02:15:24.033Z` to `2026-12-13T02:32:03.853Z`. Round 1 used the one-shot CLI, so its evidence is the Markdown brief, saved snapshots, and transport status. The dashboard reports preserved per-pool account owners and contained no data warnings.

- Round 2 · **Volume spike** · LAURA / WBTC. [Live brief](evidence-q25/round-02-brief.md)
- Round 2 · **New pool** · RAGEPROMPT / SOL. [Live brief](evidence-q25/round-02-brief.md)
- Round 3 · **New pool** · Rompig / SOL. [Live brief](evidence-q25/round-03-brief.md)
- Round 3 · **New pool** · XMAS PEPE / SOL. [Live brief](evidence-q25/round-03-brief.md)
- Round 4 · **New pool** · USOV / SOL. [Live brief](evidence-q25/round-04-brief.md)
- Round 5 · **New pool** · QRL / SOL. [Live brief](evidence-q25/round-05-brief.md)

## Deduplication and cooldown

The snapshots and reports show eligible baselines on successive scans and after restart. The live run recorded zero duplicate or cooldown suppressions. In round 3, LAURA / WBTC’s volume spike cleared and the saved state retained the original alert time, `2026-12-13T02:20:40.410Z`.

An offline replay used the captured LAURA / WBTC observation and default rule settings. After restoring persisted state, it suppressed the ongoing episode. With a controlled clock and signal-clear step, it withheld the returning signal one millisecond before the 30-minute cooldown ended and allowed a new alert at expiry. The six live alerts exclude the replay’s emissions. [Replay evidence](evidence-q25/alert-history-replay.json)

## Dashboard and tests

- Headless Microsoft Edge rendered the real dashboard at `http://127.0.0.1:3000`. The captured scan evaluated 38 pools. The screenshot shows the LIVE badge, CoinGecko attribution, volume observations with timestamps and response paths, and finalized Solana account evidence. The report and downloadable brief returned HTTP 200. [Screenshot](evidence-q25/dashboard-live.png) · [Rendered fields](evidence-q25/dashboard-fields.json)
- `npm.cmd test` on Node.js 24.16.0 passed **12 of 12**, with zero failures and zero skips. [Test output](evidence-q25/npm-test.txt)

## Evidence file sizes

| File | Bytes |
| --- | ---: |
| [alert-history-replay.json](evidence-q25/alert-history-replay.json) | 4,536 |
| [dashboard-fields.json](evidence-q25/dashboard-fields.json) | 786 |
| [dashboard-live.png](evidence-q25/dashboard-live.png) | 100,311 |
| [key-verification.json](evidence-q25/key-verification.json) | 514 |
| [npm-test.txt](evidence-q25/npm-test.txt) | 1,292 |
| [requests.ndjson](evidence-q25/requests.ndjson) | 1,210 |
| [round-01-brief.md](evidence-q25/round-01-brief.md) | 15,369 |
| [round-01-snapshots.json](evidence-q25/round-01-snapshots.json) | 122,400 |
| [round-02-brief.md](evidence-q25/round-02-brief.md) | 12,296 |
| [round-02-report.json](evidence-q25/round-02-report.json) | 181,521 |
| [round-02-snapshots.json](evidence-q25/round-02-snapshots.json) | 244,126 |
| [round-03-brief.md](evidence-q25/round-03-brief.md) | 11,765 |
| [round-03-report.json](evidence-q25/round-03-report.json) | 180,456 |
| [round-03-snapshots.json](evidence-q25/round-03-snapshots.json) | 365,878 |
| [round-04-brief.md](evidence-q25/round-04-brief.md) | 10,949 |
| [round-04-report.json](evidence-q25/round-04-report.json) | 178,849 |
| [round-04-snapshots.json](evidence-q25/round-04-snapshots.json) | 487,345 |
| [round-05-brief.md](evidence-q25/round-05-brief.md) | 10,683 |
| [round-05-report.json](evidence-q25/round-05-report.json) | 178,581 |
| [round-05-snapshots.json](evidence-q25/round-05-snapshots.json) | 550,966 |
| [run-summary.json](evidence-q25/run-summary.json) | 3,444 |

## Documentation and Git

- [README.md](README.md) records the authenticated scan, real alert examples and local screenshot. [SUBMISSION.md](SUBMISSION.md) uses the captured evidence in the live walkthrough and final video segment. The labeled fixture remains available for demonstrating all four rules.
- Evidence and documentation HEAD at verification was `cbe9108ba2b377a255c7e70797816d09bf7634bc`. This report is committed in the next local commit, which `git rev-parse HEAD` resolves from the checkout.
- The existing Q12 files `run-q12.bat` and `spec-q12.md` were kept in place and excluded via local Git metadata. `.env` and runtime state are ignored.

## Handoff after FU approval

1. Publish the reviewed, credential-free repository and deploy the working demo with private server-side configuration. Verify the hosted dashboard and CoinGecko attribution.
2. Record and upload the demo video, up to three minutes. Verify the demo and video links in a signed-out session and fill the draft links.
3. Share the approved build-in-public post with the organizer tags and save its URL.
4. Complete the Superteam Earn AI Agents submission before December 15 at 23:59 UTC. [Official listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/)
