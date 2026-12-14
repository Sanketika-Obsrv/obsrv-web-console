# 5. API health: 15-minute window and 0% / 5% thresholds

## Status

Accepted

## Context

After the 2.3.0 demo, the API health rule was changed to: **green** when no API calls failed, **orange** when more than 0% and up to 5% failed, **red** above 5%, measured over the **last 15 minutes**.

This console measured failures since midnight, went red above 1%, and the header badge combined Data In and Data Out as green or red only, so orange never showed. The "API Failure Percentage" cards also measured since midnight and rounded down, so they could show 0% while the badge was red.

## Decision

- One rule in `web-console-v2/src/data/apiHealth.ts`, used by the Data In / Data Out health cards, the API page Health Status card and the header badge: `increase(failed) / increase(total)` over `[15m]`.
- No minimum number of calls; no calls in the window counts as 0% (green).
- The header badge is red if either API is above 5%, else orange if either has failures, else green.
- The failure % cards show the same 15-minute value with 2 decimals.
- The API page info text is one short line; card descriptions describe the new rule.

## Consequences

- On low traffic, one failed call can turn the badge red. This was chosen over hiding failures.
- Badge and failure % always agree, and a failure clears from them 15 minutes after it happens.
