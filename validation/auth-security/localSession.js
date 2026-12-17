import { join } from 'node:path';

const scenario = process.env.AUTH_CHECK_SCENARIO;
const directory = process.env.AUTH_CHECK_DIR;
if (!directory || !process.env.TEST_EMAIL?.endsWith('@example.invalid') ||
    !/^\d{12}$/.test(process.env.TEST_OTP ?? '') || process.argv[2] !== 'headless') {
    throw new Error('Synthetic inputs required.');
}
const { authenticate } = await import('../../utils/authSession.js');

// A checkbox is visible but cannot be filled. This produces a real Playwright
// fill failure. The dashboard failure happens with both inputs echoed in the DOM.
const form = `
    <input id="email" type="${scenario === 'email' ? 'checkbox' : 'email'}">
    <button onclick="document.getElementById('code').hidden=false">Send me a code</button>
    <input hidden id="code" type="${scenario === 'verification' ? 'checkbox' : 'text'}">
    <script>
        document.getElementById('code').oninput = async event => {
            const email = document.getElementById('email').value;
            const code = event.target.value;
            if (!await window.matchesSyntheticInputs(email, code)) return;
            if (${scenario === 'storage-email'}) localStorage.setItem('unsafe', email);
            if (${scenario === 'storage-verification'}) localStorage.setItem('unsafe', code);
            history.replaceState(null, '', '/dashboard');
            document.body.innerHTML = '<h1>Dashboard</h1><aside aria-label="Dashboard sections">Sections</aside>';
            if (${scenario === 'dashboard'}) {
                document.body.append(document.querySelector('h1').cloneNode(true));
                document.body.append(email, code);
            }
        };
    </script>`;

async function prepareContext(context) {
    // Keep the approved origin for Phase 1A checks. Supply every document from
    // memory, with the browser offline and all other requests blocked.
    await context.setOffline(true);
    await context.route('**/*', route => {
        const path = new URL(route.request().url()).pathname;
        if (path !== '/' && path !== '/login') return route.abort();
        const body = path === '/' ? '<a href="/login">Log in</a>' : form;
        return route.fulfill({ contentType: 'text/html', body });
    });
    await context.exposeFunction('matchesSyntheticInputs', (email, code) =>
        email === process.env.TEST_EMAIL && code === process.env.TEST_OTP);
}

await authenticate({
    headless: true,
    statePath: process.argv[3] === 'setup' ? join(directory, `synthetic-${scenario}.json`) : undefined,
    prepareContext
});
