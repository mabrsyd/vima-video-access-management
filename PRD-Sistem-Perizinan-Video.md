# PRD: Sistem Perizinan Menonton Video

*Versi 1.0, untuk dieksekusi oleh AI agent. Stack: Express + Next.js + MySQL.*

## 1. Ringkasan

Platform web tempat **admin** mengelola customer dan video (upload file), lalu memberi **izin menonton berbatas waktu** kepada **customer** yang mengajukan permintaan. Setelah waktu habis, video tidak bisa diputar dan customer bisa mengajukan ulang.

**Tujuan:** memenuhi seluruh ketentuan tes Mediatama dengan kualitas production-grade: aman, rapi, mudah dijalankan penilai, dan terdokumentasi.

**Bukan tujuan (out of scope):** pembayaran, transcoding/HLS, multi-bahasa, notifikasi email, registrasi publik (customer dibuat admin), DRM.

## 2. Peran dan Hak Akses

| Aksi | Admin | Customer |
|---|---|---|
| Login/logout | Ya | Ya |
| CRUD customer | Ya | Tidak |
| CRUD video (upload file) | Ya | Tidak |
| Lihat katalog video | Semua | Hanya video published |
| Ajukan akses video | Tidak | Ya |
| Setujui/tolak/cabut akses | Ya | Tidak |
| Menonton video | Pratinjau | Hanya jika punya grant aktif |
| Lihat riwayat | Semua | Milik sendiri |

## 3. Keputusan Teknis (Best Practice)

| Area | Keputusan | Alasan |
|---|---|---|
| Backend | Node 20 LTS, Express 4, **TypeScript** | Type-safety, mudah dirawat agent |
| ORM/Migrasi | **Prisma** + MySQL 8. Ekspor juga `database/schema.sql` dan `seed.sql` | Migrasi terversi; penilai tetap bisa import SQL |
| Validasi | **Zod** di semua input | Satu sumber kebenaran skema |
| Auth | JWT di **httpOnly cookie** (`SameSite=Lax`, `Secure` di production), expire 8 jam | Tag `<video>` tidak bisa kirim header Authorization; aman dari XSS |
| Password | **argon2** (atau bcrypt cost 12) | Standar modern |
| Upload | **multer** disk storage, nama file acak (UUID), validasi MIME + ekstensi, batas ukuran | Cegah path traversal dan file berbahaya |
| Keamanan HTTP | `helmet`, `cors` (whitelist), `express-rate-limit` (login 5/menit/IP) | Hardening dasar |
| Frontend | **Next.js 14+ (App Router)**, TypeScript, Tailwind, `react-hook-form` + Zod | Konsisten dengan backend |
| Same-origin | Next.js `rewrites` meneruskan `/api/*` ke Express | Cookie same-origin, bebas masalah CORS |
| Waktu | Simpan **UTC**, tampilkan di zona waktu browser (default Asia/Jakarta) | Hindari bug timezone |
| Logging | `pino` (JSON) + request id | Mudah debug |
| Dev env | **Docker Compose** (mysql, backend, frontend) + opsi jalan manual | Penilai cukup `docker compose up` |
| Kualitas | ESLint, Prettier, Vitest + Supertest | Bukti kualitas |

## 4. Struktur Repo

```
/backend
  /src
    /config        env.ts (validasi env dengan Zod)
    /middleware    auth.ts, role.ts, error.ts, upload.ts, rateLimit.ts
    /modules
      /auth  /customers  /videos  /requests  /grants  /stream  /logs
        (tiap modul: routes, controller, service, schema)
    /lib           prisma.ts, logger.ts, errors.ts
    app.ts, server.ts
  /prisma          schema.prisma, migrations, seed.ts
  /uploads         (di luar public, di-gitignore, simpan .gitkeep)
  /tests
/frontend
  /app             (auth)/login, admin/*, customer/*
  /components, /lib/api.ts, middleware.ts
/database          schema.sql, seed.sql  (hasil ekspor)
docker-compose.yml
.env.example (root, backend, frontend)
README.md
```

Pola backend: **route -> controller -> service -> prisma**. Controller tipis, logika bisnis di service.

## 5. Skema Database (6 tabel)

```sql
CREATE TABLE users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','customer') NOT NULL DEFAULT 'customer',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  deleted_at    DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE videos (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title         VARCHAR(150) NOT NULL,
  description   TEXT NULL,
  file_name     VARCHAR(255) NOT NULL,   -- nama acak di disk
  original_name VARCHAR(255) NOT NULL,
  mime_type     VARCHAR(50)  NOT NULL,
  size_bytes    BIGINT UNSIGNED NOT NULL,
  duration_sec  INT UNSIGNED NULL,
  status        ENUM('draft','published') NOT NULL DEFAULT 'published',
  created_by    BIGINT UNSIGNED NOT NULL,
  deleted_at    DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE access_requests (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT UNSIGNED NOT NULL,
  video_id     BIGINT UNSIGNED NOT NULL,
  status       ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  note         VARCHAR(255) NULL,         -- alasan dari customer
  admin_note   VARCHAR(255) NULL,         -- catatan admin
  decided_by   BIGINT UNSIGNED NULL,
  decided_at   DATETIME NULL,
  pending_flag TINYINT GENERATED ALWAYS AS (IF(status = 'pending', 1, NULL)) STORED,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_one_pending (user_id, video_id, pending_flag),
  KEY idx_status (status),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (video_id) REFERENCES videos(id),
  FOREIGN KEY (decided_by) REFERENCES users(id)
);

CREATE TABLE access_grants (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id  BIGINT UNSIGNED NOT NULL UNIQUE,
  user_id     BIGINT UNSIGNED NOT NULL,
  video_id    BIGINT UNSIGNED NOT NULL,
  starts_at   DATETIME NOT NULL,
  expires_at  DATETIME NOT NULL,
  revoked_at  DATETIME NULL,
  revoked_by  BIGINT UNSIGNED NULL,
  created_by  BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_lookup (user_id, video_id, expires_at),
  FOREIGN KEY (request_id) REFERENCES access_requests(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (video_id) REFERENCES videos(id)
);

CREATE TABLE watch_logs (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grant_id   BIGINT UNSIGNED NULL,
  user_id    BIGINT UNSIGNED NOT NULL,
  video_id   BIGINT UNSIGNED NOT NULL,
  event      ENUM('start','denied') NOT NULL,
  ip         VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_video (user_id, video_id)
);

CREATE TABLE audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id    BIGINT UNSIGNED NULL,
  action      VARCHAR(50) NOT NULL,   -- mis. request.approve, video.delete
  entity_type VARCHAR(30) NOT NULL,
  entity_id   BIGINT UNSIGNED NULL,
  meta        JSON NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**Catatan desain:**
- Request (niat) dan grant (izin bertenggat) **dipisah**. Akses ulang = request baru, riwayat tetap utuh.
- Status "expired" **tidak disimpan**; dihitung dari `expires_at < UTC_TIMESTAMP()`, jadi tidak perlu cron.
- Unique index `uq_one_pending` mencegah request pending ganda di level database (aman dari race condition).
- Soft delete (`deleted_at`) untuk users dan videos agar riwayat tidak rusak.

## 6. Aturan Bisnis

1. Hanya admin yang membuat customer. Customer tidak bisa register sendiri. Email unik.
2. Customer **tidak bisa** mengajukan akses jika: (a) sudah ada request `pending` untuk video itu, (b) masih punya grant aktif (`starts_at <= now < expires_at` dan `revoked_at IS NULL`), atau (c) video bukan `published`/sudah dihapus. Balas `409 Conflict`.
3. Customer boleh membatalkan request miliknya selama `pending` (status `cancelled`).
4. **Approve** (admin) menerima salah satu: `duration_minutes` (preset 60, 1440, 10080, atau custom 1..43200) **atau** `expires_at` eksplisit (harus di masa depan, maksimal 30 hari). `starts_at` default = sekarang. Approve dijalankan dalam **satu transaksi**: kunci baris request (`SELECT ... FOR UPDATE`), pastikan masih `pending`, update status, buat grant, tulis audit log.
5. **Reject** dengan `admin_note` opsional. Request yang sudah diputuskan tidak bisa diubah (`409`).
6. **Revoke** (admin) mengisi `revoked_at`; akses langsung mati.
7. Setelah grant kedaluwarsa atau dicabut, customer bisa membuat request baru.
8. Menonton valid hanya jika grant aktif pada **setiap** permintaan stream, sehingga akses terputus saat waktu habis walau halaman masih terbuka.
9. Customer dinonaktifkan (`is_active=0`) atau di-soft-delete: login ditolak, grant aktif tidak lagi berlaku.
10. Video dihapus (soft delete): request pending otomatis `rejected` dengan catatan sistem; grant aktif tidak berlaku lagi.
11. Setiap aksi admin penting menulis `audit_logs`.

## 7. Spesifikasi API

Base path `/api`. Sukses: `{ "data": ..., "meta": { page, limit, total } }`. Error seragam:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [ { "field": "email", "message": "..." } ] } }
```

Status: 400 validasi, 401 belum login, 403 role/akses salah, 404, 409 konflik aturan bisnis, 413 file terlalu besar, 415 tipe file salah, 429 rate limit.

**Auth**
- `POST /auth/login` {email, password}: set cookie, balas profil
- `POST /auth/logout`
- `GET /auth/me`

**Customer (admin)**
- `GET /customers?search=&page=&limit=`
- `POST /customers` {name, email, password}
- `GET /customers/:id`
- `PATCH /customers/:id` {name?, email?, password?, is_active?}
- `DELETE /customers/:id` (soft delete)

**Video**
- `GET /videos?search=&page=&limit=` (admin: semua; customer: published saja + `access_state`)
- `POST /videos` (admin, `multipart/form-data`: title, description, status, file)
- `GET /videos/:id`
- `PATCH /videos/:id` (admin; file opsional untuk mengganti)
- `DELETE /videos/:id` (admin, soft delete)

`access_state` untuk customer: `none` | `pending` | `active` (sertakan `expires_at`) | `expired` | `rejected`.

**Request akses**
- `POST /requests` (customer) {video_id, note?}
- `GET /requests?status=&page=` (admin: semua; customer: miliknya)
- `PATCH /requests/:id/approve` (admin) {duration_minutes | expires_at}
- `PATCH /requests/:id/reject` (admin) {admin_note?}
- `PATCH /requests/:id/cancel` (customer)

**Grant**
- `GET /grants?status=active|expired|revoked` (admin) dan `GET /me/grants` (customer)
- `PATCH /grants/:id/revoke` (admin)
- `PATCH /grants/:id/extend` (admin, opsional) {duration_minutes}

**Stream**
- `GET /stream/:videoId` (customer dengan grant aktif, atau admin)

**Lainnya**
- `GET /admin/stats`, `GET /admin/audit-logs`, `GET /admin/watch-logs` (opsional)
- `GET /health`

## 8. Streaming dan Keamanan Video

- File disimpan di `backend/uploads/` (di luar folder public Next.js, tidak di-serve statis).
- `GET /stream/:videoId`: verifikasi cookie JWT, ambil video, cek grant aktif (kecuali admin). Jika gagal, tulis `watch_logs` event `denied` dan balas 403 dengan kode `ACCESS_EXPIRED` atau `ACCESS_DENIED`.
- Dukung **HTTP Range**: parse `Range`, balas `206 Partial Content` dengan `Content-Range`, `Accept-Ranges: bytes`, `Content-Type` sesuai, gunakan `fs.createReadStream(path, {start, end})`. Range tidak valid: `416`.
- Header: `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`.
- `watch_logs` event `start` hanya ditulis pada request tanpa `Range` atau `bytes=0-` (hindari spam log).
- Upload: tipe diizinkan `video/mp4` dan `video/webm`, verifikasi ekstensi + MIME, ukuran maksimum dari env `MAX_UPLOAD_MB` (default 500). Hapus file sisa jika transaksi DB gagal.
- Jangan pakai nama asli file sebagai path.
- README harus jujur: tanpa DRM, pengguna yang punya akses secara teknis tetap bisa merekam layar. Mitigasi hanya di level akses dan audit.

## 9. Spesifikasi Frontend

Guard route lewat `middleware.ts` Next.js (cek cookie + role via `/auth/me`). UI Bahasa Indonesia, responsif, state loading/empty/error di setiap halaman, tombol dinonaktifkan saat submit.

**Publik:** `/login`

**Admin** (`/admin/...`)
- `dashboard`: kartu statistik + request pending terbaru
- `customers`: tabel (cari, paginasi), form tambah/ubah, konfirmasi hapus, toggle aktif
- `videos`: tabel, form upload dengan **progress bar**, pratinjau pemutar, ubah/hapus
- `requests`: tab Pending/Disetujui/Ditolak; dialog **Setujui** (preset durasi + custom tanggal-jam), dialog Tolak (catatan)
- `grants`: daftar akses aktif/kedaluwarsa, tombol Cabut/Perpanjang
- `logs` (opsional): audit dan riwayat tonton

**Customer** (`/customer/...`)
- `videos`: grid katalog; tombol dinamis sesuai `access_state`:
  - none: **Minta Akses**
  - pending: **Menunggu Persetujuan** (disabled, bisa dibatalkan)
  - active: **Tonton** + sisa waktu
  - expired/rejected: **Minta Akses Ulang**
- `watch/[id]`: `<video controls>` dengan `src=/api/stream/:id`, **countdown sisa waktu**; saat habis atau stream balas 403, pemutar berhenti dan muncul panel "Akses berakhir" + tombol minta ulang
- `requests`: riwayat permintaan saya + status

## 10. Persyaratan Non-Fungsional

- **Keamanan:** OWASP dasar: query terparameter (Prisma), hash password, rate limit login, cookie httpOnly, validasi input, otorisasi di server pada **setiap** endpoint, cek kepemilikan resource (customer hanya melihat data miliknya).
- **CSRF:** tolak request mutasi jika header `Origin` tidak cocok whitelist (cookie `SameSite=Lax`).
- **Performa:** paginasi semua list (default 10, maks 100), index sesuai skema, streaming tanpa memuat file ke memori.
- **Reliabilitas:** error handler global, tanpa stack trace di production, graceful shutdown.
- **Konfigurasi:** semua lewat env, divalidasi saat start; sediakan `.env.example`.
- **Aksesibilitas:** label form, kontras cukup, fokus keyboard.

## 11. Seed Data

- Admin: `admin@mediatama.test` / `Admin#12345`
- Customer: `customer1@mediatama.test`, `customer2@mediatama.test` / `Customer#12345`
- 2 video contoh kecil (atau instruksi README untuk upload), plus contoh request pending serta grant aktif/kedaluwarsa agar semua status UI bisa langsung dicoba.
- Password demo wajib ditandai di README sebagai **khusus demo**.

## 12. Pengujian

Backend (Vitest + Supertest) minimal mencakup:
1. Login benar/salah, rate limit.
2. Customer ditolak (403) di endpoint admin.
3. Request ganda (pending): 409; request saat grant aktif: 409.
4. Approve membuat grant dalam transaksi; approve dua kali: 409.
5. Stream: tanpa grant 403; grant aktif 200/206; setelah `expires_at` 403; Range valid 206; Range salah 416.
6. Revoke langsung memutus stream.
7. Upload tipe salah 415, terlalu besar 413.

Frontend: cek manual sesuai Acceptance Criteria; Playwright untuk 1 alur utama (opsional, nilai tambah).

## 13. Rencana Eksekusi untuk Agent

Kerjakan berurutan; commit per tahap (Conventional Commits). Jangan lanjut jika tahap sebelumnya belum lulus cek.

| Tahap | Pekerjaan | Cek selesai |
|---|---|---|
| 0 | Init repo, TypeScript, ESLint/Prettier, Docker Compose MySQL, `.env.example`, validasi env | MySQL sehat via compose |
| 1 | Prisma schema + migrasi + seed; ekspor `database/schema.sql` & `seed.sql` | Import SQL ke DB kosong berhasil |
| 2 | Express app, error handler, logger, helmet/cors, `/health` | Health 200 |
| 3 | Auth (login/logout/me), `requireAuth`, `requireRole`, rate limit | Tes auth lulus |
| 4 | CRUD customer | Tes + manual |
| 5 | CRUD video + upload multer | Upload mp4 tersimpan, tipe salah ditolak |
| 6 | Request, approve/reject/cancel (transaksi), grants, revoke | Tes aturan bisnis lulus |
| 7 | Stream + Range + watch_logs | Seek berfungsi, expired 403 |
| 8 | Frontend: auth, layout, guard | Redirect per role benar |
| 9 | Frontend admin | Semua alur admin jalan |
| 10 | Frontend customer + countdown + minta ulang | Alur end-to-end jalan |
| 11 | Audit log, stats, polishing UI, empty/error state | Checklist UI lengkap |
| 12 | README, ekspor SQL final, cek instalasi dari nol | Penilai bisa jalan <10 menit |

## 14. Acceptance Criteria (Alur Tes Mediatama)

1. Admin login, membuat customer A dan mengunggah video X (file, bukan URL).
2. Customer A login, melihat video X, menekan **Minta Akses**: status Pending; menekan lagi tidak bisa.
3. Admin melihat request, menyetujui dengan durasi 2 menit.
4. Customer A menonton video X, ada countdown, seek berfungsi.
5. URL `/api/stream/X` dibuka di tab tanpa login: 401.
6. Customer B (tanpa grant) membuka URL stream: 403.
7. Setelah 2 menit: stream gagal 403, UI menampilkan "Akses berakhir" dan tombol **Minta Akses Ulang**.
8. Customer A minta ulang, request baru Pending, admin menyetujui, bisa menonton lagi.
9. Admin mencabut grant aktif: pemutaran terputus.
10. Admin dapat Update dan Delete customer dan video; customer tidak bisa membuka halaman/endpoint admin.

## 15. Deliverables dan Definition of Done

- Repo GitHub, commit history rapi, `.gitignore` (node_modules, uploads, .env).
- `database/schema.sql` + `seed.sql` yang bisa di-import langsung, plus migrasi Prisma.
- **README.md**: gambaran sistem, alur singkat, prasyarat, langkah `docker compose up` **dan** langkah manual, akun demo, daftar endpoint, keputusan teknis, keterbatasan, asumsi.
- Semua tes lulus, lint bersih, tidak ada secret di repo.
- Seluruh Acceptance Criteria terpenuhi.

## 16. Instruksi Khusus untuk Agent

- Jika ada ambiguitas, pilih opsi paling aman dan **catat asumsi** di README bagian "Asumsi".
- Jangan menambah fitur di luar dokumen ini sebelum Acceptance Criteria selesai.
- Jangan menyimpan video di folder `public`, dan jangan memakai link URL eksternal sebagai sumber video.
- Setiap endpoint wajib: validasi Zod, cek role, cek kepemilikan, format error seragam.
- Waktu selalu UTC di database dan API (ISO 8601); konversi hanya di UI.
