# Klavity UI automation
JavaScript + Playwright Test + POM. No API or database tests.

## Setup (Windows PowerShell)
1. Install Node.js 22 or a supported newer LTS release.
2. Run `npm install` and `npx playwright install chromium`.
3. Run `Copy-Item config/qa.env.example config/qa.env`.
4. Set the QA URL and dedicated test credentials in config/qa.env. Never commit credentials.
5. Inspect the actual login UI and update placeholder locators and dashboard assertion in pages/LoginPage.js. Adapt the flow if OTP/SSO is required.
6. Run `npm run test:headed`, then `npm run report`.

## Commands
- `npm test`: all tests (Chromium by default)
- `npm run test:smoke`: smoke suite
- `npm run test:regression`: regression suite
- `npm run test:ui`: interactive runner
- `npx playwright codegen <QA_URL>`: inspect locators
- For all browsers: `npx playwright install`, then `$env:CROSS_BROWSER='1'; npm test`.

## Design
Tests own assertions, page objects own UI interactions, fixtures provide page objects. Add module page objects as workflows are implemented. Test data helper generates unique names. The setup project performs the OTP login and saves `playwright/.auth/user.json` before authenticated Chromium tests run; enter the OTP in the headed browser and resume the Playwright test. Extension automation needs a separate persistent Chromium context and extension build; it is not implemented yet.

## CI
Manual GitHub Actions workflow. Configure QA_BASE_URL, QA_TEST_EMAIL, QA_TEST_PASSWORD repository secrets. Commit the generated package-lock.json after npm install and switch CI to npm ci. Reports may contain sensitive screenshots and traces; restrict access. Use a dedicated QA project, never client production data.

## Status
Starter framework only. Login locators are illustrative and require verification. No live application execution has been performed. Empty module directories are reserved for future tests.
