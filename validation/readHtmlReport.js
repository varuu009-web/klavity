import { spawnSync } from 'node:child_process';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Scan the embedded ZIP too. Searching index.html alone misses step titles,
// errors and in-memory attachment bodies. Only our new scratch ZIP is removed.
export function readHtmlReport(directory, scan) {
    const html = readFileSync(join(directory, 'html/index.html'), 'utf8');
    const encoded = html.match(/id="playwrightReportBase64">data:application\/zip;base64,([\w+/=]+)</)?.[1];
    if (!encoded) throw new Error('Missing embedded HTML report.');
    const archive = join(directory, 'embedded-report.zip');
    function readEntry(name) {
        const windows = process.platform === 'win32';
        const result = spawnSync(windows ? 'tar.exe' : 'unzip', [windows ? '-xOf' : '-p', archive, name], {
            windowsHide: true, maxBuffer: 16 * 1024 * 1024
        });
        if (result.status !== 0 || !result.stdout.length) throw new Error('Unreadable report entry.');
        scan(result.stdout);
        return JSON.parse(result.stdout.toString('utf8'));
    }
    writeFileSync(archive, Buffer.from(encoded, 'base64'), { flag: 'wx', mode: 0o600 });
    try {
        const summary = readEntry('report.json');
        // Reject unreferenced ZIP entries that would evade the report scan.
        const listing = process.platform === 'win32'
            ? spawnSync('tar.exe', ['-tf', archive], { windowsHide: true, encoding: 'utf8' })
            : spawnSync('unzip', ['-Z1', archive], { encoding: 'utf8' });
        const expected = ['report.json', ...summary.files.map(file => file.fileId + '.json')];
        if (listing.status !== 0 || listing.stdout.trimEnd().split(/\r?\n/).sort().join('\n') !== expected.sort().join('\n')) {
            throw new Error('Unexpected report entries.');
        }
        const cases = summary.files.flatMap(file => readEntry(file.fileId + '.json').tests);
        return { summary, cases };
    } finally {
        unlinkSync(archive);
    }
}
