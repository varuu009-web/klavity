// Only fixed categories and a bounded HTTP status can cross the worker boundary.
export const verificationSummary = /^verification field=(match|short|long|unknown) input=(complete|partial|missing|unknown) submit=(form|automatic|none|unknown) request=(verification|candidate|ambiguous|none) status=([1-5]\d\d|pending|network-failure|none) result=(invalid-code|expired-code|rate-limit|validation|network-failure|unclassified|dashboard)$/;

export function observeVerification(page) {
    const requests = new Map();
    const start = request => {
        if (!['fetch', 'xhr', 'document'].includes(request.resourceType())) return;
        const named = /verif|confirm|otp|sign[-_]?in|login/i.test(new URL(request.url()).pathname);
        if (request.method() !== 'POST' && !(named && request.method() === 'PUT')) return;
        requests.set(request, { named, status: 'pending' });
    };
    const response = res => {
        const item = requests.get(res.request());
        if (item) item.status = res.status();
    };
    const failed = request => {
        const item = requests.get(request);
        if (item) item.status = 'network-failure';
    };
    page.on('request', start);
    page.on('response', response);
    page.on('requestfailed', failed);

    return async dashboard => {
        page.off('request', start);
        page.off('response', response);
        page.off('requestfailed', failed);
        const all = [...requests.values()];
        const named = all.filter(r => r.named);
        const candidates = named.length ? named : all;
        const single = candidates.length === 1 ? candidates[0] : undefined;
        const kind = single ? (single.named ? 'verification' : 'candidate') : all.length ? 'ambiguous' : 'none';
        const status = single?.status ?? 'none';
        const ui = dashboard ? 'dashboard' : await page.evaluate(() => {
            const field = document.querySelector('#code');
            const text = document.body.innerText;
            if (/too many (requests|attempts)|rate limit|try again later/i.test(text)) return 'rate-limit';
            if (/expired.{0,32}(code|otp)|(code|otp).{0,32}expired/i.test(text)) return 'expired-code';
            if (/(invalid|incorrect|wrong|not valid).{0,32}(code|otp)|(code|otp).{0,32}(invalid|incorrect|wrong|not valid)/i.test(text)) return 'invalid-code';
            if (/failed to fetch|network error|network request failed/i.test(text)) return 'network-failure';
            if (field?.validity?.valid === false || field?.getAttribute('aria-invalid') === 'true' ||
                [...document.querySelectorAll('[role="alert"]')].some(el => el.getClientRects().length && el.innerText.trim())) return 'validation';
            return 'unclassified';
        }).catch(() => 'unclassified');
        const result = dashboard ? 'dashboard' : status === 429 ? 'rate-limit'
            : status === 'network-failure' ? status
            : status === 422 && ui === 'unclassified' ? 'validation' : ui;
        return { kind, status, result };
    };
}
