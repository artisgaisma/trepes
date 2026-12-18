'use strict';const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname);
const port = Number(process.env.PORT || process.argv[2] || 8765);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
  '.wasm': 'application/wasm',
};

http
  .createServer((req, res) => {
    try {
      let u = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
      if (!u) u = 'index.html';
      const f = path.resolve(root, u);
      if (f !== root && !f.startsWith(root + path.sep)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      fs.readFile(f, (err, data) => {
        if (err) {
          res.writeHead(404);
          return res.end('Not found');
        }
        res.writeHead(200, {
          'Content-Type': types[path.extname(f).toLowerCase()] || 'application/octet-stream',
        });
        res.end(data);
      });
    } catch {
      res.writeHead(500);
      res.end('Error');
    }
  })
  .listen(port, '127.0.0.1', () => {
    console.log(`Serving ${root} at http://127.0.0.1:${port}/`);
  });
