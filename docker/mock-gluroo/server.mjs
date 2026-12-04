// Mock del provider glicemico Gluroo, usato SOLO in sviluppo/test.
// Nessuna dipendenza esterna: gira con `node server.mjs`.
//
// Contratto (coerente con il client in apps/api/src/services/gluroo):
//   GET /api/v1/entries/sgv.json?count=N -> [{ sgv, date, direction }]
// dove `sgv` e' la glicemia in mg/dL e `date` e' un timestamp epoch in ms.

import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4000);

// Genera una lettura verosimile oscillando attorno a un valore base.
const BASE = 130;
const DIRECTIONS = ['Flat', 'FortyFiveUp', 'SingleUp', 'FortyFiveDown', 'SingleDown'];

function reading(minutesAgo) {
  const wave = Math.sin(minutesAgo / 40) * 45;
  const noise = (Math.random() - 0.5) * 12;
  const sgv = Math.round(BASE + wave + noise);
  return {
    sgv,
    date: Date.now() - minutesAgo * 60_000,
    direction: DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)],
  };
}

// Una lettura ogni 5 minuti per le ultime 24 ore.
function history(count) {
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) out.push(reading(i * 5));
  return out;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (
    url.pathname === '/api/v1/entries/sgv.json' ||
    url.pathname === '/api/v1/entries.json' ||
    url.pathname === '/entries'
  ) {
    const count = Math.min(Number(url.searchParams.get('count') ?? 288) || 288, 2016);
    res.writeHead(200);
    res.end(JSON.stringify(history(count)));
    return;
  }

  if (url.pathname === '/latest') {
    res.writeHead(200);
    res.end(JSON.stringify(reading(1)));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'not_found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[mock-gluroo] in ascolto su :${PORT}`);
});
