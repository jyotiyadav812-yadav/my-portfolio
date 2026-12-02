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

export default function handler(req, res) {
  const { path: urlPath } = req.query;
  const segments = Array.isArray(urlPath) ? urlPath : [urlPath || ''];
  const relative = segments.join('/');
  const filePath = path.join(PORTFOLIO_DIR, relative);

  try {
    const stats = fs.statSync(filePath);
    if (stats.isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      res.status(200).send(fs.readFileSync(filePath));
      return;
    }
  } catch (e) {}

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(fs.readFileSync(path.join(PORTFOLIO_DIR, 'index.html')));
}
