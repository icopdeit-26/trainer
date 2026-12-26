#!/usr/bin/env bash
# Uji pemulihan: cadangkan sumber, pulihkan ke database kosong, lalu bandingkan isi, hak akses, RLS, rantai audit, dan berkas terenkripsi.
# Pemakaian: SOURCE_URL=... RESTORE_URL=... APP_RESTORE_URL=... scripts/restore-drill.sh
#   RESTORE_URL      pemilik skema pada database kosong
#   APP_RESTORE_URL  peran aplikasi (rtiatms_app) pada database yang sama, untuk membuktikan RLS dan kunci enkripsi
# FIELD_ENCRYPTION_KEY dibaca dari .env atau lingkungan. Cadangan tanpa kunci ini tidak dapat dibuka.
set -euo pipefail
umask 077
: "${SOURCE_URL:?}" "${RESTORE_URL:?}" "${APP_RESTORE_URL:?}"
cd "$(dirname "$0")/.."
q() { psql "$1" -XAtv ON_ERROR_STOP=1 -c "$2"; }
fail() { echo "GAGAL: $1" >&2; exit 1; }
[ "$SOURCE_URL" != "$RESTORE_URL" ] || fail "sumber dan target tidak boleh sama."
[ "$(q "$RESTORE_URL" "select count(*) from pg_tables where schemaname='public'")" = 0 ] || fail "target pemulihan tidak kosong."
server=$(( $(q "$RESTORE_URL" "show server_version_num") / 10000 )); client=$(pg_dump --version | grep -oE '[0-9]+' | head -1)
[ "$client" -ge "$server" ] || fail "pg_dump versi $client lebih lama dari server versi $server."
dump=$(mktemp); trap 'rm -f "$dump"' EXIT
start=$(date +%s)
pg_dump "$SOURCE_URL" --format=custom --no-owner --file="$dump"
pg_restore --dbname="$RESTORE_URL" --single-transaction --exit-on-error --no-owner "$dump"
same() { [ "$(q "$SOURCE_URL" "$2")" = "$(q "$RESTORE_URL" "$2")" ] || fail "$1 berbeda antara sumber dan hasil pemulihan."; echo "  sama: $1"; }
same "jumlah baris setiap tabel" "select string_agg(tablename || '=' || (xpath('/row/c/text()', query_to_xml(format('select count(*) c from public.%I', tablename), false, true, '')))[1]::text, ',' order by tablename) from pg_tables where schemaname='public'"
same "RLS dan kebijakannya" "select md5(string_agg(tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,''), '|' order by tablename, policyname)) || (select count(*) from pg_class where relnamespace='public'::regnamespace and relrowsecurity) from pg_policies where schemaname='public'"
same "pemicu" "select md5(string_agg(tgrelid::regclass::text||tgname, '|' order by tgrelid::regclass::text, tgname)) from pg_trigger where not tgisinternal"
same "hak akses peran" "select md5(string_agg(grantee||table_name||privilege_type, '|' order by grantee, table_name, privilege_type)) from information_schema.role_table_grants where table_schema='public' and grantee <> 'postgres' and grantee not in (select tableowner from pg_tables where schemaname='public')"
[ -z "$(q "$RESTORE_URL" "select broken_at from verify_audit_chain()")" ] || fail "rantai audit rusak."; echo "  utuh: rantai audit"
[ "$(q "$APP_RESTORE_URL" "select count(*) from trainer_profiles")" = 0 ] || fail "peran aplikasi dapat membaca data trainer tanpa identitas."; echo "  terkunci: RLS menolak pembacaan tanpa identitas"
DATABASE_URL="$APP_RESTORE_URL" NODE_OPTIONS=--conditions=react-server npx --no-install tsx --env-file-if-exists=.env scripts/verify-files.ts || fail "ada berkas yang tidak dapat dibuka."
echo "LULUS dalam $(( $(date +%s) - start )) detik. Ukuran cadangan $(stat -c%s "$dump") byte, SHA-256 $(sha256sum "$dump" | cut -d' ' -f1)"
