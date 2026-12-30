# Kickform 3

Football match analysis and bet tracking for Android 8 and later. Compare team form, explore goal markets and keep a record of your selections across ten European leagues.

**[Download the signed Android app](https://raw.githubusercontent.com/tivaro42/KickForm/v3.0.0/downloads/Kickform-3.apk)** · [Release notes](CHANGELOG.md)

<img src="screenshots/Home.png" width="30%" alt="Today's picks"> <img src="screenshots/Analysis.png" width="30%" alt="Match analysis"> <img src="screenshots/Live.png" width="30%" alt="In-play statistics">

Screenshots use fictional demo data. [Fixtures](screenshots/Fixtures.png) · [My bets](screenshots/Bets.png)

## Install

Download the APK on Android, open it and follow the system installation prompts. Keep Android System WebView updated. Install over Kickform 2 to retain its settings. Kickform 1.5 uses separate storage, so keep that app installed if you need its history.

Leave API keys blank for the limited free fixture and odds feed. Open settings for optional live stats and AI. Keys and slips are encrypted locally using Android Keystore. Uninstalling deletes this data.

## Coverage and privacy

The demo is fictional. Use a direct API-Sports API-Football v3 key and optional OpenAI key with gpt-4.1-mini access. Each schedule costs up to two calls. Match updates use up to two per fixture, scorer checks up to seven. Stats, lineups, xG and current player seasons depend on coverage and plan. Badges load from API-Sports, CSVs from football-data.co.uk. Short in-memory caches reduce repeat calls. Tap refresh for scores. AI sends the displayed match context and, for cash-out reviews, slip amounts and selections to OpenAI. Provider charges may apply.

League positions use points, goal difference and goals scored, with no deduction or league-specific adjustments. CSVs can lag. Form and venue records are newest first. Attack and opposing defence rates are shrunk toward league means, combined with position, points per match, recent results and clean-sheet and blank rates. Independent Poisson scoring produces team and goal markets. Groups use distinct fixtures, at least five venue games per side and 55% per pick. Fair odds are model reciprocals. Independence, lineup changes and limited data can distort estimates. No guarantee of profitable selections.

Scorer rates use confirmed starters with 450+ league minutes, goals per minute shrunk by four games and projected playing time based on average minutes per appearance. First-scorer estimates assume constant scoring rates. Penalty goals and shot totals are context, no penalty order or player xG is inferred. Injury counts are approximate. Check official results, especially scorer markets which require manual settlement. Cash-out comparison assumes a full payout or loss with no refunds. No bookmaker integration or bet execution.

## Build and tests

Use Android platform 35, build tools 35, Java 21, Eclipse ECJ 3.38.0 and zip. Set TOOLS to the build tools directory, ANDROID_JAR and ECJ to their jar paths, KEYSTORE to a private signing keystore and KEYPASS to its password. Run bash build.sh. Signing material is deliberately excluded. Keep your own signing key for future updates.

Set HISTORY to the absolute path of the E0.csv file below. Run node test.cjs with Playwright and Chromium installed. Run node check.cjs E0.csv with Football-Data.co.uk 2025–26 Premier League results. This walk-forward check uses strictly earlier match days. The same season informed shrinkage adjustments, so it is a development check only.

Version 3 is a free Android beta compatible with the version 2 signing certificate. No billing or shared provider accounts. Blank API settings enable the limited public schedule with Bet365 price snapshots via Football-Data.co.uk. Select Save settings with empty fields to exit demo. UK kickoffs are converted to device time. Keyed users can request odds by fixture. Odds are time-sensitive and require verification.

Performance records qualifying pre-match singles when viewed in the daily load and checks FT results in batches of ten. Simulated returns exclude missing prices. The journal is local, not externally audited. Real bankroll uses manually recorded returns. In-app alerts update when refreshing followed games or open bets. Momentum needs multiple snapshots and complete counters. Next-goal and card effects are experimental. The current API lacks shot coordinates. No bet placement, subscription or background notifications. Test locally before sharing and confirm licensing and store eligibility.
