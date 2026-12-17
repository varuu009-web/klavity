import { verificationSummary } from '../utils/verification.js';

// Only these data shapes may leave an authenticated test. Never read files
// supplied by a test, including the runner's automatic error-context attachment.
const controls = new Set([
    'minimized-resume', 'before-minimize', 'after-resume', 'restored-count',
    'after-removal', 'after-recapture', 'recaptured-count', 'resume-available',
    'keyboard-restored', 'editor-at-bottom'
]);
const pixels = value => Number.isFinite(value) && Math.abs(value) < 100000;
const flag = value => typeof value === 'boolean';
const bounds = { x: pixels, y: pixels, width: pixels, height: pixels };
const layout = {
    scrollTop: pixels, maxScrollTop: pixels, lineTop: pixels, lineBottom: pixels,
    submitTop: pixels, submitBottom: pixels, insideEditor: flag, overlapPx: pixels
};
const keyboard = {
    key: value => value === 'Enter' || value === 'Space',
    descriptionVisible: flag, resumeVisible: flag, panelFocused: flag
};

function approvedAttachment(attachment) {
    const { name, contentType, body, path } = attachment;
    if (path || contentType !== 'application/json' || !body || body.length > 4096) return false;
    const schema = name === 'last-line-layout' ? layout : name === 'keyboard-outcome' ? keyboard
        : controls.has(name) ? bounds : null;
    if (!schema) return false;
    try {
        const data = JSON.parse(body.toString('utf8'));
        const fields = Object.entries(schema);
        if (!fields.every(([key, validate]) => validate(data[key]))) return false;
        // Rebuild even valid JSON so unexpected fields and duplicate keys cannot leak.
        attachment.body = Buffer.from(JSON.stringify(Object.fromEntries(
            fields.map(([key]) => [key, data[key]])
        )));
        return true;
    } catch {
        return false;
    }
}

const overlapCheck = 'The last line must be fully visible above Submit at maximum scroll';
const authStage = /\bAuthentication failed during (startup|configuration|browser|login|email|verification|dashboard|storage|cleanup|complete)\.(?: Readiness check (login|route|landmarks|sections|heading|readiness)\.)?/;

// Errors can contain received text, page snapshots, URLs, stack traces and causes.
// Project them onto fixed messages without changing test outcomes or retry counts.
export function safeError(error) {
    const message = typeof error?.message === 'string' ? error.message : '';
    const stage = message.match(authStage);
    if (stage) return { message: stage[0] + ' Sensitive details withheld.' };
    if (message.includes('Could not start authentication.')) return { message: 'Could not start authentication.' };
    if (message.includes(overlapCheck)) {
        return { message: overlapCheck + '. Expected 0 px overlap. See last-line-layout.' };
    }
    if (message.includes('Expected the configured dashboard URL')) {
        return { message: 'Expected the configured dashboard URL.' };
    }
    if (/timeout|timed out/i.test(message)) return { message: 'Timeout. See the failed step and source line.' };
    return { message: 'Check failed. See the failed step and source line. Page data withheld.' };
}

// The built-in list and HTML reporters follow this reporter. The HTML reporter
// includes step errors, subtitles and stdout independently of file attachments.
export default class ProtectEvidence {
    onStepBegin(test, result, step) {
        const line = step.location?.line;
        const method = step.title.match(/\b(?:toBeVisible|toBeHidden|toBeEditable|toBeFocused|toHaveText|toHaveValue|toMatchObject|click|press|fill|goto|waitFor)\b/);
        step.title = (method?.[0] || step.category) + (line ? ' at line ' + line : '');
        step.subtitle = undefined;
    }

    onStepEnd(test, result, step) {
        if (step.error) step.error = safeError(step.error);
        step.annotations = [];
        step.attachments = step.attachments.filter(approvedAttachment);
    }

    onTestEnd(test, result) {
        const diagnostic = result.annotations?.find(a => a.type === 'verification')?.description;
        if (typeof diagnostic === 'string' && verificationSummary.test(diagnostic)) console.log(diagnostic);
        result.stdout = [];
        result.stderr = [];
        result.attachments = result.attachments.filter(approvedAttachment);
        result.errors = result.errors.map(safeError);
        result.error = result.errors[0];
        result.annotations = [];
        test.annotations = [];
    }

    onError(error) {
        Object.assign(error, safeError(error), {
            stack: undefined, cause: undefined, value: undefined, snippet: undefined, location: undefined
        });
    }
}
