# Q19 Long Tail submission package

**Prepared December 12, 2026. Submission deadline December 15, 2026 at 23:59 UTC.**

## Ready locally

| Item | Status |
| --- | --- |
| README | Covers the problem, architecture, default rules, mock and Analyst setup, CoinGecko and Solana usage, three labeled mock screenshots, and demo link placeholders. |
| Submission materials | [SUBMISSION.md](SUBMISSION.md) contains the Superteam Earn draft, a timed two-minute demo script, and the build-in-public draft. |
| Configuration | [`.env.example`](.env.example) has a blank `COINGECKO_API_KEY`. `git check-ignore` confirmed that `.env`, `.env.local`, `.env.production`, and live state are ignored. The example is tracked. |
| Automated tests | `npm.cmd test` passed **12 of 12**, with zero failures or skips, on Node.js 24.16.0. The Windows PowerShell policy blocks the `npm.ps1` launcher, so the Q19 run used the Windows command launcher. |
| Mock smoke test | A clean isolated copy served the dashboard, returned six pools and all four alert types in `/api/report`, and downloaded `/brief.md` with the synthetic label, CoinGecko attribution, and repricing, thin-trading, and missing-account self-checks. |
| Authenticated and public deliverables | Analyst key availability is unconfirmed. The live run and captures, hosted demo, public GitHub repo, demo video, post, and Earn entry are pending. |

## Run locally after the Analyst key arrives

1. Stop any running monitor with **Ctrl+C**, then open PowerShell in the project. Create the local file only if it is missing.

   ```powershell
   Set-Location 'E:\AIProjects\longtail-agent-01'
   if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
   git check-ignore -- .env
   notepad.exe .env
   ```

   Save the Analyst key in the blank `COINGECKO_API_KEY=` entry in the editor. Keep `COINGECKO_API_PLAN=pro`, `HOST=127.0.0.1`, `PORT=3000`, and the default five-minute polling interval and 5–90 minute baseline window for verification. Use the existing proxy settings for external traffic. Keep the editor and credential out of screenshots and terminal output.

2. Test and capture the first live brief locally. Run each command in order and stop on an error.

   ```powershell
   npm.cmd test
   if ($LASTEXITCODE -ne 0) { throw 'Tests failed' }
   [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
   $brief = npm.cmd run --silent scan
   if ($LASTEXITCODE -ne 0) { throw 'Live scan failed' }
   if (-not ($brief -match '^\*\*LIVE ')) { throw 'Expected an authenticated live report' }
   $brief | Set-Content -Encoding utf8 -LiteralPath .state/q19-live-first.md
   Start-Sleep -Seconds 310
   npm.cmd start
   ```

   The wait gives the first successful observation a chance to reach the default five-minute baseline age. Leave the server running for at least two dashboard scans. The first successful scan confirms both feeds responded. A report with a finalized slot and owner for an in-scope pool also confirms the live RPC check.

3. In a second PowerShell window in the project, run these commands after the first dashboard scan. Repeat after the next successful scan and again after stopping and restarting `npm.cmd start` in the first window.

   ```powershell
   $url = 'http://127.0.0.1:3000'
   $report = Invoke-RestMethod "$url/api/report"
   $report | Select-Object mode, generatedAt, warnings
   $report.findings | ForEach-Object {
     [pscustomobject]@{
       Pool = $_.name
       Account = $_.chain.status
       FinalizedSlot = $_.chain.slot
       Owner = $_.chain.owner
       Alerts = $_.signals.type -join ', '
       Checks = $_.checks -join ' | '
     }
   } | Format-Table -Wrap
   Invoke-WebRequest -UseBasicParsing "$url/brief.md" -OutFile .state/q19-live-dashboard.md
   ```

   Confirm `live` mode, advancing report timestamps, finalized account evidence when pools are in scope, and an empty warnings list. For a pool present across scans, compare persisted observations in `.state/live-observations.json`. When a baseline-dependent alert occurs, inspect its current and prior values, timestamps, and field paths in the dashboard. When the same signal persists across a restart, check for the already-alerted reason. If those conditions never occur, record which behaviors were covered only by the automated tests. Capture the dashboard with the live mode and attribution visible. Use the fresh mock fixture for a repeatable four-alert walkthrough.

## External handoff

Once authorized, publish the reviewed repo and host the dashboard with a private, server-side `.env` and writable persistent `.state/`. Verify the hosted URL, report and brief. Record the scripted demo with confirmed live evidence, upload a link-viewable video, and check access while signed out. Fill the README and submission placeholders, share the approved build-in-public post, and complete the AI Agents entry before the deadline. The listing calls for a working demo, public GitHub repo, a video of at most three minutes, setup documentation, screenshots and attribution. [Superteam Earn AI Agents listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/)

## Risks

| Risk | Effect and check |
| --- | --- |
| Analyst access | The key is unconfirmed. The listing gives December 12 at 23:59 UTC as the complimentary key claim cutoff and December 31 as the access end date. Verify receipt and plan access, and account for expiration when setting expectations for the hosted demo. [Access terms](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/) |
| Credentials and access | Keep the key in private `.env`. Verify the hosted service can mount the file and write to persistent state, and review staged changes and captures for secrets before release. |
| API or network failure | A 401/403 calls for checking the key and selected plan. A 429 calls for honoring backoff. An unavailable feed or Solana RPC can delay the initial report or make later results stale. |
| Market coverage | The watchlist uses page one of two feeds and configured reserve and valuation ceilings. Organic alerts and overlapping pools may take time. The repricing check screens USD reserve moves and transaction evidence is required to identify deposits or withdrawals. |
| Public links and deadline | Hosting, public repository access, video upload, posting, and entry remain external steps. Check that the final demo and video links are accessible to reviewers. |
