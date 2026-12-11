// Tiny static server for local use: node serve.mjs [port] [--lan]. Listens on 127.0.0.1 only; --lan (or HOST=0.0.0.0) listens on every interface, for opening the app from a phone. (Opened as file:// the frequency list and modules cannot load.)
// It answers only when called by this machine's own name (localhost, 127.0.0.1; with --lan also the machine's addresses and name), and never serves a dot folder (.git, .claude), whatever name the file system knows it by (ISSUES T54).
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { extname, join, normalize, relative, isAbsolute, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces, hostname } from 'node:os';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const dotted = p => p.split(/[\\/]/).some(s => s.startsWith('.'));

// The names this machine has on the network: its addresses and its host name.
const lanNames = () => [...Object.values(networkInterfaces()).flat().map(i => i.address.replace(/%.*$/, '')), hostname(), hostname() + '.local'].map(s => s.toLowerCase());
// May a request with this Host header be answered? A page of another site can point its own domain at 127.0.0.1 or at this machine and read the
// folder through the user's browser (DNS rebinding); the browser then sends that domain as the Host, so any name but this machine's own is refused.
export function allowedHost(host, lan, names = lanNames()) {
  if (!host) return false;
  let h; try { h = new URL('http://' + host).hostname.toLowerCase(); } catch { return false; }
  h = h.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h === '127.0.0.1' || h === '::1') return true;
  return !!lan && names.includes(h);
}

// The file a URL path stands for under root: { file } or { status } (400, 403, 404). The path is judged twice: as written, and as the file system
// has it, because an 8.3 short name (GIT~1 is .git) or a link names a dot folder, or a place outside root, without a dot in the URL.
export async function resolveFile(root, urlPath) {
  let p; try { p = decodeURIComponent(urlPath); } catch { return { status: 400 }; }
  if (p.includes('\0')) return { status: 400 };
  if (dotted(p)) return { status: 403 };   // .git, .claude and other dot folders are not served
  if (p.endsWith('/')) p += 'index.html';
  const top = root.endsWith(sep) ? root : root + sep, file = normalize(join(top, p));
  if (!file.startsWith(top)) return { status: 403 };
  let real, base; try { real = await realpath(file); base = await realpath(top); } catch { return { status: 404 }; }
  const rel = relative(base, real);
  if (rel.startsWith('..') || isAbsolute(rel) || dotted(rel)) return { status: 403 };
  return { file: real };
}

// Run as the server (not imported by the tests).
const isMain = () => { try { return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const args = process.argv.slice(2), lan = args.includes('--lan') || process.env.HOST === '0.0.0.0';
  const port = +args.find(a => !a.startsWith('--')) || 8100;
  createServer(async (req, res) => {
    if (!allowedHost(req.headers.host, lan)) { res.writeHead(403).end('this server answers only to localhost' + (lan ? " and this machine's own addresses" : '')); return; }
    let path;
    try { path = new URL(req.url, 'http://x').pathname; } catch { res.writeHead(400).end('bad request'); return; }
    const r = await resolveFile(root, path);
    if (r.status) { res.writeHead(r.status).end(r.status === 404 ? 'not found' : r.status === 400 ? 'bad request' : ''); return; }
    try {
      const body = await readFile(r.file);
      res.writeHead(200, { 'content-type': types[extname(r.file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('not found'); }
  }).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`http://localhost:${port}/`);
    if (lan) console.log(`WARNING: --lan: this folder is readable by anyone on the local network: ${Object.values(networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${port}/`).join('  ') || '(no network address found)'}`);
  });
}
