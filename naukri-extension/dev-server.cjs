/*
 * paperclip dev auto-reload server (no dependencies).
 * Run:  npm run dev   (watches naukri-extension, serves a changing reload token)
 * The extension's background worker polls http://127.0.0.1:35729/reload-token
 * and calls chrome.runtime.reload() when it changes. Dev only; harmless in prod.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = 35729;
const HOST = '127.0.0.1';
let token = Date.now();

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.url && req.url.startsWith('/reload-token')) {
    res.setHeader('Content-Type', 'text/plain');
    res.end(String(token));
    return;
  }
  res.statusCode = 404;
  res.end('');
});

server.listen(PORT, HOST, () => {
  console.log(`paperclip dev-reload listening on http://${HOST}:${PORT}`);
  console.log(`watching ${ROOT}`);
});

let timer = null;
function bump(changedPath) {
  clearTimeout(timer);
  timer = setTimeout(() => { token = Date.now(); console.log('change → reload', changedPath || ''); }, 120);
}

try {
  fs.watch(ROOT, { recursive: true }, (_event, filename) => {
    if (!filename) return;
    const f = String(filename);
    if (f.includes('.git') || f.includes('node_modules') || f.endsWith('.DS_Store')) return;
    bump(f);
  });
} catch (e) {
  console.error('fs.watch failed:', e.message);
}
