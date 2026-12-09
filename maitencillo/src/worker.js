// API de reservas de la casa de Maitencillo. Los datos viven en D1 (una fila por reserva).
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const FECHA = /^\d{4}-\d\d-\d\d$/;
const texto = (v, max) => String(v ?? '').trim().slice(0, max);
const monto = v => Math.max(0, Math.min(1e9, Math.round(Number(v) || 0)));

let lista;
async function leer(db) {
  // Si la creación falla una vez, se reintenta en el siguiente pedido en vez de quedar fallando para siempre.
  lista ??= db.exec('CREATE TABLE IF NOT EXISTS reservas (id TEXT PRIMARY KEY, data TEXT NOT NULL)')
    .catch(e => { lista = undefined; throw e; });
  await lista;
  const { results } = await db.prepare('SELECT id, data FROM reservas').all();
  return results.map(r => ({ ...JSON.parse(r.data), id: r.id }));
}

function limpiar(b) {
  if (!b || typeof b !== 'object') return null;
  const r = {
    tipo: b.tipo === 'arriendo' ? 'arriendo' : 'familia',
    nombre: texto(b.nombre, 60),
    personas: Math.max(1, Math.min(30, Math.round(Number(b.personas) || 1))),
    desde: texto(b.desde, 10), hasta: texto(b.hasta, 10),
    total: monto(b.total), aseo: monto(b.aseo), abono: monto(b.abono), noche: monto(b.noche), aporte: monto(b.aporte),
    por: texto(b.por, 40), pagado: b.pagado === true, notas: texto(b.notas, 400),
    creado: texto(b.creado, 30) || new Date().toISOString(),
  };
  if (!r.nombre || !FECHA.test(r.desde) || !FECHA.test(r.hasta) || r.hasta <= r.desde) return null;
  if (r.tipo === 'arriendo') {
    r.aporte = 0;
    if (r.noche > 0) r.total = Math.round((Date.parse(r.hasta) - Date.parse(r.desde)) / 864e5) * r.noche + r.aseo;
  } else {
    // Familia: un aporte por estadía más el aseo (ambos editables).
    r.noche = 0; r.por = '';
    r.total = r.aporte + r.aseo;
  }
  r.abono = Math.min(r.abono, r.total);
  if (r.total === 0) { r.abono = 0; r.pagado = false; }
  return r;
}

export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/api\/reservas(?:\/([A-Za-z0-9_-]{1,60}))?$/);
    if (!m) return json({ error: 'No existe.' }, 404);
    const id = m[1];
    try {
      const todas = await leer(env.DB);
      if (req.method === 'GET' && !id) return json(todas);
      if (req.method === 'PUT' && id) {
        const r = limpiar(await req.json().catch(() => null));
        if (!r) return json({ error: 'Faltan datos de la reserva.' }, 400);
        const choque = todas.find(x => x.id !== id && r.desde < x.hasta && r.hasta > x.desde);
        if (choque) return json({ error: `Esas fechas se cruzan con la reserva de ${choque.nombre}.` }, 409);
        await env.DB.prepare('INSERT INTO reservas (id, data) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET data = ?2')
          .bind(id, JSON.stringify(r)).run();
        return json(await leer(env.DB));
      }
      if (req.method === 'PATCH' && id) {
        // Cambios rápidos de pago (abono y pagado) sin tocar el resto de la reserva.
        const actual = todas.find(x => x.id === id);
        if (!actual) return json({ error: 'Esa reserva ya no existe.' }, 404);
        const p = (await req.json().catch(() => null)) || {};
        const { id: _omit, ...r } = actual;
        if ('abono' in p) r.abono = Math.min(monto(p.abono), r.total || 0);
        if ('pagado' in p) r.pagado = p.pagado === true && (r.total || 0) > 0;
        await env.DB.prepare('UPDATE reservas SET data = ?2 WHERE id = ?1').bind(id, JSON.stringify(r)).run();
        return json(await leer(env.DB));
      }
      if (req.method === 'DELETE' && id) {
        await env.DB.prepare('DELETE FROM reservas WHERE id = ?1').bind(id).run();
        return json(await leer(env.DB));
      }
      return json({ error: 'No permitido.' }, 405);
    } catch (e) {
      return json({ error: 'No se pudo completar. Inténtalo de nuevo.' }, 500);
    }
  },
};
