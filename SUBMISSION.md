# Superteam Earn submission draft

- **Track** · AI Agents
- **Title** · Longtail Monitor — Evidence-backed alerts for Solana DEX pools

## Project description

Longtail Monitor is a monitoring agent for researchers following smaller Solana DEX pools. It polls CoinGecko’s Solana new-pools and trending-pools feeds and checks candidate pool accounts on Solana at finalized commitment. It flags volume spikes, new pools, liquidity changes and price moves. Every alert includes timestamped inputs, saved observations where applicable, and the CoinGecko response fields needed to audit the result.

The dashboard explains withheld signals. For example, it suppresses a liquidity alert when token repricing could explain the USD reserve move and a volume alert when the pool has too few trades. Saved observations and alert history carry across restarts so ongoing episodes avoid repeat alerts. The same evidence is available as a downloadable Markdown brief.

## Tech stack

Node.js 24 and JavaScript ES modules, a browser dashboard in HTML/CSS/JavaScript, CoinGecko Onchain REST API, Solana JSON-RPC `getMultipleAccounts` at finalized commitment, and a local JSON observation store.

## Demo steps

1. From a fresh checkout in PowerShell, run `Copy-Item .env.example .env` and `npm.cmd start`. Leave `COINGECKO_API_KEY` blank for the offline demo.
2. Open **http://127.0.0.1:3000**. Check the **MOCK** banner and the first scan’s six pools and four alerts.
3. Expand **REEF / USDC** and compare the saved and current reserves with the base and quote token price moves. Expand **FERN / USDC** to see a price alert alongside a withheld liquidity alert.
4. Download the Markdown brief and follow the CoinGecko attribution. With an Analyst key configured privately, repeat in **LIVE** mode and check the finalized account evidence.

## Links to fill before submission

| Field | Placeholder |
| --- | --- |
| Hosted app or demo | `[HOSTED_DEMO_URL]` |
| Public GitHub repository | `[PUBLIC_GITHUB_REPO_URL]` |
| Demo video | `[DEMO_VIDEO_URL]` |
| Build-in-public post | `[BUILD_IN_PUBLIC_POST_URL]` |

[Official AI Agents track listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/)

## Two-minute demo video script

Prepare two tabs before recording. Open the mock dashboard on a fresh first scan and the downloaded mock brief. If live verification succeeds, queue a separate **LIVE** dashboard capture for the final segment. Use only the tabs or sanitized captures in the recording.

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:15 | Dashboard title and **MOCK** banner | “What made activity in this Solana pool worth a closer look? Longtail Monitor scans smaller pools and gives researchers the evidence behind every alert. I’ll start with a labeled synthetic fixture.” |
| 0:15–0:35 | Six-pool summary and four alerts | “The agent reads CoinGecko’s new and trending pool feeds. It looks for volume spikes, new pools, reserve changes and price moves, then applies explicit rules to rank the results.” |
| 0:35–0:58 | Expand **REEF / USDC** and point to evidence values and timestamps | “Here, reserves fell from 102 thousand dollars to 48,500. The base price moved two percent and the quote price was flat. Open the alert and you can see both observations, their timestamps and the exact CoinGecko field behind each number.” |
| 0:58–1:20 | Expand **FERN / USDC**, then show account evidence on **LUMA / SOL** | “Fern shows why the checks matter. Repricing could explain its reserve drop, so it receives a price alert. Luma’s new-pool alert requires a finalized Solana account. The fixture labels that account check as simulated.” |
| 1:20–1:40 | Show the Markdown brief and linked attribution | “The downloadable brief keeps the evidence and the withheld reasons together. The agent saves its observations and alert history across scans and restarts, so one ongoing signal appears once.” |
| 1:40–2:00 | Show a verified live dashboard capture and a real finalized pool check | “Here’s an authenticated scan. CoinGecko supplies the pool measurements, and Solana RPC supplies the finalized account evidence. This is Longtail Monitor, built for the Long Tail AI Agents track.” |

If authenticated evidence is still pending when rehearsing the finale, keep the **MOCK** label visible and use this line in place of the final segment: “You can replay this whole fixture from the README. The authenticated run is pending. In the live path, CoinGecko supplies pool measurements, and Solana RPC supplies finalized account evidence.”

## Build-in-public post draft

> Built Longtail Monitor for the Long Tail AI Agents track. It watches smaller Solana DEX pools and shows the CoinGecko fields and timestamps behind each alert. One check I wanted in the workflow: when token repricing could explain a reserve drop, the agent withholds the liquidity alert and shows its reasoning.
>
> Demo: [DEMO_VIDEO_URL] · Code: [PUBLIC_GITHUB_REPO_URL]
>
> @coingecko_api @superteam
