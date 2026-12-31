# Kickform 4.0 · Android beta

[Download the signed Android APK](https://raw.githubusercontent.com/tivaro42/KickForm/v4.0.0/downloads/Kickform-4.apk) · [SHA-256 checksum](https://github.com/tivaro42/KickForm/blob/v4.0.0/SHA256SUMS) · [Validation report](https://github.com/tivaro42/KickForm/blob/v4.0.0/VALIDATION.md)

For adults 18+ where lawful. This free app compares football statistics, suggests selections and tracks user-entered bets. It cannot place bets or cash out. Estimates and delayed prices can be wrong. Both historical simulations lost money. See [validation](VALIDATION.md).

<img src="screenshots/Home.png" width="30%" alt="Home"> <img src="screenshots/Builder.png" width="30%" alt="Builder"> <img src="screenshots/Daylight.png" width="30%" alt="Light theme">

Screenshots use fictional teams and statistics for demonstration. Real team names may appear.

## Installation

Use the signed Kickform-4.apk on Android 8+ with a current WebView. Install over Kickform 2 or 3 without uninstalling. Package io.kickform.two, version code 9. Test builds use a different signing key. Version 1.5 stores data separately. The APK signing certificate SHA-256 is d1e914da6f79b7a630219fc4e0ba2f04f47e1f28d243cf14ef70bd9860938f12.

- Leave keys blank for a limited key-free fixture window and Bet365 snapshots from Football-Data.co.uk. Check prices and schedules independently. No live scores in this mode.
- For broader coverage, use an API-Sports API-Football key. Personal OpenAI access enables AI analysis. Scorers require league access, a confirmed lineup and 450 league minutes. Live stats and prices depend on the provider.
- Tap the feed pill for appearance, favourite leagues, reminders, local export and backup. Saving direct settings disconnects the optional [gateway](server/README.md). Its use requires an operator, HTTPS hosting and an invitation token.
- In Custom acca, select 2–10 different fixtures. Inclusion is mandatory. Explicit price filters exclude missing quotes. Different fixtures are assumed independent. In My bets, compatible full-time score markets within one match share the same score distribution. The app withholds estimates for unsupported combinations.
- Record actual offers and partial payments manually. Remaining payout includes stake. Final settlement must exclude earlier partial payments. Check bookmaker rules and confirm corrections manually. Bankroll excludes demos and attributes partial returns to the final settlement period.
- Local prediction history logs qualifying pre-match singles on dates viewed. It is not an independently audited record. Check results in batches of ten. Host and provider fixture IDs can differ. Historical selections from earlier releases may lack dates, model details or rates.
- Alerts and adaptive updates are opt-in and foreground only. A single watched fixture is checked at a time, no faster than once per minute. Refreshes may cost two API requests. Low remaining quota slows or suspends polling. Sampled pressure needs complete shot, on-target and corner counters at both ends of each interval. These are approximations. Live scoring estimates exclude injury time. The standard feed lacks shot coordinates.
- League results and estimated ranks exclude special tie rules and deductions. Rest and workload include league matches only. Card totals count yellow and red events separately. Player settlements need bookmaker confirmation.

## Data handling

Android Keystore protects local data with AES-GCM. A password-protected backup also requires the same installation key. Restore replaces local records. Clearing data or uninstalling invalidates backups. Store CSV exports privately. Delete exported files separately. API-Sports supplies badge and player images. AI requests send selected context, questions and, when requested, slip details to OpenAI or your operator. No subscriptions, advertising or automatic betting. Optional reminders cannot enforce financial limits.

## Development

Use JDK 21, Android platform 35, build tools 35 and Eclipse ECJ 3.38.0. Configure TOOLS, ANDROID_JAR, ECJ, KEYSTORE and KEYPASS, then run bash build.sh. See the workflow for a disposable test key. Keep release keys outside Git.

Use Node 22+, Playwright, /usr/bin/chromium and a local Football-Data 2025–26 Premier League CSV. Set HISTORY to its absolute path, then run node test.cjs, node check.cjs "$HISTORY" and node server/test.mjs. Test screenshots go to the checkout root. See VALIDATION.md for the multi-season benchmark. Run a physical Android upgrade, file export/restore and notification permission check before wider distribution.
