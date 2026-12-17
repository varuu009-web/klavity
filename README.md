# Klavity UI automation
JavaScript + Playwright Test + POM. No API or database tests.

## Setup (Windows PowerShell)
1. Install Node.js 22 or a supported newer LTS release.
2. Run `npm install` and `npx playwright install chromium`.
3. Run `Copy-Item config/qa.env.example config/qa.env`.
4. Set the QA URL and dedicated test credentials in config/qa.env. Never commit credentials.
5. Check the selected tests with `npm test -- --list --reporter=list` before running them.
6. Run `npm run test:headed`, then `npm run report`.

## Commands
The normal configuration excludes ticket creation, including direct file and grep selections.

| Command | Scope |
| --- | --- |
| `npm test` | Authentication setup, independent login, dashboard smoke and five Snap draft cases |
| `npm run test:smoke` | Authentication setup, independent login and dashboard smoke |
| `npm run test:regression` | Tests tagged `@regression` in the normal configuration. Currently only independent login |
| `npm run test:ui` | Interactive runner with the same ticket exclusion |

### Ticket creation requires explicit opt-in

Run `npm run test:tickets -- --list --reporter=list` to check selection without opening a browser. Only TC_002 should appear.

**`npm run test:tickets` submits a real bug report and creates a ticket.** Run it only with explicit authorization and a valid saved development session. It uses Chromium with no login dependency and zero automatic retries. Avoid `--repeat-each`. If a run fails after submission, check for an existing ticket before running it again.

Place future creation tests under `tests/tickets/` using the suffix `.creates-ticket.spec.js`, the tag `@creates-ticket` and suite-level `retries: 0`. The normal Chromium project excludes these files before applying CLI filters. The separate `playwright.tickets.config.js` selects only creation specs and inherits the protected reporting settings.

## Design
Tests own assertions, page objects own UI interactions and fixtures provide page objects. The setup project automatically completes QA verification and saves `playwright/.auth/user.json` for Chromium. Keep that file private. The ticket command reuses it without running setup.

## CI
The manual **Klavity UI tests** workflow requires GitHub Actions secrets `QA_BASE_URL`, `QA_TEST_EMAIL` and `QA_TEST_OTP`. Use only the approved development origin and QA account. The preflight checks the origin and credentials before opening a browser.

One headless Chromium run selects dashboard smoke TC_001 with its setup dependency and zero retries. Setup verifies the dashboard and saves the session. A failed setup blocks smoke. Independent login, Snap and ticket tests are excluded.

Only the verified HTML index is eligible for upload, including on test failure. The gate checks the embedded report, rejects attachments and unexpected tests, and blocks uploads on verification errors. Session state stays on the runner. Keep reports private.
