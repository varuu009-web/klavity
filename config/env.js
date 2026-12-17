import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Trust only reviewed origins. BASE_URL must never define its own allowlist.
const approvedOrigins = new Map([
    ['qa', 'https://dev.klavity.in']
]);
const target = process.env.TEST_ENV ?? 'qa';
const approvedOrigin = approvedOrigins.get(target);

if (!approvedOrigin) {
    throw new Error('Unsupported TEST_ENV. Select an approved development environment.');
}

const { error } = dotenv.config({
    path: fileURLToPath(new URL(`./${target}.env`, import.meta.url)),
    override: false,
    quiet: true
});

// CI can supply all required variables without a local environment file.
if (error && error.code !== 'ENOENT') {
    throw new Error('Unable to load the environment configuration.');
}

function requireVariable(name) {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

export function validateApprovedOrigin(value) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error('Invalid application URL.');
    }

    if (url.protocol !== 'https:' || url.origin !== approvedOrigin || url.username || url.password) {
        throw new Error('Application origin is not approved for QA.');
    }
    return url;
}

function getBaseURL() {
    const url = validateApprovedOrigin(requireVariable('BASE_URL'));
    if (url.href !== `${url.origin}/`) {
        throw new Error('BASE_URL must contain only the approved origin.');
    }
    return url.origin;
}

export const env = Object.freeze({ baseURL: getBaseURL() });

export const AUTH_STATE_PATH = fileURLToPath(
    new URL('../playwright/.auth/user.json', import.meta.url)
);

// Resolve credentials only when an authentication flow is about to start.
export function getAuthCredentials() {
    const email = requireVariable('TEST_EMAIL');
    const otp = requireVariable('TEST_OTP');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('Invalid TEST_EMAIL configuration.');
    }
    if (!/^\d+$/.test(otp)) {
        throw new Error('Invalid TEST_OTP configuration.');
    }

    return { email, otp };
}
