const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const dataDirectory = process.env.DATA_DIR || root;
const statePath = path.join(dataDirectory, 'tournament.json');
const seedPath = path.join(root, 'tournament.json');
const sessions = new Set();
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminPassword) {
  throw new Error('ADMIN_PASSWORD harus diatur sebelum server dijalankan.');
}

fs.mkdirSync(dataDirectory, { recursive: true });
if (!fs.existsSync(statePath)) fs.copyFileSync(seedPath, statePath);

function send(res, status, data, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
}
function readBody(req) { return new Promise((resolve, reject) => { let raw=''; req.on('data', c => raw += c); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(); } }); }); }
function admin(req) { const token = (req.headers.authorization || '').replace('Bearer ', ''); return sessions.has(token); }
function save(state) { fs.writeFileSync(statePath, JSON.stringify(state, null, 2)); }
function contentType(file) { return ({'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml'})[path.extname(file)] || 'application/octet-stream'; }

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/tournament' && req.method === 'GET') return send(res, 200, JSON.parse(fs.readFileSync(statePath)));
  if (url.pathname === '/api/login' && req.method === 'POST') {
    try { const body = await readBody(req); if (body.password !== adminPassword) return send(res, 401, {error:'Password salah.'}); const token=crypto.randomBytes(24).toString('hex'); sessions.add(token); return send(res, 200, {token}); } catch { return send(res,400,{error:'Data tidak valid.'}); }
  }
  if (url.pathname === '/api/tournament' && req.method === 'PUT') {
    if (!admin(req)) return send(res, 401, {error:'Khusus admin.'});
    try { const body=await readBody(req); if (!body.teams || !body.matches) return send(res,400,{error:'Data tidak lengkap.'}); save(body); return send(res,200,{ok:true}); } catch { return send(res,400,{error:'Data tidak valid.'}); }
  }
  const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const file = path.normalize(path.join(root, requested));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'Tidak ditemukan.', 'text/plain');
  send(res, 200, fs.readFileSync(file), contentType(file));
}).listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('Buka http://localhost:3000'));
