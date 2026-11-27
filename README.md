# VIMA - Video Access Management System

[![Technical Test](https://img.shields.io/badge/Mediatama-Technical%20Test-indigo.svg)](https://mediatama.co.id)
[![Node](https://img.shields.io/badge/Node.js-20%20LTS-green.svg)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.21-black.svg)](https://expressjs.com)
[![Next.js](https://img.shields.io/badge/Next.js-14%20App%20Router-black.svg)](https://nextjs.org)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-blue.svg)](https://mysql.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-darkblue.svg)](https://prisma.io)
[![Vitest](https://img.shields.io/badge/Vitest-3.0%20(33%20tests%20passed)-emerald.svg)](https://vitest.dev)

> **VIMA (Video Access Management System)** adalah aplikasi web manajemen izin menonton video private berbatas waktu (*time-limited video viewing permissions*) dengan alur persetujuan admin (*admin approval*) dan permohonan akses customer (*customer access requests*). Dibuat untuk memenuhi seluruh kriteria **Technical Test Web Developer PT Mediatama Kreasi Informatika**.

---

## 📑 Daftar Isi

- [1. Gambaran Umum & Fitur Utama](#1-gambaran-umum--fitur-utama)
- [2. Arsitektur & Teknologi](#2-arsitektur--teknologi)
- [3. Struktur Proyek](#3-struktur-proyek)
- [4. Skema Database (6 Tabel)](#4-skema-database-6-tabel)
- [5. Akun Demo untuk Pengujian](#5-akun-demo-untuk-pengujian)
- [6. Panduan Instalasi & Menjalankan](#6-panduan-instalasi--menjalankan)
  - [Opsi A: Menggunakan Docker Compose (Direkomendasikan)](#opsi-a-menggunakan-docker-compose-direkomendasikan)
  - [Opsi B: Instalasi Manual (Lokal)](#opsi-b-instalasi-manual-lokal)
- [7. Dokumentasi REST API](#7-dokumentasi-rest-api)
- [8. Alur Pengujian & Acceptance Criteria](#8-alur-pengujian--acceptance-criteria)
- [9. Pengujian Otomatis (Testing)](#9-pengujian-otomatis-testing)
- [10. Aspek Keamanan & Batasan Teknis](#10-aspek-keamanan--batasan-teknis)

---

## 1. Gambaran Umum & Fitur Utama

Sistem VIMA mengimplementasikan mekanisme perizinan video private tanpa insert link YouTube/URL eksternal, di mana seluruh video diunggah sebagai file fisik (MP4/WebM) dan disimpan secara aman di luar folder publik server.

### Fitur Administrator:
1. **Autentikasi & Otorisasi Ketat:** Login khusus admin berbasis JWT dalam `httpOnly` cookie dengan rate-limiting.
2. **CRUD Manajemen Customer:** Admin membuat akun customer (nama, email, password), mengaktifkan/menonaktifkan, dan menghapus secara soft-delete. Registrasi publik sengaja dinonaktifkan sesuai spesifikasi soal.
3. **CRUD Manajemen Video (Upload File):** Upload file fisik video (.mp4 & .webm), validasi MIME type, validasi ekstensi, batas ukuran (500 MB), penamaan UUID acak, dan pratinjau pemutar video.
4. **Persetujuan Akses Berbatas Waktu:** Admin meninjau permintaan akses, memilih preset durasi (contoh: **2 Menit** untuk simulasi tes Mediatama, 1 Jam, 24 Jam, 7 Hari, atau kustom tanggal/jam) dalam satu database transaction atomic.
5. **Manajemen Izin (Grants):** Admin dapat memantau masa aktif seluruh grant, memperpanjang durasi, atau mencabut (*revoke*) akses sewaktu-waktu yang langsung memutus streaming seketika.
6. **Audit & Watch Log:** Pencatatan otomatis setiap aksi administratif dan histori pemutaran video (`start` & `denied`) lengkap dengan IP dan User Agent.

### Fitur Customer:
1. **Katalog Video Responsif:** Menampilkan seluruh video yang berstatus *published* dengan status izin interaktif (*access state*):
   - `none`: Tombol **Minta Akses**
   - `pending`: Tombol **Menunggu Persetujuan** (disabled, disertai tombol batalkan)
   - `active`: Tombol hijau **Tonton Video** disertai sisa waktu live
   - `expired`: Tombol **Minta Akses Ulang**
   - `rejected`: Tombol **Minta Akses Ulang** disertai alasan penolakan dari admin
2. **Pemutar Video & Countdown Timer:**
   - Pemutaran video private streaming dengan dukungan HTTP Range (*seek forward/backward*).
   - Countdown timer sisa waktu live (`HH:MM:SS`).
   - Begitu masa berlaku habis atau stream merespons 403, video langsung terhenti (*pause*) dan layar pemutar digantikan oleh overlay "Masa Izin Menonton Telah Berakhir" serta tombol minta akses ulang.
3. **Riwayat Permintaan & Izin Saya:** Pemantauan status permohonan dan histori izin menonton milik customer sendiri.

---

## 2. Arsitektur & Teknologi

| Lapisan | Teknologi | Catatan Implementasi |
|---|---|---|
| **Backend API** | Node.js 20 LTS, Express 4, TypeScript | Pola arsitektur: Route → Controller → Service → Prisma |
| **Database** | MySQL 8.0, Prisma ORM | Relasi, soft-delete, index, generated column, foreign keys |
| **Autentikasi** | JWT (jsonwebtoken) via `httpOnly` Cookie | SameSite=Lax, Secure (prod), expiry 8 jam |
| **Keamanan HTTP** | Helmet, CORS Whitelist, Rate Limiter, CSRF Origin check | Proteksi OWASP Top 10 |
| **Upload Video** | Multer diskStorage (UUID storage) | Penyimpanan di luar folder publik Next.js |
| **Video Streaming** | Express Stream dengan HTTP Range (`206 Partial Content`) | Verifikasi masa aktif grant pada setiap chunk stream |
| **Frontend** | Next.js 14+ (App Router), React, TypeScript | Antarmuka berbahasa Indonesia, Next.js rewrites `/api/*` |
| **Styling** | Tailwind CSS, Lucide Icons | Dashboard modern, responsif desktop/tablet/mobile |
| **Testing** | Vitest, Supertest | 32 automated integration & acceptance tests passed (100%) |

---

## 3. Struktur Proyek

```
VIMA/
├── backend/
│   ├── src/
│   │   ├── config/env.ts              # Validasi environment dengan Zod
│   │   ├── lib/                       # Prisma client, Pino logger, AppError classes
│   │   ├── middleware/                # requireAuth, requireRole, upload, rateLimit, error
│   │   ├── modules/
│   │   │   ├── auth/                  # Login, logout, me
│   │   │   ├── customers/             # CRUD customer (admin)
│   │   │   ├── videos/                # CRUD video & access_state computation
│   │   │   ├── requests/              # Request, approve (transaction), reject, cancel
│   │   │   ├── grants/                # Grant list, revoke, extend
│   │   │   ├── stream/                # Private HTTP Range video streaming engine
│   │   │   └── admin/                 # Dashboard metrics, audit logs, watch logs
│   │   ├── app.ts                     # Express app setup, CORS, helmet, routes
│   │   └── server.ts                  # HTTP Server listener & graceful shutdown
│   ├── prisma/
│   │   ├── schema.prisma              # Prisma schema definition
│   │   └── seed.ts                    # Database seeder script
│   ├── tests/
│   │   ├── auth.test.ts               # Autentikasi & cookies test
│   │   ├── business.test.ts           # Aturan bisnis & hak akses test
│   │   ├── stream.test.ts             # Range streaming & security test
│   │   └── e2e-acceptance.test.ts     # 16-step complete acceptance criteria test
│   ├── uploads/                       # Penyimpanan fisik video (.gitignore)
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/login/          # Halaman Login Admin & Customer
│   │   │   ├── admin/                 # Dashboard, customers, videos, requests, grants, logs
│   │   │   └── customer/              # Catalog dashboard, watch/[id], requests, grants
│   │   ├── lib/                       # API fetch wrapper, auth context, formatters
│   │   └── globals.css
│   ├── next.config.mjs                # Next.js config dengan rewrites API
│   ├── Dockerfile
│   └── package.json
├── database/
│   ├── schema.sql                     # Ekspor DDL MySQL murni
│   └── seed.sql                       # Ekspor data awal demo MySQL murni
├── docker-compose.yml                 # Orchestration MySQL, Backend, Frontend
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Skema Database (6 Tabel)

Database dirancang memenuhi dan melampaui ketentuan minimal test Mediatama (minimal 4 tabel):

1. **`users`**: Menyimpan akun pengguna (admin dan customer), hash password bcrypt (cost 12), status aktif, dan soft-delete.
2. **`videos`**: Metadata video yang diunggah, nama acak UUID di disk, MIME type, ukuran file (bytes), durasi, dan status (`published`/`draft`).
3. **`access_requests`**: Permintaan izin menonton dari customer. Memiliki kolom `pending_flag` (*STORED GENERATED ALWAYS AS (IF(status = 'pending', 1, NULL)))* dengan index unik `uq_one_pending (user_id, video_id, pending_flag)` guna mencegah *race condition* permintaan pending ganda di level database engine.
4. **`access_grants`**: Izin menonton berbatas waktu yang dihasilkan saat admin menyetujui request. Memiliki `starts_at`, `expires_at`, dan `revoked_at`. Status expired dihitung secara dinamis dari `expires_at < UTC_TIMESTAMP()`.
5. **`watch_logs`**: Log setiap aktivitas streaming video (`start` untuk inisiasi menonton dan `denied` untuk penolakan akses/expired) beserta alamat IP dan User Agent.
6. **`audit_logs`**: Rekaman audit setiap mutasi administratif penting (pembuatan video, persetujuan request, pencabutan izin, hapus data).

File SQL siap import tersedia di:
- `database/schema.sql`
- `database/seed.sql`

---

## 5. Akun Demo untuk Pengujian

> ⚠️ **Peringatan:** Kredensial di bawah ini adalah **akun demo** khusus untuk keperluan evaluasi technical test dan development, dan **wajib diganti (atau dinonaktifkan) sebelum digunakan di lingkungan produksi**.

| Peran | Alamat Email | Password | Hak Akses Utama |
|---|---|---|---|
| **Admin** | `admin@mediatama.test` | `Admin#12345` | CRUD Customer & Video, Approve/Reject Permintaan, Cabut/Perpanjang Akses, Audit Log |
| **Customer 1** | `customer1@mediatama.test` | `Customer#12345` | Menonton video dengan grant aktif, mengajukan akses, membatalkan permintaan |
| **Customer 2** | `customer2@mediatama.test` | `Customer#12345` | Pengujian akses expired dan pengajuan permohonan akses ulang |

*Catatan: Pada halaman login `/login`, telah disediakan tombol satu-klik (Quick Fill) untuk mengisi akun demo tanpa perlu mengetik manual.*

---

## 6. Panduan Instalasi & Menjalankan

### Opsi A: Menggunakan Docker Compose (Direkomendasikan)

Pastikan Docker & Docker Compose sudah terpasang di komputer Anda.

1. **Clone Repository:**
   ```bash
   git clone <url-repo-vima>
   cd VIMA
   ```

2. **Jalankan Docker Compose:**
   ```bash
   docker compose up -d --build
   ```

3. **Akses Aplikasi:**
   - **Frontend:** [http://localhost:3000](http://localhost:3000)
   - **Backend API:** [http://localhost:5000/api](http://localhost:5000/api)
   - Database MySQL otomatis terinisialisasi dari `database/schema.sql` dan `database/seed.sql`.

---

### Opsi B: Instalasi Manual (Lokal)

#### Prasyarat:
- Node.js versi 20 LTS atau lebih baru
- MySQL Server versi 8.0+ berjalan pada port 3306

#### Langkah 1: Persiapan Database MySQL
Buat database bernama `vima_db`:
```sql
CREATE DATABASE vima_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
Anda dapat mengimpor schema & seed awal menggunakan file SQL:
```bash
mysql -u root -p vima_db < database/schema.sql
mysql -u root -p vima_db < database/seed.sql
```

#### Langkah 2: Menjalankan Backend
1. Masuk ke folder backend:
   ```bash
   cd backend
   ```
2. Salin environment file dan sesuaikan jika MySQL memiliki password:
   ```bash
   cp .env.example .env
   ```
3. Pasang dependensi:
   ```bash
   npm install
   ```
4. Generate Prisma Client dan jalankan Seeder:
   ```bash
   npx prisma generate
   npm run prisma:seed
   ```
5. Jalankan server backend (development mode):
   ```bash
   npm run dev
   ```
   *Backend berjalan pada `http://localhost:5000`*.

#### Langkah 3: Menjalankan Frontend
1. Buka terminal baru dan masuk ke folder frontend:
   ```bash
   cd frontend
   ```
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan server Next.js (development mode):
   ```bash
   npm run dev
   ```
   *Frontend berjalan pada `http://localhost:3000`*.

Buka browser dan buka [http://localhost:3000](http://localhost:3000).

---

## 7. Dokumentasi REST API

Base URL: `/api`

### Autentikasi
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Login pengguna, menghasilkan JWT di httpOnly cookie |
| `POST` | `/auth/logout` | All | Menghapus session cookie |
| `GET` | `/auth/me` | All | Mendapatkan profil akun saat ini |

### Manajemen Customer (Admin)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/customers` | Admin | Daftar customer (paginasi & pencarian) |
| `POST` | `/customers` | Admin | Tambah akun customer baru |
| `GET` | `/customers/:id` | Admin | Detail data dan histori customer |
| `PATCH` | `/customers/:id` | Admin | Ubah profil/password/status aktif customer |
| `DELETE` | `/customers/:id` | Admin | Soft-delete customer |

### Manajemen Video
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/videos` | All | Admin: semua video. Customer: published + access_state |
| `POST` | `/videos` | Admin | Upload file video baru (multipart/form-data) |
| `GET` | `/videos/:id` | All | Detail video + access state |
| `PATCH` | `/videos/:id` | Admin | Ubah informasi/file video |
| `DELETE` | `/videos/:id` | Admin | Soft-delete video & auto-reject request pending |

### Permintaan Akses (Requests)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `POST` | `/requests` | Customer | Mengajukan izin menonton video |
| `GET` | `/requests` | All | Admin: semua request. Customer: request milik sendiri |
| `PATCH` | `/requests/:id/approve` | Admin | Menyetujui akses dengan `duration_minutes` |
| `PATCH` | `/requests/:id/reject` | Admin | Menolak akses dengan catatan alasan |
| `PATCH` | `/requests/:id/cancel` | Customer | Membatalkan permintaan pending milik sendiri |

### Izin Menonton (Grants)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/grants` | Admin | Daftar seluruh izin akses berbatas waktu |
| `GET` | `/grants/my` | Customer | Daftar izin akses milik customer sendiri |
| `PATCH` | `/grants/:id/revoke` | Admin | Mencabut izin akses secara instan |
| `PATCH` | `/grants/:id/extend` | Admin | Memperpanjang batas waktu akses |

### Video Streaming Engine
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/stream/:videoId` | Auth | Private video streaming engine (Range `206` / `200`). Verifikasi token & grant aktif |

### Administrasi & Logging
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/admin/stats` | Admin | Ringkasan metrik statistik dashboard |
| `GET` | `/admin/audit-logs` | Admin | Catatan audit aktivitas operasional sistem |
| `GET` | `/admin/watch-logs` | Admin | Histori log menonton dan penolakan akses |
| `GET` | `/health` | Public | Healthcheck endpoint status server |

---

## 8. Alur Pengujian & Acceptance Criteria

Untuk menguji alur kerja lengkap sesuai kriteria tes Mediatama:

1. **Login sebagai Admin:**
   - Gunakan `admin@mediatama.test` / `Admin#12345`.
   - Buka menu **Pelanggan**, buat akun customer baru (misal: `andi@mediatama.test`).
   - Buka menu **Video**, klik **Unggah Video Baru**, pilih file video MP4 atau WebM.
2. **Login sebagai Customer:**
   - Buka tab penyamaran (Incognito) atau logout, login dengan akun customer yang baru dibuat.
   - Buka halaman **Katalog Video**, video yang baru diunggah akan berstatus tombol **Minta Akses**.
   - Klik **Minta Akses**, isi catatan, kirim. Status tombol langsung berubah menjadi **Menunggu Persetujuan** (disabled, tidak bisa klik ganda).
3. **Persetujuan oleh Admin:**
   - Kembali ke akun Admin, buka menu **Permintaan Akses** atau kartu notifikasi Dashboard.
   - Klik tombol **Setujui**, pilih durasi preset **2 Menit (Khusus Tes)**.
4. **Menonton dengan Batas Waktu & Countdown:**
   - Pada browser Customer, status tombol berubah menjadi hijau **Tonton Video**.
   - Buka halaman pemutar video, video dapat diputar dengan lancar dan seek (*HTTP Range*) berfungsi.
   - Terlihat countdown timer berjalan mundur dari 02:00.
5. **Verifikasi Keamanan Streaming:**
   - Buka URL `/api/stream/[id]` pada tab baru tanpa login: Server membalas `401 Unauthorized`.
   - Buka URL stream dengan login Customer B (yang belum memiliki izin): Server membalas `403 ACCESS_DENIED`.
6. **Masa Berlaku Berakhir (Expired):**
   - Setelah waktu 2 menit habis, pemutaran video langsung terhenti otomatis.
   - Server membalas `403 ACCESS_EXPIRED`.
   - Halaman menampilkan banner *"Akses Menonton Telah Berakhir"* serta tombol **Minta Akses Ulang**.
7. **Pengajuan Ulang & Izin Baru:**
   - Customer menekan tombol **Minta Akses Ulang**, permintaan baru berstatus Pending terbuat.
   - Admin menyetujui kembali permohonan tersebut.
   - Customer dapat menonton kembali video tersebut.
8. **Pencabutan Akses (Revoke):**
   - Saat customer sedang memutar video, admin membuka menu **Izin Menonton (Grants)** dan menekan **Cabut Akses**.
   - Akses streaming customer seketika terputus dan membalas `403 ACCESS_REVOKED`.

---

## 9. Pengujian Otomatis (Testing)

Proyek ini dilengkapi dengan rangkaian pengujian otomatis end-to-end menggunakan **Vitest** dan **Supertest** (berbasis `httpOnly` cookie agent, tanpa Bearer token) yang mencakup 33 skenario pengujian komprehensif:

```bash
cd backend
npm test
```

### Hasil Eksekusi Test:
```
 ✓ tests/auth.test.ts (6 tests — termasuk uji rate limit 429)
 ✓ tests/business.test.ts (7 tests)
 ✓ tests/stream.test.ts (7 tests)
 ✓ tests/e2e-acceptance.test.ts (13 tests — termasuk simulasi expires_at DB)

 Test Files  4 passed (4)
      Tests  33 passed (33)
```

Semua skenario pengujian (otentikasi cookie-only, rate limiting 429, otorisasi role, proteksi range streaming, pencegahan race condition pending ganda, auto-expire berbasis database, dan pencabutan seketika) **lulus 100%**.

---

## 10. Aspek Keamanan & Batasan Teknis

### Fitur Keamanan:
- **Penyimpanan Video Private:** Seluruh file tersimpan di folder internal `backend/uploads/` yang tidak dapat diakses langsung melalui URL statis. Validasi unggahan mencakup ekstensi, MIME type, dan *magic bytes* (`ftyp` MP4 / EBML WebM).
- **Autentikasi Cookie `httpOnly` Murni:** Token JWT **tidak pernah** dikirim melalui body JSON response dan tidak disimpan di `localStorage`. Server mengirim token hanya lewat cookie `httpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (di produksi), dan `requireAuth` hanya membaca cookie tersebut.
- **Proteksi Path Traversal:** File yang diunggah diberi nama acak UUID v4 di disk, menghilangkan risiko eksploitasi nama file.
- **Validasi Input Ketat:** Semua parameter request divalidasi menggunakan skema Zod.
- **Rate Limiting:** Proteksi brute-force pada `POST /api/auth/login` dibatasi **maksimal 10 percobaan per 15 menit per kombinasi IP + email** (mengembalikan `429 Too Many Requests`), ditambah rate limiter API global (300 req/menit per IP).

### Batasan Teknis, Asumsi & Catatan Audit Dependency:
- **Transcoding & DRM:** Sesuai batasan PRD (*out of scope*), sistem tidak menerapkan enkripsi Widevine/FairPlay DRM. Pengguna yang memiliki hak akses aktif secara teknis tetap dapat merekam layar (*screen recording*). Proteksi difokuskan pada otorisasi akses server, auditability, dan pemutusan koneksi streaming berbatas waktu.
- **Zona Waktu:** Seluruh stempel waktu (*timestamp*) disimpan dalam format UTC di database dan API, kemudian dikonversi secara lokal ke waktu browser pengguna (WIB/Asia-Jakarta).
- **Catatan `npm audit`:** Paket kritis yang aman di-patch sudah diperbarui (`multer@2.5.0`, `next@14.2.35`, `eslint-config-next@14.2.35`). Advisory `npm audit` yang tersisa (upgrade major ke `next@16`, `zod@4`, dan `vitest@5`) **sengaja tidak di-upgrade major** untuk menjaga stabilitas kompatibilitas React 18 / Next.js 14 App Router / Radix UI tanpa *breaking changes*.

---

## Tim Pengembang & Kontak

Dikerjakan sebagai pemenuhan **Technical Test Web Developer PT Mediatama Kreasi Informatika**.
- Email: [mediatama.klodran@gmail.com](mailto:mediatama.klodran@gmail.com)
