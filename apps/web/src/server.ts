#!/usr/bin/env node
import { createServer, type Server } from 'node:http';
import { renderDashboardHtml } from './ui.js';

export function createWebServer(apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'): Server {
  const html = renderDashboardHtml(apiBaseUrl);
  return createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, service: 'orbit-trust-web' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  const port = Number(process.env.WEB_PORT || '3000');
  const server = createWebServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`ORBIT TRUST Web Console listening on http://localhost:${port}`);
  });
}
