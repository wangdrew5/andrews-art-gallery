// Andrew's Art Gallery — tiny zero-dependency server.
// Serves the site and a small JSON API so Andrew can add artworks and write commentary.
//
//   node server.js   -> http://localhost:4321
//
// Andrew signs in through the hidden link on the gallery page (click his signature at the bottom).
// The password lives only as a salted scrypt hash in .admin.json (never committed, never served).
//   node server.js set-password 'your password'      -> writes .admin.json (username: andrew)
// On a host where you can't keep that file, set ADMIN_PASSWORD (and optionally ADMIN_USER) instead.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data', 'artworks.json');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const PORT = Number(process.env.PORT) || 4321;
const ADMIN_FILE = path.join(ROOT, '.admin.json');
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(String(pw), salt, 64).toString('hex');
}
if (process.argv[2] === 'set-password') {
  const pw = process.argv[3];
  if (!pw) { console.error("Usage: node server.js set-password 'your password'"); process.exit(1); }
  fs.writeFileSync(ADMIN_FILE, JSON.stringify({ user: process.env.ADMIN_USER || 'andrew', hash: hashPassword(pw) }, null, 2) + '\n', { mode: 0o600 });
  console.log('Password saved to .admin.json');
  process.exit(0);
}
let adminFile = {};
try { adminFile = JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8')); } catch {}
const ADMIN_USER = (process.env.ADMIN_USER || adminFile.user || 'andrew').toLowerCase();
const ADMIN_HASH = process.env.ADMIN_HASH || adminFile.hash || '';
const SESSION_DAYS = 30;
const sessions = new Map(); // token -> expiry ms
const attempts = new Map(); // ip -> { n, until }
const MAX_BODY = 40 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon',
};
const IMAGE_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };
const EDITABLE = ['title', 'artist', 'year', 'medium', 'collection', 'theme', 'frame', 'commentary', 'image', 'thumb', 'width', 'height', 'archived'];

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function readArtworks() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function writeArtworks(list) {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2) + '\n');
  fs.renameSync(tmp, DATA_FILE);
}
function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function passwordOk(user, pass) {
  if (String(user || '').trim().toLowerCase() !== ADMIN_USER) return false;
  if (process.env.ADMIN_PASSWORD) {
    const a = Buffer.from(String(pass)), b = Buffer.from(process.env.ADMIN_PASSWORD);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (!ADMIN_HASH) return false; // no password configured: sign-in stays closed
  const [salt, hash] = ADMIN_HASH.split(':');
  const got = crypto.scryptSync(String(pass || ''), salt, 64);
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex'));
}
function cookieToken(req) {
  const m = /(?:^|;\s*)aag_session=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return m ? m[1] : '';
}
function isCurator(req) {
  const t = cookieToken(req), exp = t && sessions.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(t); return false; }
  return true;
}
function sessionCookie(token, maxAge) {
  return `aag_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('Upload too large (40 MB max)')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}
function slugify(s) {
  return String(s || 'artwork').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'artwork';
}
function saveDataUrl(dataUrl, base) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/s.exec(dataUrl || '');
  if (!m || !IMAGE_EXT[m[1]]) throw new Error('Unsupported image type — use PNG, JPG, WEBP, GIF or AVIF');
  const name = `${base}-${Date.now().toString(36)}${IMAGE_EXT[m[1]]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(m[2], 'base64'));
  return `uploads/${name}`;
}
function pick(src) {
  const out = {};
  for (const k of EDITABLE) if (src[k] !== undefined) out[k] = typeof src[k] === 'string' ? src[k].slice(0, 20000) : src[k];
  if (out.archived !== undefined) out.archived = out.archived === true;
  return out;
}

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const [, resource, id] = parts;

  if (resource === 'session' && req.method === 'GET') {
    return send(res, 200, { curator: isCurator(req) });
  }
  if (resource === 'login' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    const a = attempts.get(ip) || { n: 0, until: 0 };
    if (a.until > Date.now()) return send(res, 429, { error: 'Too many tries — wait a minute and try again.' });
    const body = await readBody(req);
    if (!passwordOk(body.username, body.password)) {
      a.n++; if (a.n >= 5) { a.n = 0; a.until = Date.now() + 60_000; }
      attempts.set(ip, a);
      await new Promise((r) => setTimeout(r, 400));
      return send(res, 401, { error: 'That username or password isn’t right.' });
    }
    attempts.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, Date.now() + SESSION_DAYS * 864e5);
    res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DAYS * 86400));
    return send(res, 200, { curator: true });
  }
  if (resource === 'logout' && req.method === 'POST') {
    sessions.delete(cookieToken(req));
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    return send(res, 200, { curator: false });
  }
  if (resource !== 'artworks') return send(res, 404, { error: 'Not found' });

  // visitors never see archived works; Andrew (signed in) gets everything, archive included
  if (req.method === 'GET') return send(res, 200, isCurator(req) ? readArtworks() : readArtworks().filter((a) => !a.archived));
  if (!isCurator(req)) return send(res, 403, { error: 'Please sign in first' });
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'JSON only' });

  const list = readArtworks();
  if (req.method === 'POST' && !id) {
    const body = await readBody(req);
    if (!body.title) return send(res, 400, { error: 'A title is required' });
    let slug = slugify(`${body.artist || ''} ${body.title}`);
    while (list.some((a) => a.id === slug)) slug += '-' + Math.random().toString(36).slice(2, 5);
    const art = { id: slug, theme: 'auto', frame: 'gilt', commentary: '', ...pick(body) };
    if (body.imageData) art.image = saveDataUrl(body.imageData, slug);
    if (!art.image) return send(res, 400, { error: 'An image file or image URL is required' });
    if (!art.thumb) art.thumb = art.image;
    list.push(art);
    writeArtworks(list);
    return send(res, 201, art);
  }

  const idx = list.findIndex((a) => a.id === id);
  if (idx < 0) return send(res, 404, { error: 'No artwork with that id' });

  if (req.method === 'PUT') {
    const body = await readBody(req);
    const patch = pick(body);
    if (body.imageData) { patch.image = saveDataUrl(body.imageData, id); patch.thumb = patch.image; }
    list[idx] = { ...list[idx], ...patch };
    writeArtworks(list);
    return send(res, 200, list[idx]);
  }
  if (req.method === 'DELETE') {
    if (!list[idx].archived) return send(res, 409, { error: 'Move it to the archive first' });
    const [gone] = list.splice(idx, 1);
    writeArtworks(list);
    if (gone.image && gone.image.startsWith('uploads/')) fs.rm(path.join(ROOT, gone.image), () => {});
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && parts[3] === 'move') {
    const body = await readBody(req);
    // step past archived works so a move is always visible on the wall
    const dir = body.dir > 0 ? 1 : -1;
    let to = idx + dir;
    while (to >= 0 && to < list.length && !!list[to].archived !== !!list[idx].archived) to += dir;
    to = Math.max(0, Math.min(list.length - 1, to));
    const [item] = list.splice(idx, 1);
    list.splice(to, 0, item);
    writeArtworks(list);
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'Method not allowed' });
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep) || rel.includes('\0') || /\/(\.|server\.js|node_modules|data\/)/.test(rel)) {
    return send(res, 403, 'Forbidden', 'text/plain');
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    send(res, 400, { error: e.message || 'Something went wrong' });
  }
}).listen(PORT, () => {
  console.log(`\n  Andrew's Art Gallery → http://localhost:${PORT}`);
  if (!ADMIN_HASH && !process.env.ADMIN_PASSWORD) console.log("  No curator password set yet — run: node server.js set-password 'your password'\n");
  else console.log('  Sign in: click “Andrew” in the signature at the bottom of the gallery\n');
});
