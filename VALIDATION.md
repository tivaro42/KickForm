# Match-result validation

Source: Football-Data.co.uk league files for E0, E1, E2, E3, D1, SP1, F1, I1, N1 and P1. Run node benchmark.cjs /path/to/csvs with files named 2425E0.csv, 2526E0.csv and so on. Aggregate output is in validation.json. No raw results or keys are bundled.

Each match uses earlier calendar days in the same league season. Minimum five home games for the home side and five away games for the away side. The three-class Brier score sums the squared errors of home, away and draw probabilities before averaging across matches. Log loss uses natural logarithms. Lower is better for both. Calibration bins are 20 percentage points wide and contain count, sum of estimated probabilities and observed wins across the three mutually exclusive outcomes.

| Season | Matches | v3 Brier | v4 Brier | v3 log loss | v4 log loss | v4 £1 picks | v4 net |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2024–25 | 2965 | .61609 | .61567 | 1.02651 | 1.02561 | 659 | −£42.85 |
| 2025–26 | 2978 | .62209 | .62168 | 1.03565 | 1.03504 | 629 | −£60.24 |

The simulation takes match-result singles at 55% or above with available Bet365 prices. No price shopping. Price availability at any particular time is unknown. These figures do not describe the performance of featured combinations, other markets or the value filter.

Variant 0 is the original model. Bit 1 adds time weighting to venue goal rates, bit 2 adjusts for opponent strength, bit 4 adds a low-score correction with rho −0.06. Variant 6 performed slightly better than baseline on both seasons. Extra weighting did not improve either season. Existing recent form inputs remain active. Both seasons were inspected during model development, so the results are exploratory. Use future unseen fixtures for a prospective evaluation before claiming predictive improvements.

First-half estimates combine venue first-half rates and a prior. Cards and corners use historical venue means and a Poisson approximation. Scorer and shot-on-target estimates use confirmed starting players and shrunk per-minute production. These markets, live red-card adjustments and momentum have not been independently calibrated. Do not infer profitability.
