import { fork } from 'node:child_process';
import { verificationSummary } from '../utils/verification.js';

const session = new URL('../utils/authSession.js', import.meta.url);
const stages = new Set([
    'configuration', 'browser', 'login', 'email', 'verification',
    'dashboard', 'storage', 'cleanup', 'complete',
    'dashboard-login', 'dashboard-route', 'dashboard-landmarks',
    'dashboard-sections', 'dashboard-heading', 'dashboard-readiness'
]);

function privateEnvironment() {
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
        if (/^(DEBUG|PWDEBUG|NODE_DEBUG|NODE_OPTIONS|NODE_V8_COVERAGE|PLAYWRIGHT_DEBUG_LOG)$/i.test(key)) {
            delete env[key];
        }
    }
    return env;
}

// Even a successful fill can put its argument in an HTML step title. Keep the
// entire login browser outside the reporter, including failure-time DOM snapshots.
export function authFixture(entry = session) {
    return async ({ headless }, use, testInfo) => {
        await use(() => new Promise((resolve, reject) => {
            const mode = testInfo.project.name === 'setup' ? 'setup' : 'login';
            const child = fork(entry, [headless ? 'headless' : 'headed', mode], {
                stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
                execArgv: [],
                env: privateEnvironment(),
                windowsHide: true,
                timeout: testInfo.timeout ? Math.max(1, testInfo.timeout - 2000) : 0
            });

            let stage = 'startup';
            child.on('message', message => {
                if (stages.has(message)) stage = message;
                if (typeof message === 'string' && verificationSummary.test(message)) {
                    testInfo.annotations.push({ type: 'verification', description: message });
                }
            });
            child.once('error', () => reject(new Error('Could not start authentication.')));
            child.once('close', code => {
                if (code === 0 && stage === 'complete') {
                    resolve();
                } else {
                    const detail = stage.replace('dashboard-', 'dashboard. Readiness check ');
                    reject(new Error(`Authentication failed during ${detail}. Sensitive details withheld.`));
                }
            });
        }));
    };
}
