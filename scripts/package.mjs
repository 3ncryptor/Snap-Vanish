import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, statSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('dist/snap-vanish/manifest.json', 'utf8'));
const zip = `snap-vanish-${version}.zip`;
rmSync(`dist/${zip}`, { force: true });
execFileSync('zip', ['-rqX', zip, 'snap-vanish', '-x', '*.DS_Store'], { cwd: 'dist' });
console.log(`dist/${zip} (${(statSync(`dist/${zip}`).size / 1e6).toFixed(0)} MB)`);
