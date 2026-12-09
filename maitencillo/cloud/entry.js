// Entrada para publicar desde sesiones cloud (sin subir assets aparte).
import worker from '../src/worker.js';
import html from '../public/index.html';
export default {
  fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname.startsWith('/api/')) return worker.fetch(req, env, ctx);
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  },
};
