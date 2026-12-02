// Envuelve index.html (el mismo archivo del prototipo) en un documento completo dentro de public/.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const page = readFileSync(new URL('index.html', here), 'utf8');
mkdirSync(new URL('public/', here), { recursive: true });
writeFileSync(new URL('public/index.html', here),
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">` +
  `<style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style><script>window.MAITENCILLO_API=true</script></head><body>\n${page}</body></html>\n`);
