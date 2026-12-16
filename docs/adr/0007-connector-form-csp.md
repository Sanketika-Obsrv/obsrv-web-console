# 7. Allow 'unsafe-eval' for connector forms

## Status

Accepted

## Context

Since 2.3.0 the console server sends helmet's default Content Security Policy, which includes `script-src 'self'`. The connector configuration page builds its form from the connector's JSON schema at runtime (RJSF with AJV), and AJV compiles that schema with `new Function`. The browser blocks it under `script-src 'self'`, the page throws, and Create Dataset shows a blank page after choosing a connector (Sanketika-Obsrv/issue-tracker#287).

The schemas come from each connector's package, so they are not known when the console is built and cannot be compiled ahead of time.

## Decision

- `script-src` is `'self' 'unsafe-eval'`. The rest of helmet's default policy stays as it is.
- The helmet options move to `src/main/helpers/securityHeaders.ts` so they can be tested.

## Consequences

- Connector forms render again.
- Scripts still load only from the console's own origin; inline scripts stay blocked. Code already on the page can evaluate strings.
