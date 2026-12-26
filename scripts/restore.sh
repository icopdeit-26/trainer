#!/usr/bin/env bash
# Memulihkan satu berkas cadangan ke database kosong. Pemakaian: RESTORE_URL=... scripts/restore.sh rtiatms-TANGGAL.dump
# pg_dump versi 17 ke atas menulis pengaturan transaction_timeout yang tidak dikenal server versi 16, jadi baris itu dibuang.
set -euo pipefail
: "${RESTORE_URL:?}" "${1:?Sebutkan berkas cadangan.}"
[ "$(psql "$RESTORE_URL" -XAtc "select count(*) from pg_tables where schemaname='public'")" = 0 ] || { echo "GAGAL: target pemulihan tidak kosong." >&2; exit 1; }
pg_restore --no-owner --file=- "$1" | sed '/^SET transaction_timeout = /d' | psql "$RESTORE_URL" -Xq --single-transaction -v ON_ERROR_STOP=1 >/dev/null
