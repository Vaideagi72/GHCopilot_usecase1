const http = require('http');
const fs = require('fs');
const path = require('path');
const { createStore, HttpError } = require('./store');

const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1e6) {
        reject(new HttpError(413, 'Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new HttpError(400, 'Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.normalize(path.join(FRONTEND_DIR, rel));
  if (!file.startsWith(FRONTEND_DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    return send(res, 404, { error: 'Not found' });
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

function createServer(store = createStore()) {
  return http.createServer(async (req, res) => {
    let pathname;
    const url = new URL(req.url, 'http://localhost');
    try {
      pathname = decodeURIComponent(url.pathname);
      if (!pathname.startsWith('/api/')) return serveStatic(res, pathname);

      if (req.method === 'GET' && pathname === '/api/airports') return send(res, 200, store.airports());
      if (req.method === 'GET' && pathname === '/api/flights') {
        const q = url.searchParams;
        return send(res, 200, store.searchFlights({
          from: q.get('from'),
          to: q.get('to'),
          date: q.get('date'),
          maxPrice: q.get('maxPrice'),
          departWindow: q.get('departWindow'),
        }));
      }
      if (pathname === '/api/bookings') {
        if (req.method === 'GET') return send(res, 200, store.listBookings());
        if (req.method === 'POST') return send(res, 201, store.createBooking(await readJson(req)));
      }
      const m = pathname.match(/^\/api\/bookings\/([A-Za-z0-9]+)$/);
      if (m) {
        if (req.method === 'GET') return send(res, 200, store.getBooking(m[1]));
        if (req.method === 'DELETE') return send(res, 200, store.cancelBooking(m[1]));
      }
      send(res, 404, { error: 'Not found' });
    } catch (err) {
      if (err instanceof HttpError) return send(res, err.status, { error: err.message });
      if (err instanceof URIError) return send(res, 400, { error: 'Bad request' });
      console.error(err);
      send(res, 500, { error: 'Internal server error' });
    }
  });
}

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createServer().listen(port, () => console.log(`Flight Booking running at http://localhost:${port}`));
}

module.exports = { createServer };
