// Run with node validation/feature-security/run.js. Never forward child output.
import { spawnSync } from 'node:child_process';
import { randomInt, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readHtmlReport } from '../readHtmlReport.js';

const root = resolve(import.meta.dirname, '../..');
const results = join(root, 'test-results');
mkdirSync(results, { recursive: true });
const directory = mkdtempSync(join(results, 'feature-security-'));
const marker = randomUUID();
const email = marker + '@example.invalid';
const code = String(randomInt(10 ** 11, 10 ** 12));
const token = randomUUID();
const env = {
    ...process.env, TEST_ENV: 'qa', BASE_URL: 'https://dev.klavity.in',
    TEST_EMAIL: email, TEST_OTP: code, TEST_PASSWORD: token,
    FEATURE_CHECK_TOKEN: token, FEATURE_CHECK_DIR: directory
};
for (const key of Object.keys(env)) {
    if (/^(PLAYWRIGHT_|PWDEBUG|DEBUG$|NODE_(OPTIONS|DEBUG|V8_COVERAGE)$)/i.test(key)
        && !/^PLAYWRIGHT_BROWSERS_PATH$/i.test(key)) delete env[key];
}

class CheckFailed extends Error {}
process.on('uncaughtException', error => {
    console.error(error instanceof CheckFailed ? error.message : 'Validation failed. Raw diagnostics withheld.');
    process.exitCode = 1;
});
function check(ok, message) {
    if (!ok) throw new CheckFailed(message);
}
const markers = [marker, email, code, token].flatMap(value => [
    value, encodeURIComponent(value), Buffer.from(value).toString('base64')
]);
function scan(data) {
    check(!markers.some(value => data.includes(value)), 'Sensitive marker in retained data or logs.');
}
function run(...options) {
    const child = spawnSync(process.execPath, [
        fileURLToPath(import.meta.resolve('@playwright/test/cli')), 'test',
        '--config', join(import.meta.dirname, 'playwright.config.js'),
        '--project=chromium', '--no-deps', '--retries=0', ...options
    ], { cwd: root, env, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    check(!child.error, 'Could not start Playwright.');
    scan(child.stdout);
    scan(child.stderr);
    check(!/spawn (EPERM|EACCES)/.test(child.stdout + child.stderr), 'Worker or browser launch denied.');
    return child;
}

const listing = run('--list', '--reporter=list');
const lines = listing.stdout.split(/\r?\n/).filter(line => line.includes('[chromium]'));
check(listing.status === 0 && lines.length === 3 && listing.stdout.includes('Total: 3 tests in 1 file')
    && lines.every(line => line.includes('security.spec.js') && line.includes('Synthetic feature - ')),
    'Unexpected discovery. No tests launched.');
console.log('Discovery confirmed three isolated synthetic cases.');
if (process.argv.includes('--list')) process.exit(0);

const runResult = run();
check(runResult.status === 1, 'Expected an intentional failure exit code.');
const files = readdirSync(directory, { recursive: true, withFileTypes: true }).filter(file => file.isFile());
for (const file of files) {
    const path = join(file.parentPath, file.name);
    scan(relative(directory, path));
    scan(readFileSync(path));
    check(['index.html', '.last-run.json'].includes(file.name),
        'Unexpected retained file. Inspect the synthetic validation policy.');
}

const { summary, cases } = readHtmlReport(directory, scan);
check(cases.length === 3 && !summary.errors.length, 'Incomplete report or global failure.');
function result(name, expected) {
    const item = cases.find(t => t.title === 'Synthetic feature - ' + name);
    const attempt = item?.results[0];
    check(item?.results.length === 1 && attempt.retry === 0 && attempt.status === expected,
        'Unexpected synthetic outcome for ' + name);
    return attempt;
}
const success = result('success', 'passed');
const pageFailure = result('page failure', 'failed');
const layoutFailure = result('layout failure', 'failed');
const attachments = [success, pageFailure, layoutFailure].flatMap(r => r.attachments);
check(attachments.length === 3 && !pageFailure.attachments.length
    && attachments.every(a => !a.path && a.contentType === 'application/json' && a.body),
    'Unexpected HTML attachments.');
const data = name => JSON.parse(attachments.find(a => a.name === name)?.body ?? '{}');
function hasFailureLocation(steps) {
    return steps.some(step => (step.error && step.location?.line > 0) || hasFailureLocation(step.steps));
}
check(data('keyboard-outcome').key === 'Enter' && data('editor-at-bottom').width > 0
    && data('last-line-layout').overlapPx === 8
    && layoutFailure.errors.some(e => e.message.includes('Expected 0 px overlap'))
    && pageFailure.errors.length === 1 && pageFailure.errors[0].message.includes('Timeout')
    && hasFailureLocation(pageFailure.steps) && hasFailureLocation(layoutFailure.steps),
    'Required failure diagnostics missing.');
console.log('PASS', {
    passedControl: 1, intentionalFailures: 2, retries: 0, scannedFiles: files.length,
    decodedReportEntries: 1 + summary.files.length, safeAttachments: attachments.length,
    errorContextFiles: 0, screenshots: 0, videos: 0, traces: 0, sensitiveMatches: 0
});
console.log('Synthetic evidence directory', relative(root, directory));
