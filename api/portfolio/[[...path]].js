import fs from 'fs';
import path from 'path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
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

const PORTFOLIO_DIR = path.join(process.cwd(), 'portfolio');
const PUBLIC_DIR = path.join(process.cwd(), 'public');

function tryServe(res, filePath) {
  try {
    const stats = fs.statSync(filePath);
    if (stats.isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      res.status(200).send(fs.readFileSync(filePath));
      return true;
    }
  } catch (e) {}
  return false;
}

export default function handler(req, res) {
  const { path: urlPath } = req.query;
  const segments = Array.isArray(urlPath) ? urlPath : [urlPath || ''];
  const relative = segments.join('/');

  // For single-segment root-level paths, check public/ first (e.g., verification files)
  if (segments.length === 1) {
    if (tryServe(res, path.join(PUBLIC_DIR, relative))) return;
  }

  // Otherwise serve from portfolio/
  if (tryServe(res, path.join(PORTFOLIO_DIR, relative))) return;

  // SPA fallback: serve index.html (portfolio uses hash-based routes)
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(fs.readFileSync(path.join(PORTFOLIO_DIR, 'index.html')));
}
