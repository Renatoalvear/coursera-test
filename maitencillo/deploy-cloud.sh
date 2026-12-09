#!/usr/bin/env bash
# Publica Maitencillo desde una sesión cloud de Claude (el token de Cloudflare lo inyecta el proxy).
set -e
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --silent
node build.mjs
CLOUDFLARE_API_TOKEN=proxy-injected npx wrangler deploy -c cloud/wrangler.jsonc
CLOUDFLARE_API_TOKEN=proxy-injected npx wrangler d1 execute casa-maitencillo --remote --command "SELECT count(*) AS reservas FROM reservas"
