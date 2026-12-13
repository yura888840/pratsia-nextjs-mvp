#!/usr/bin/env bash
set -euo pipefail

stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p dist "$stage"/{.next,scripts,core/db,drizzle}
cp -a .next/standalone/. "$stage/"
cp -a .next/static "$stage/.next/"
cp -a public "$stage/"
cp scripts/{moderator,migrate-local,backup-local}.mjs "$stage/scripts/"
cp core/db/local.mjs "$stage/core/db/"
cp drizzle/*.sql "$stage/drizzle/"
cp docs/server.md "$stage/README.md"

# Keep the module type expected by Next and expose only runtime commands.
node --input-type=module - "$stage/package.json" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2];
const {name, version, type, engines, scripts} = JSON.parse(readFileSync(file, 'utf8'));
writeFileSync(file, JSON.stringify({
  name, version, type, engines, private: true,
  scripts: {
    start: "node scripts/migrate-local.mjs && node server.js",
    "db:migrate": scripts["db:migrate"],
    "db:backup": scripts["db:backup"],
    moderator: scripts.moderator
  }
}, null, 2) + '\n');
JS

# Next may trace local env files. Never distribute credentials or SQLite data.
if find "$stage" \( -name '.env*' -o -name '*.sqlite*' -o -name '*.db' \) -print -quit | grep -q .; then
  echo 'Refusing to package environment files or databases' >&2
  exit 1
fi
tar -C "$stage" -czf dist/pratsia.tar.gz .
(cd dist && sha256sum pratsia.tar.gz > pratsia.tar.gz.sha256)
