import { appendFileSync, existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AUTH_STATE_PATH, getAuthCredentials } from '../config/env.js';
import { readHtmlReport } from './readHtmlReport.js';

// This gate is specific to the two-case CI run. Neither case needs attachments.
export function verify(directory, statePath) {
    const { email, otp } = getAuthCredentials();
    const secrets = [email, otp];
    const hasState = existsSync(statePath);
    if (hasState) {
        const state = JSON.parse(readFileSync(statePath, 'utf8'));
        for (const item of [...state.cookies, ...state.origins.flatMap(o => o.localStorage)]) {
            if (item.value.length >= 10) secrets.push(item.value);
        }
    }
    const markers = secrets.flatMap(value => [
        value, encodeURIComponent(value), Buffer.from(value).toString('base64')
    ]);
    function scan(data, viewer = false) {
        const text = data.toString('utf8');
        if (markers.some(value => text.includes(value)) || text.toLowerCase().includes(email.toLowerCase()) ||
            (!viewer && /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\bBearer\s+[\w.-]{10,}|\beyJ[\w-]{8,}\.[\w-]+\.[\w-]+/i.test(text))) {
            throw new Error();
        }
    }
    const folder = join(directory, 'html');
    const file = join(folder, 'index.html');
    if (!lstatSync(folder).isDirectory() || readdirSync(folder).join() !== 'index.html'
        || !lstatSync(file).isFile()) throw new Error();
    const html = readFileSync(file, 'utf8');
    // The viewer itself includes third-party source. Scan the application data
    // inside its ZIP separately, including JSON-escaped values.
    scan(html, true);
    const { summary, cases } = readHtmlReport(directory, data => {
        scan(data);
        scan(JSON.stringify(JSON.parse(data)));
    });
    const setup = cases.find(t => t.projectName === 'setup' && t.title === 'Authenticate user and save browser state');
    const smoke = cases.find(t => t.projectName === 'chromium' && t.title === 'TC_001 - Verify dashboard is displayed @smoke');
    if (!setup || !smoke || cases.length !== 2 || summary.errors.length) throw new Error();
    const setupFailed = ['failed', 'timedOut'].includes(setup.results[0]?.status);
    for (const test of cases) {
        // Playwright can omit the attempt entirely when a dependency failed.
        if (test === smoke && setupFailed && smoke.outcome === 'skipped' && test.results.length === 0) continue;
        const [run] = test.results;
        if (test.results.length !== 1 || run.retry !== 0 || run.attachments.length ||
            !['passed', 'failed', 'timedOut', 'skipped'].includes(run.status)) throw new Error();
    }
    if (setupFailed) {
        if (smoke.results.length && smoke.results[0].status !== 'skipped') throw new Error();
    } else if (setup.results[0].status !== 'passed' || !hasState || smoke.results[0].status === 'skipped') {
        throw new Error();
    }
}

if (process.argv[1] === import.meta.filename) {
    try {
        verify(process.argv[2], AUTH_STATE_PATH);
        if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'verified=true\n');
        console.log('CI smoke report verified.');
    } catch {
        console.error('Report verification failed. Upload blocked. Details withheld.');
        process.exitCode = 1;
    }
}
