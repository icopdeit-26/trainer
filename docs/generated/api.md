# API RTI-ATMS

<!-- Dibuat oleh `npm run docs`. Jangan diubah langsung. -->

Spesifikasi OpenAPI 3.1 tersedia di `/api/v1/openapi.json`. Isinya hanya bentuk permintaan, tanpa data. Semua integrasi mati secara bawaan dan baru menjawab setelah `INTEGRATION_API_SECRET` diisi serta sakelarnya dinyalakan di halaman Integrasi.

## Tanda tangan permintaan

Setiap permintaan membawa `X-RTI-Timestamp` (detik Unix, berlaku 5 menit) dan `X-RTI-Signature` berisi `sha256=` diikuti HMAC-SHA256 atas `<timestamp>.<isi permintaan>`. Kiriman masuk juga membawa `Idempotency-Key`; kunci yang sama dengan isi yang sama tidak diproses dua kali, dan kunci yang sama dengan isi berbeda ditolak.

## POST /api/v1/integrations/cams/schedules

schedules dari cams

| Isi | Tipe | Wajib |
|---|---|---|
| assignmentNo | string | Ya |
| sessions | array | Ya |

## POST /api/v1/integrations/cert/certifications

certifications dari cert

| Isi | Tipe | Wajib |
|---|---|---|
| trainerEmail | string | Ya |
| name | string | Ya |
| number | string | Ya |
| issuedOn | string | Ya |
| validUntil | lihat OpenAPI | Ya |
| verificationUrl | string | Ya |

## POST /api/v1/integrations/rticore/opportunities

opportunities dari rticore

| Isi | Tipe | Wajib |
|---|---|---|
| externalRef | string | Ya |
| clientName | string | Ya |
| industry | string | Ya |
| theme | string | Ya |
| objectives | string | Tidak |
| participants | string | Tidak |
| startsOn | string | Tidak |
| endsOn | string | Tidak |
| location | string | Tidak |
| method | string | Ya |
| durationHours | number | Tidak |

## POST /api/v1/integrations/rtiinstitute/opportunities

opportunities dari rtiinstitute

| Isi | Tipe | Wajib |
|---|---|---|
| externalRef | string | Ya |
| clientName | string | Ya |
| industry | string | Ya |
| theme | string | Ya |
| objectives | string | Tidak |
| participants | string | Tidak |
| startsOn | string | Tidak |
| endsOn | string | Tidak |
| location | string | Tidak |
| method | string | Ya |
| durationHours | number | Tidak |

## POST /api/v1/integrations/trainlive/evaluations

evaluations dari trainlive

| Isi | Tipe | Wajib |
|---|---|---|
| assignmentNo | string | Ya |
| respondents | integer | Ya |
| scores | object | Ya |

## POST /api/v1/integrations/trainlive/schedules

schedules dari trainlive

| Isi | Tipe | Wajib |
|---|---|---|
| assignmentNo | string | Ya |
| sessions | array | Ya |

## GET /api/v1/invoices

Status tagihan trainer, untuk rticore.store

## GET /api/v1/trainers

Trainer yang menyetujui publikasi, untuk rtiinstitute.id

## Alamat internal

| Alamat | Kegunaan | Penjagaan |
|---|---|---|
| GET /api/health | Proses hidup | Publik, tanpa rincian |
| GET /api/ready | Database, migrasi, peran runtime, dan rahasia siap | Publik, hanya ya atau tidak |
| POST /api/internal/jobs | Antrean email dan pemindaian harian | Bearer CRON_SECRET |
| POST /api/pendaftaran | Form registrasi publik, diteruskan ke rtiinstitute.id | Asal halaman, batas percobaan, idempotensi |
| GET /api/files/[id] | Berkas privat | Sesi, izin, dan tautan bertanda tangan 10 menit |
