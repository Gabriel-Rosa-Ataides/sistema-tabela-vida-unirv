#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/backend"
export PGHOST="${PGHOST:-127.0.0.1}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-admin}"
export PGDATABASE="${PGDATABASE:-tabela_vida}"
: "${PGPASSWORD:?Defina PGPASSWORD no ambiente antes de iniciar}"
npm run start:dev
