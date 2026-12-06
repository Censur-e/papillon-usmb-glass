import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function adeProxyPlugin(): Plugin {
  return {
    name: 'ade-ics-proxy',
    configureServer(server) {
      server.middlewares.use('/api/fetch-ics', async (req, res) => {
        try {
          const reqUrl = new URL(req.url ?? '', 'http://localhost');
          const target = reqUrl.searchParams.get('url');
          if (!target) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Paramètre url manquant' }));
            return;
          }
          const parsed = new URL(target);
          if (!['http:', 'https:'].includes(parsed.protocol)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Protocole invalide' }));
            return;
          }
          const upstream = await fetch(parsed.toString(), {
            headers: {
              'User-Agent': 'USMB-Papillon-Glass/1.0',
              Accept: 'text/calendar, text/xml, application/rss+xml, */*',
            },
          });
          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.end(`Erreur ADE (${upstream.status})`);
            return;
          }
          const body = await upstream.text();
          res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(body);
        } catch (err) {
          res.statusCode = 502;
          res.end(err instanceof Error ? err.message : 'Erreur proxy ADE');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), adeProxyPlugin()],
});
