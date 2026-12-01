const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 10000;
const ROOT = __dirname;
const PORTFOLIO_DIR = path.join(ROOT, 'portfolio');
const PUBLIC_DIR = path.join(ROOT, 'public');
const ADMIN_DIR = path.join(ROOT, 'admin-panel', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json',
};

function sendFile(res, filePath, status = 200) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(status, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

function adminFile(url) {
  const relative = url === '/admin' ? '/index.html' : url.replace(/^\/admin/, '');
  return path.join(ADMIN_DIR, relative);
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0].split('#')[0];

  // Health check
  if (url === '/health.json' || url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ status: 'ok' }));
  }

  // Admin panel: static assets under /admin
  if (url.startsWith('/admin/') || url === '/admin') {
    const filePath = adminFile(url);
    fs.stat(filePath, (err, stats) => {
      if (!err && stats.isFile()) {
        return sendFile(res, filePath);
      }
      // SPA fallback: serve index.html for any admin route
      return sendFile(res, path.join(ADMIN_DIR, 'index.html'));
    });
    return;
  }

  // Portfolio: static files
  let filePath;
  // Root -> portfolio index.html
  if (url === '/') {
    filePath = path.join(PORTFOLIO_DIR, 'index.html');
  }
  // Single segment (e.g., /googlec3fd358f2290e661.html) -> check public/ first
  else if (/^\/[^/]+$/.test(url)) {
    filePath = path.join(PUBLIC_DIR, url);
  }
  // Everything else -> portfolio/
  else {
    filePath = path.join(PORTFOLIO_DIR, url);
  }
  fs.stat(filePath, (err, stats) => {
    if (!err && stats.isFile()) {
      return sendFile(res, filePath);
    }
    // Fallback to portfolio/ if not found in public/
    if (filePath.startsWith(PUBLIC_DIR)) {
      const portfolioPath = path.join(PORTFOLIO_DIR, url);
      fs.stat(portfolioPath, (err2, stats2) => {
        if (!err2 && stats2.isFile()) {
          return sendFile(res, portfolioPath);
        }
        // SPA fallback: serve index.html (portfolio uses hash-based routes)
        return sendFile(res, path.join(PORTFOLIO_DIR, 'index.html'));
      });
      return;
    }
    // SPA fallback: serve index.html (portfolio uses hash-based routes)
    return sendFile(res, path.join(PORTFOLIO_DIR, 'index.html'));
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
