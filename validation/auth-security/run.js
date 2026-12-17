// Run with: node validation/auth-security/run.js
// Child output is untrusted. Only emit fixed verdicts after scanning it.
import { spawnSync } from 'node:child_process';
import { randomInt, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readHtmlReport } from '../readHtmlReport.js';

const root = resolve(import.meta.dirname, '../..');
const results = join(root, 'test-results');
mkdirSync(results, { recursive: true });
const directory = mkdtempSync(join(results, 'auth-security-'));
const marker = randomUUID();
const email = marker + '@example.invalid';
const code = String(randomInt(10 ** 11, 10 ** 12));
const env = {
    ...process.env, AUTH_CHECK_DIR: directory, TEST_ENV: 'qa',
    TEST_EMAIL: email, TEST_OTP: code
};
for (const key of Object.keys(env)) {
    if (/^(PLAYWRIGHT_(HTML|JUNIT|JSON|BLOB)_|PWDEBUG|DEBUG$|NODE_(OPTIONS|DEBUG|V8_COVERAGE)$)/i.test(key)) {
        delete env[key];
    }
}

const needles = [marker, email, code].flatMap(value => [
    value, encodeURIComponent(value), Buffer.from(value).toString('base64')
]);

// Unexpected parser and filesystem errors can include untrusted output.
class CheckFailed extends Error {}
process.on('uncaughtException', error => {
    console.error(error instanceof CheckFailed ? error.message : 'Validation stopped. Raw diagnostics withheld.');
    process.exitCode = 1;
});

function check(condition, message) {
    if (!condition) throw new CheckFailed(message);
}

function scan(data) {
    check(!needles.some(needle => data.includes(needle)), 'Sensitive marker found. Do not share these artifacts.');
}

function runPlaywright(extra) {
    const result = spawnSync(process.execPath, [
        fileURLToPath(import.meta.resolve('@playwright/test/cli')),
        'test', '--config', join(import.meta.dirname, 'playwright.config.js'),
        '--project=setup', '--project=login', '--grep', 'Synthetic authentication', ...extra
    ], { cwd: root, env, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    check(!result.error, 'Unable to launch the isolated validation runner.');
    scan(result.stdout);
    scan(result.stderr);
    if (/spawn (EPERM|EACCES)/.test(result.stdout + result.stderr)) {
        check(false, 'Browser or test worker launch was denied by the operating system.');
    }
    return result;
}

const listing = runPlaywright(['--list', '--reporter=list']);
const entries = listing.stdout.split(/\r?\n/).filter(line => line.includes('Synthetic authentication - '));
check(listing.status === 0 && entries.length === 10 && listing.stdout.includes('Total: 10 tests')
    && entries.every(line => line.includes('security.spec.js')), 'Unexpected discovery. Stopping before browser execution.');
console.log('Discovery confirmed 10 isolated cases across setup and login.');
if (process.argv.includes('--list')) process.exit(0);

const run = runPlaywright([]);
const files = readdirSync(directory, { recursive: true, withFileTypes: true }).filter(f => f.isFile());
let contexts = 0;
for (const file of files) {
    scan(file.name);
    check(!/\.(png|jpe?g|webp|webm|mp4|zip|trace|har)$/i.test(file.name), 'Unexpected authentication recording.');
    const data = readFileSync(join(file.parentPath, file.name));
    scan(data);
    if (file.name === 'error-context.md') contexts++;
}

const { summary, cases } = readHtmlReport(directory, scan);
check(contexts === 0, 'Unexpected retained authentication error context.');
check(cases.length === 10 && !summary.errors.length, 'Unexpected HTML report contents.');
for (const project of ['setup', 'login']) {
    const scenarios = ['success', 'email', 'verification', 'dashboard'];
    if (project === 'setup') scenarios.push('storage-email', 'storage-verification');
    for (const scenario of scenarios) {
        const item = cases.find(t => t.projectName === project && t.title === 'Synthetic authentication - ' + scenario);
        const result = item?.results[0];
        check(item?.results.length === 1 && result.retry === 0, 'Missing result or unexpected retry.');
        const stage = scenario.split('-')[0];
        const passed = scenario === 'success' ? result.status === 'passed'
            : result.status === 'failed' && result.errors.some(e => e.message.includes('Authentication failed during ' + stage + '.'));
        check(passed, 'Unexpected outcome for ' + project + ' / ' + scenario + '.');
    }
}
check(run.status === 1, 'Intentional failures did not produce the expected exit code.');
check(files.some(file => file.name === 'synthetic-success.json'), 'Synthetic setup did not save state.');
check(!files.some(file => file.name.startsWith('synthetic-storage-')), 'Unsafe synthetic storage was saved.');
const verdict = {
    successControls: 2, intentionalFailures: 8, retries: 0, automaticErrorContexts: contexts,
    filesScanned: files.length, reportEntriesScanned: 1 + summary.files.length,
    stdoutAndStderrScanned: true, mediaAndTraces: 0, markerMatches: 0
};
writeFileSync(join(directory, 'verification.json'), JSON.stringify(verdict, null, 2));
console.log('PASS', verdict);
console.log('Local evidence:', relative(root, directory));
