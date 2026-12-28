import { createServer } from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';

/** A local stand-in for a meeting site, with security headers at least as strict as the real ones. */
const HEADERS = {
  'content-security-policy':
    "script-src 'nonce-test' 'strict-dynamic'; object-src 'none'; base-uri 'self'; frame-src 'self'; worker-src 'self'; require-trusted-types-for 'script'",
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-embedder-policy': 'require-corp',
};
const PAGE = `<!doctype html><meta charset="utf-8"><title>Fake meeting</title>
<body style="margin:0;background:#202124"><video id="v" autoplay muted playsinline style="width:100vw"></video></body>`;

export async function startMeetingServer(filesRoot) {
  const dir = mkdtempSync(join(tmpdir(), 'snap-vanish-cert-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem')], { stdio: 'ignore' });
  const server = createServer({ key: readFileSync(join(dir, 'k.pem')), cert: readFileSync(join(dir, 'c.pem')) }, (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'https://x').pathname));
    const file = join(filesRoot, path);
    if (path.startsWith('/files/') && existsSync(file.replace('/files/', '/'))) {
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      return res.end(readFileSync(file.replace('/files/', '/')));
    }
    res.writeHead(200, { ...HEADERS, 'content-type': 'text/html' });
    res.end(PAGE);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { port: server.address().port, close: () => server.close() };
}
