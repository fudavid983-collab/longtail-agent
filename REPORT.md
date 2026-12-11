# Q11 Long Tail Sprint Report

## Architecture

Node.js 24 runs the whole pipeline. The CoinGecko REST adapter requests the new-pools and trending-pools feeds on Solana. The Solana adapter checks candidate pool accounts with one finalized `getMultipleAccounts` call. The rules score volume spikes, new pools and USD reserve changes. Their outputs feed the JSON report, evidence-linked Markdown brief and lightweight dashboard. In live mode a local JSON snapshot supports reserve comparisons across polls and restarts.

The monitoring agent uses deterministic scoring and records why a check withheld an alert. It focuses on the first page of each feed. The dashboard and downloadable brief are the alert surfaces.

## Verified

- Read the official listing, Builder Kit and market-agent recipe. The listing and kit were fetched successfully through the configured proxy. The recipe demonstrates an evidence-grounded brief and a hosted proxy for its own live demo. This project uses its own server-side REST calls. [AI Agents listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/) · [Builder Kit](https://faint-thicket-5vqq.here.now/start/index.html) · [Market-agent recipe](https://faint-thicket-5vqq.here.now/recipes/market-agent/)
- With a blank key, the fixture evaluated six pools and raised three alerts, one per rule. The brief cited source fields and observation times. The self-checks withheld thin volume activity, reserve changes potentially driven by repricing, and a new-pool candidate whose RPC account was missing.
- All four automated tests passed. Verified the dashboard in headless Edge at desktop and mobile widths, checked the expandable evidence and false-positive details, and verified the Markdown download. Two desktop screenshots are included in the README.
- An independent live Solana RPC request for the wrapped SOL mint returned an account at finalized slot `480136370`. The CoinGecko REST request construction was verified with simulated responses. Authenticated CoinGecko requests and a full live monitoring run remain pending a key.

## Official submission checklist

| Item | Status |
| --- | --- |
| Running app or demo link | Local mock dashboard verified. Live demo verification and hosting pending. |
| Public GitHub repository | Local Git repository prepared. Publication pending. |
| Publicly viewable demo video, up to three minutes | Recording and upload pending. |
| README with setup, placeholder env file, API and Solana sections, and two to four screenshots or GIFs | Complete locally with two screenshots. This is a new project. |
| Visible data attribution | Linked credit in the dashboard and brief. |
| Build-in-public post | Builder Kit asks for a post tagging `@coingecko_api` and `@superteam`. Pending manual posting. |

## Remaining work

| Task | Estimate |
| --- | ---: |
| Claim complimentary Analyst access using an Earn profile by **2026-12-12 23:59 UTC**. [Analyst access form](https://tally.so/r/4arjxO) | 15–30 min plus key delivery |
| Configure the key, run consecutive live scans, and verify CoinGecko citations, the reserve baseline and RPC confirmations | 45–75 min |
| Publish the GitHub repository and deploy the demo with the key set server-side | 45–90 min |
| Record and upload the demo video and prepare the build-in-public post | 60–90 min |
| Complete the manual Superteam Earn entry by **2026-12-15 23:59 UTC**. Winners are scheduled for **2026-12-22**. [AI Agents listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/) | 15–30 min |

Estimated hands-on time remaining is **3–5¼ hours**, excluding key delivery. Registration, key application, publication, posting, and submission are manual.
