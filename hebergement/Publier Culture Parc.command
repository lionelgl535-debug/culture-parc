#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
export WRANGLER_SEND_METRICS=false
export NO_COLOR=1
cli="../mfoa/node_modules/wrangler/bin/wrangler.js"
if [[ ! -f "$cli" ]]; then cli="../../mfoa/node_modules/wrangler/bin/wrangler.js"; fi
if [[ ! -f "$cli" ]] || ! command -v node >/dev/null; then
  echo "Installez Node.js et les dépendances du dossier mfoa (npm ci) avant de relancer."
  exit 1
fi
function culture_pages_cli() { node "$cli" "$@"; }
project="culture-parc-yano"
echo "Culture Parc Mfoa — Publication sur Cloudflare Pages"
echo "Sélectionnez un compte Cloudflare Free. Ce script ne souscrit à aucune option payante."
if ! culture_pages_cli whoami --json >/dev/null 2>&1; then
  echo "Validez l’accès dans le navigateur, puis revenez ici."
  culture_pages_cli login --scopes account:read user:read pages:write
fi
mkdir -p .wrangler
record=".wrangler/culture-parc-url"
if [[ ! -s "$record" ]]; then
  culture_pages_cli pages project create "$project" --production-branch main --compatibility-date 2026-05-15 | tee .wrangler/culture-parc-creation.log
  grep -Eo 'https://[a-z0-9-]+\.pages\.dev' .wrangler/culture-parc-creation.log | head -1 > "$record"
fi
site=$(cat "$record")
[[ "$site" == https://culture-parc-yano*.pages.dev ]] || exit 1
culture_pages_cli pages deploy pages --project-name "$project" --branch main --commit-dirty=true
echo "Vérification des pages publiées…"
for suffix in / /programme /connexion; do
  curl --fail --silent --show-error --retry 5 --retry-all-errors --retry-delay 3 --max-time 12 "$site$suffix" --output /dev/null
done
echo "Billetterie  $site/"
echo "Administration  $site/connexion"
open "$site/"
