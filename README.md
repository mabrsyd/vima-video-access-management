# VIMA — Video Access Management System

![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14.2-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-3.0-6E9F18?logo=vitest&logoColor=white)

> **VIMA (Video Access Management System)** adalah aplikasi web full-stack untuk mengelola penyimpanan dan izin menonton video private berbatas waktu (*time-limited video viewing permissions*) dengan mekanisme pengajuan oleh customer dan persetujuan oleh administrator.

---

## Daftar Isi

- [1. Gambaran Umum Proyek](#1-gambaran-umum-proyek)
- [2. Latar Belakang & Tujuan](#2-latar-belakang--tujuan)
- [3. Fitur Utama](#3-fitur-utama)
- [4. Peran Pengguna & Hak Akses](#4-peran-pengguna--hak-akses)
- [5. Alur Bisnis (Business Workflow)](#5-alur-bisnis-business-workflow)
- [6. Arsitektur Sistem](#6-arsitektur-sistem)
- [7. Teknologi yang Digunakan](#7-teknologi-yang-digunakan)
- [8. Struktur Proyek](#8-struktur-proyek)
- [9. Desain Database](#9-desain-database)
- [10. Konfigurasi Environment](#10-konfigurasi-environment)
- [11. Prasyarat](#11-prasyarat)
- [12. Panduan Instalasi & Setup](#12-panduan-instalasi--setup)
- [13. Menjalankan Aplikasi](#13-menjalankan-aplikasi)
- [14. Akun Demo](#14-akun-demo)
- [15. Dokumentasi REST API](#15-dokumentasi-rest-api)
- [16. Mekanisme Upload & Streaming Video](#16-mekanisme-upload--streaming-video)
- [17. Pengujian (Testing)](#17-pengujian-testing)
- [18. Implementasi Keamanan](#18-implementasi-keamanan)
- [19. Keterbatasan & Catatan Teknis](#19-keterbatasan--catatan-teknis)
- [20. Lisensi & Penggunaan](#20-lisensi--penggunaan)
- [21. Informasi Technical Assessment](#21-informasi-technical-assessment)

---

## 1. Gambaran Umum Proyek

VIMA dirancang untuk mendistribusikan file video private secara terkendali antara dua peran pengguna, yaitu **Administrator** dan **Customer**:

- Seluruh materi video diunggah langsung oleh Administrator dalam bentuk **file fisik (`.mp4` atau `.webm`)** — bukan tautan URL eksternal — dan disimpan di direktori private pada sisi backend (`backend/uploads/`).
- Customer tidak dapat mengakses file video secara langsung. Untuk menonton, Customer harus mengajukan permintaan akses (*access request*) yang kemudian ditinjau oleh Administrator.
- Jika disetujui, sistem menerbitkan izin berbatas waktu (*access grant*) dengan durasi yang ditentukan Administrator (1 menit hingga 30 hari).
- Selama izin masih aktif, Customer dapat menonton melalui endpoint streaming terproteksi (`/api/stream/:videoId`) yang mendukung *HTTP Range Request* (`206 Partial Content`) beserta *countdown timer* sisa waktu.
- Saat durasi berakhir atau izin dicabut (*revoked*), akses streaming ditolak oleh server dan Customer dapat mengajukan permintaan akses ulang.

---

## 2. Latar Belakang & Tujuan

Proyek ini dibuat untuk memenuhi spesifikasi **Technical Test Web Developer CV Mediatama Solo**, dengan kebutuhan fungsional utama:

1. Video wajib berupa **upload file**, bukan input tautan URL.
2. Sistem memiliki **2 level pengguna**: `admin` dan `customer`.
3. **Admin** dapat melakukan CRUD data customer, CRUD data video, dan memberikan izin akses menonton video berbatas waktu.
4. **Customer** dapat mengajukan permintaan akses menonton video, menonton video selama tenggang waktu aktif, dan mengajukan akses ulang setelah masa berlaku habis.
5. Dibangun menggunakan framework modern dengan desain database minimal 4 tabel (VIMA menggunakan **6 tabel relasional**).

---

## 3. Fitur Utama

### Administrator
- **Autentikasi & Profil:** Login berbasis JWT `httpOnly` cookie, halaman profil admin (`/admin/profile`), serta logout.
- **Dasbor Ringkasan (`/admin/dashboard`):** Metrik real-time (permintaan menunggu, izin aktif, total video, total pelanggan), widget antrean persetujuan (maksimal 3 item teratas beserta tautan ke halaman antrean penuh), serta linimasa aktivitas pemutaran.
- **Manajemen Pelanggan (`/admin/customers`):** Daftar pelanggan dengan pencarian dan paginasi, tambah pelanggan baru (dengan fitur *show/hide password*), ubah data/status aktif/password, dan hapus (*soft-delete*). Registrasi publik tidak tersedia.
- **Manajemen Video (`/admin/videos`):** Upload file video `.mp4` / `.webm` dengan progress bar dan batas ukuran dinamis sesuai `MAX_UPLOAD_MB`, atur status `published` atau `draft`, pratinjau video, ganti metadata/file video (termasuk pembaruan thumbnail otomatis), serta *soft-delete* (yang juga otomatis menolak request pending untuk video tersebut dan menghapus file fisik).
- **Manajemen Akses & Izin (`/admin/requests`):**
  - **Tab Permintaan:** Panel *Menunggu Tinjauan* dengan pencarian cepat (saat antrean > 3) dan paginasi 5 item/halaman, persetujuan langsung dengan preset durasi (`2 Menit`, `1 Jam`, `24 Jam`, `7 Hari`) atau **`Kustom...`** (Menit/Jam/Hari, 1 menit – 30 hari), penolakan dengan alasan opsional, serta tabel *Riwayat Permintaan*.
  - **Tab Izin Aktif & Riwayat:** Pantau status izin (`active`, `expired`, `revoked`), countdown sisa waktu, perpanjang durasi (preset atau input menit kustom), dan cabut izin seketika (*revoke*).
- **Log Aktivitas (`/admin/logs`):** Dua tab terpisah untuk **Audit Log** (rekaman mutasi administratif dan login) dan **Log Pemutaran** (`start` & `denied` beserta IP dan User Agent).

### Customer
- **Autentikasi & Profil:** Login berbasis JWT `httpOnly` cookie, halaman profil customer (`/customer/profile`), serta logout.
- **Beranda & Katalog Video (`/customer/dashboard` & `/customer/videos`):** Menampilkan video berstatus `published` dengan *access state* yang dihitung oleh server:
  - `none` — Belum mengajukan akses (tombol **Minta Akses**).
  - `pending` — Sedang menunggu persetujuan admin.
  - `active` — Izin aktif beserta sisa waktu (tombol **Tonton Video**).
  - `expired` — Masa izin habis (tombol **Minta Akses Ulang**).
  - `rejected` — Permintaan ditolak beserta catatan admin (tombol **Minta Akses Ulang**).
  - `revoked` — Izin dicabut oleh admin (tombol **Minta Akses Ulang**).
- **Pemutar Video Private (`/customer/watch/[id]`):**
  - Streaming terproteksi melalui `/api/stream/:videoId` dengan dukungan *seek* (*HTTP Range*).
  - *Countdown timer* sisa waktu (`HH:MM:SS` / `MM:SS`) dengan indikator warna peringatan saat waktu hampir habis.
  - Penanganan status non-aktif yang terpisah jelas (`Belum Ada Izin`, `Menunggu Persetujuan`, `Permintaan Akses Ditolak`, `Izin Menonton Telah Dicabut`, dan `Masa Izin Menonton Telah Berakhir`) disertai tombol pengajuan akses ulang jika relevan.
- **Izin & Permintaan Saya (`/customer/grants` & `/customer/requests`):** Daftar izin menonton milik sendiri beserta statusnya, riwayat permintaan akses, dan aksi pembatalan (*cancel*) untuk permintaan berstatus `pending`.

---

## 4. Peran Pengguna & Hak Akses

| Fitur / Akses | Admin (`role: admin`) | Customer (`role: customer`) |
|---|---|---|
| Login / Logout / Lihat Profil (`/api/auth/*`) | Ya | Ya |
| CRUD Pelanggan (`/api/customers/*`) | Ya | Tidak (`403`) |
| Upload, Edit, Hapus Video (`/api/videos`) | Ya | Tidak (`403`) |
| Melihat Daftar & Detail Video | Semua status (`draft` & `published`) | Hanya `published` + `access_state` |
| Mengajukan & Membatalkan Permintaan Akses | Tidak (`403`) | Ya (milik sendiri) |
| Menyetujui / Menolak Permintaan Akses | Ya | Tidak (`403`) |
| Melihat Semua Izin, Perpanjang, Cabut Akses | Ya | Tidak (`403`) |
| Melihat Izin Milik Sendiri (`/api/grants/my`) | Tidak (`403`) | Ya |
| Streaming Video (`/api/stream/:videoId`) | Ya (pratinjau admin) | Ya, hanya jika memiliki grant aktif |
| Statistik Dasbor, Audit Log, Watch Log | Ya | Tidak (`403`) |

---

## 5. Alur Bisnis (Business Workflow)

```mermaid
flowchart TD
    A["Admin membuat akun Customer & mengunggah file Video (published)"] --> B["Customer melihat katalog video (status: none)"]
    B --> C["Customer mengajukan permintaan akses (status: pending)"]
    C --> D{"Keputusan Admin"}
    D -- "Tolak (dengan catatan)" --> E["Status: rejected"]
    E --> C
    D -- "Setujui (durasi 1 menit - 30 hari)" --> F["Transaksi atomik: request approved + buat access_grant"]
    F --> G["Status: active — Customer menonton via /api/stream/:videoId"]
    G --> H{"Masa izin berakhir atau dicabut Admin?"}
    H -- "Masih aktif" --> G
    H -- "Waktu habis (expired)" --> I["Server menolak stream (403 ACCESS_EXPIRED)"]
    H -- "Dicabut (revoked)" --> J["Server menolak stream (403 ACCESS_REVOKED)"]
    I --> K["Customer mengajukan akses ulang"]
    J --> K
    K --> C
```

---

## 6. Arsitektur Sistem

```mermaid
flowchart LR
    Browser["Browser (Next.js App Router UI)"]
    NextServer["Next.js Server (:3000)<br/>Edge Middleware + /api/* Rewrite Proxy"]
    ExpressAPI["Express Backend API (:5000)<br/>Auth Cookie · Zod · Multer · Range Stream"]
    MySQL[("MySQL 8.0<br/>vima_db (6 Tabel)")]
    Disk[("Local Private Storage<br/>backend/uploads/")]

    Browser -- "Same-Origin HTTP + httpOnly Cookie" --> NextServer
    NextServer -- "Rewrite /api/:path*" --> ExpressAPI
    ExpressAPI -- "Prisma ORM" --> MySQL
    ExpressAPI -- "fs Read/Write + ffmpeg thumbnail" --> Disk
```

- **Same-Origin Proxy:** `frontend/next.config.mjs` meneruskan seluruh permintaan `/api/:path*` ke `BACKEND_URL` (default `http://localhost:5000`). Dari perspektif browser, permintaan API dan streaming berjalan pada origin yang sama dengan frontend sehingga cookie `httpOnly` dengan `SameSite=Lax` terkirim otomatis tanpa perlu menyimpan token di JavaScript.
- **Arsitektur Backend:** Menggunakan pola modular **Route → Controller → Service → Prisma** dengan validasi skema **Zod** dan *centralized error handler*.

---

## 7. Teknologi yang Digunakan

Seluruh versi di bawah ini diverifikasi langsung dari `backend/package.json` dan `frontend/package.json`:

| Lapisan | Teknologi & Versi | Fungsi |
|---|---|---|
| **Backend Runtime & Framework** | Express `^4.21.2`, TypeScript `^5.7.3`, `tsx` `^4.19.3` | REST API server dan video streaming |
| **ORM & Database** | Prisma `^5.22.0`, `@prisma/client` `^5.22.0`, MySQL 8.0+ | Pemodelan data relasional dan query bertipe aman |
| **Autentikasi & Keamanan HTTP** | `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, `cookie-parser` `^1.4.7`, `helmet` `^8.0.0`, `cors` `^2.8.5`, `express-rate-limit` `^7.5.0` | JWT `httpOnly` cookie, hash password, header HTTP, CORS, dan rate limiting |
| **Validasi & Upload** | `zod` `^3.24.2`, `multer` `^2.5.0` | Validasi payload/env dan upload multipart video |
| **Logging** | `pino` `^9.6.0`, `pino-pretty` `^13.0.0` | Structured logging server |
| **Frontend Framework** | Next.js `^14.2.35` (App Router), React `^18.3.1`, TypeScript `^5.7.3` | Antarmuka pengguna Admin & Customer |
| **UI & Styling** | Tailwind CSS `^3.4.17`, Radix UI (`dialog`, `dropdown-menu`, `tabs`, `toast`, `tooltip`, `slot`), `lucide-react` `^0.469.0`, `framer-motion` `^14.14.0` | Komponen UI, ikon, dan transisi |
| **Testing** | Vitest `^3.0.6`, Supertest `^7.0.0` | Pengujian integrasi dan acceptance end-to-end backend |

---

## 8. Struktur Proyek

```text
VIMA/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma              # Definisi 6 model Prisma (MySQL)
│   │   └── seed.ts                    # Seeder data demo & sample video buffer
│   ├── src/
│   │   ├── config/env.ts              # Validasi environment variables dengan Zod
│   │   ├── lib/
│   │   │   ├── errors.ts              # Kelas AppError operasional
│   │   │   ├── logger.ts              # Konfigurasi Pino logger
│   │   │   └── prisma.ts              # Instance PrismaClient
│   │   ├── middleware/
│   │   │   ├── auth.ts                # requireAuth (validasi JWT httpOnly cookie)
│   │   │   ├── error.ts               # Global error handler (AppError, Zod, Multer, Prisma)
│   │   │   ├── rateLimit.ts           # apiRateLimiter & loginRateLimiter
│   │   │   ├── role.ts                # requireRole (RBAC admin / customer)
│   │   │   └── upload.ts              # Multer diskStorage + validasi magic bytes
│   │   ├── modules/
│   │   │   ├── admin/                 # Statistik dasbor, audit logs, watch logs
│   │   │   ├── auth/                  # Login, logout, me
│   │   │   ├── customers/             # CRUD customer (khusus admin)
│   │   │   ├── grants/                # List grants, my grants, extend, revoke
│   │   │   ├── requests/              # Create, list, approve, reject, cancel
│   │   │   ├── stream/                # Private HTTP Range video streaming
│   │   │   └── videos/                # CRUD video, thumbnail ffmpeg, access_state
│   │   ├── app.ts                     # Konfigurasi Express app & mounting routes
│   │   └── server.ts                  # HTTP listener & graceful shutdown
│   ├── tests/
│   │   ├── auth.test.ts               # Uji login cookie-only, /auth/me, dan rate limit 429
│   │   ├── business.test.ts           # Uji RBAC, CRUD, duplikasi request, cancel/reject
│   │   ├── stream.test.ts             # Uji proteksi stream, Range 206, 416, revoke
│   │   └── e2e-acceptance.test.ts     # Uji alur lengkap 13 langkah termasuk expiry DB
│   ├── uploads/                       # Direktori penyimpanan fisik video (diabaikan git)
│   ├── .env.example                   # Contoh konfigurasi environment backend
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── public/images/                 # Aset gambar statis (login visual)
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/login/          # Halaman login Admin & Customer
│   │   │   ├── admin/                 # dashboard, customers, videos, requests, grants, logs, profile
│   │   │   ├── customer/              # dashboard, videos, grants, requests, profile, watch/[id]
│   │   │   ├── globals.css
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx               # Redirect otomatis sesuai role / login
│   │   ├── components/ui/             # Komponen UI (Radix + Tailwind)
│   │   ├── lib/
│   │   │   ├── api.ts                 # Fetch wrapper (credentials: include) & XHR upload progress
│   │   │   ├── auth-context.tsx       # React Context autentikasi
│   │   │   └── utils.ts               # Formatter tanggal, ukuran file, durasi, URL thumbnail
│   │   └── middleware.ts              # Next.js Edge Middleware redirect rute /admin & /customer
│   ├── .env.example                   # Contoh konfigurasi environment frontend
│   ├── next.config.mjs                # Proxy rewrite /api/:path* ke backend
│   ├── package.json
│   └── tailwind.config.ts
├── database/
│   ├── schema.sql                     # Skema DDL MySQL 8.0 murni (6 tabel)
│   └── seed.sql                       # Data awal demo MySQL murni
├── .env.example                       # Referensi variabel environment root
├── .gitattributes                     # Standarisasi line ending LF
├── .gitignore
└── README.md
```

---

## 9. Desain Database

Sistem menggunakan **1 database MySQL (`vima_db`)** yang terdiri dari **6 tabel relasional**:

| Tabel | Deskripsi & Kolom Utama |
|---|---|
| `users` | Akun `admin` dan `customer` (`id`, `name`, `email` UNIQUE, `password_hash`, `role`, `is_active`, `deleted_at`, timestamps). |
| `videos` | Metadata video yang diunggah (`id`, `title`, `description`, `file_name` UUID, `original_name`, `mime_type`, `size_bytes`, `duration_sec`, `status` `draft`/`published`, `created_by`, `deleted_at`). |
| `access_requests` | Permintaan izin menonton dari customer (`id`, `user_id`, `video_id`, `status` `pending`/`approved`/`rejected`/`cancelled`, `note`, `admin_note`, `decided_by`, `decided_at`, `pending_flag`). |
| `access_grants` | Izin menonton berbatas waktu hasil persetujuan admin (`id`, `request_id` UNIQUE, `user_id`, `video_id`, `starts_at`, `expires_at`, `revoked_at`, `revoked_by`, `created_by`). |
| `watch_logs` | Riwayat streaming video (`id`, `grant_id`, `user_id`, `video_id`, `event` `start`/`denied`, `ip`, `user_agent`, `created_at`). |
| `audit_logs` | Log aktivitas operasional (`id`, `actor_id`, `action`, `entity_type`, `entity_id`, `meta` JSON, `created_at`). |

```mermaid
erDiagram
    users ||--o{ videos : "created_by"
    users ||--o{ access_requests : "user_id / decided_by"
    videos ||--o{ access_requests : "video_id"
    access_requests ||--o| access_grants : "request_id"
    users ||--o{ access_grants : "user_id / created_by / revoked_by"
    videos ||--o{ access_grants : "video_id"
    access_grants ||--o{ watch_logs : "grant_id"
    users ||--o{ watch_logs : "user_id"
    videos ||--o{ watch_logs : "video_id"
    users ||--o{ audit_logs : "actor_id"
```

### Catatan Sinkronisasi SQL vs Prisma
Repository menyediakan dua cara inisialisasi untuk database `vima_db` yang sama (developer cukup memilih salah satu):
- **SQL murni:** `database/schema.sql` dan `database/seed.sql` (cocok untuk import langsung lewat MySQL CLI / phpMyAdmin).
- **Prisma ORM:** `backend/prisma/schema.prisma` dan `backend/prisma/seed.ts` (repository tidak menyertakan folder `prisma/migrations/`; inisialisasi via Prisma menggunakan `npx prisma db push`).

> **Catatan Teknis `pending_flag`:** Pada `database/schema.sql`, kolom `pending_flag` didefinisikan sebagai *MySQL stored generated column* (`GENERATED ALWAYS AS (IF(status = 'pending', 1, NULL)) STORED`) dengan unique index `uq_one_pending (user_id, video_id, pending_flag)`. Pada `backend/prisma/schema.prisma`, kolom tersebut bertipe `Int? @db.TinyInt` biasa (karena Prisma schema tidak mendeklarasikan ekspresi *generated column* MySQL secara native). Di level aplikasi, `RequestsService.createRequest` selalu memeriksa keberadaan request `pending` dan grant `active` sebelum membuat permintaan baru.

---

## 10. Konfigurasi Environment

### Backend (`backend/.env`)
Salin dari `backend/.env.example`. Seluruh variabel di bawah ini divalidasi oleh Zod pada `backend/src/config/env.ts`:

| Variabel | Wajib | Default | Deskripsi |
|---|---|---|---|
| `PORT` | Opsional | `5000` | Port HTTP server Express |
| `NODE_ENV` | Opsional | `development` | Mode runtime: `development`, `production`, atau `test` |
| `DATABASE_URL` | **Wajib** | — | Connection string MySQL Prisma, contoh: `mysql://root:@127.0.0.1:3306/vima_db` |
| `JWT_SECRET` | **Wajib** | — | Secret key minimal 16 karakter untuk penandatanganan JWT HS256 |
| `JWT_EXPIRES_IN` | Opsional | `8h` | Masa berlaku token JWT |
| `CORS_ORIGIN` | Opsional | `http://localhost:3000` | Origin yang diizinkan oleh CORS (pisahkan dengan koma jika lebih dari satu) |
| `COOKIE_DOMAIN` | Opsional | *(tidak disetel)* | Domain cookie opsional; kosongkan untuk host-only cookie |
| `MAX_UPLOAD_MB` | Opsional | `500` | Batas maksimum ukuran file upload video (MB). Dipakai oleh Multer dan dikirim ke frontend melalui `meta.max_upload_mb` |
| `UPLOAD_DIR` | Opsional | `backend/uploads` | Direktori penyimpanan fisik file video |

Contoh aman untuk `backend/.env`:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://root:@127.0.0.1:3306/vima_db"
JWT_SECRET=replace_with_a_random_secret_min_16_chars
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:3000
MAX_UPLOAD_MB=500
UPLOAD_DIR=./uploads
```

Untuk menghasilkan `JWT_SECRET` acak menggunakan Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend (`frontend/.env.local` — Opsional)
Salin dari `frontend/.env.example` jika ingin menyesuaikan konfigurasi:

| Variabel | Wajib | Default | Deskripsi |
|---|---|---|---|
| `BACKEND_URL` | Opsional | `http://localhost:5000` | Target backend untuk Next.js rewrite `/api/:path*` (`frontend/next.config.mjs`) |
| `NEXT_PUBLIC_SHOW_DEMO` | Opsional | `false` (tidak tampil) | Jika disetel `true`, halaman `/login` menampilkan panel referensi kredensial demo beserta tombol salin (*copy to clipboard*) |

---

## 11. Prasyarat

- **Node.js** versi 20 LTS atau lebih baru (disarankan, selaras dengan `@types/node` `^20.17.19`)
- **npm** (terpasang bersama Node.js)
- **MySQL Server** versi 8.0+ berjalan pada port `3306`
- *(Opsional)* **`ffmpeg`** tersedia di sistem `PATH` jika ingin ekstraksi thumbnail otomatis dari frame video

---

## 12. Panduan Instalasi & Setup

### 1. Clone Repository
```bash
git clone https://github.com/mabrsyd/vima-video-access-management.git
cd vima-video-access-management
```

### 2. Buat Database MySQL Kosong
Buat database `vima_db` pada MySQL lokal Anda:
```sql
CREATE DATABASE vima_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Konfigurasi & Instalasi Backend
Jalankan dari folder `backend/`:
```bash
cd backend
cp .env.example .env
npm ci
npx prisma generate
```
> Sesuaikan `DATABASE_URL` dan ganti `JWT_SECRET` di `backend/.env` sesuai konfigurasi MySQL lokal Anda. (Jika `npm ci` gagal karena perbedaan lingkungan, gunakan `npm install`.)

### 4. Inisialisasi Tabel & Data Awal (Pilih Salah Satu Metode)

Cukup pilih **salah satu** metode berikut (keduanya mengisi database `vima_db` yang sama):

- **Metode A — Via Prisma** *(dijalankan dari folder `backend/`)*:
  ```bash
  npx prisma db push
  npx prisma db seed
  ```
  > *Catatan:* `prisma/seed.ts` juga otomatis membuat dua file sample MP4 minimal di `backend/uploads/` (`seed-sample-video-1.mp4` dan `seed-sample-video-2.mp4`).

- **Metode B — Via File SQL** *(dijalankan dari root repository)*:
  ```bash
  mysql -u root -p vima_db < database/schema.sql
  mysql -u root -p vima_db < database/seed.sql
  ```
  > *Catatan:* Metode SQL tidak membuat file video fisik di disk; untuk mencoba pemutaran video nyata, unggah file `.mp4` / `.webm` melalui halaman Admin **Kelola Video**.

### 5. Instalasi Frontend
Buka terminal baru pada folder `frontend/`:
```bash
cd frontend
npm ci
```
*(Opsional)* Jika ingin menampilkan panel salin kredensial demo di halaman `/login`:
```bash
cp .env.example .env.local
```

---

## 13. Menjalankan Aplikasi

Jalankan kedua server pada 2 terminal terpisah:

**Terminal 1 — Backend (`http://localhost:5000`):**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:3000`):**
```bash
cd frontend
npm run dev
```

Buka browser ke `http://localhost:3000`. Aplikasi akan mengarahkan ke `/login`.

### Perintah Build & Lint
- **Backend:** `cd backend && npm run build` (`tsc`) dan `npm run lint` (`eslint`)
- **Frontend:** `cd frontend && npm run lint` (`next lint`) dan `npm run build` (`next build`)

---

## 14. Akun Demo

Akun berikut dibuat secara otomatis oleh `backend/prisma/seed.ts` maupun `database/seed.sql` (seluruh password disimpan dalam bentuk hash **bcrypt cost 12**, status akun `is_active = true`):

> **Peringatan:** Kredensial di bawah ini adalah **akun demo** khusus untuk pengujian lokal / evaluasi technical test dan **wajib diganti atau dinonaktifkan** sebelum digunakan di lingkungan produksi.

| Peran | Email | Password | Kondisi Awal Seed |
|---|---|---|---|
| **Admin** | `admin@mediatama.test` | `Admin#12345` | Akses penuh manajemen customer, video, persetujuan, izin, dan log |
| **Customer 1** | `customer1@mediatama.test` | `Customer#12345` | Memiliki 1 izin aktif (Video 1) dan 1 permintaan `pending` (Video 2) |
| **Customer 2** | `customer2@mediatama.test` | `Customer#12345` | Memiliki 1 izin `expired` (Video 1) untuk pengujian permintaan akses ulang |

> Jika `NEXT_PUBLIC_SHOW_DEMO=true` diaktifkan pada `frontend/.env.local`, halaman `/login` menampilkan daftar akun demo di atas lengkap dengan tombol **salin ke clipboard** (*copy*).

---

## 15. Dokumentasi REST API

Seluruh endpoint berada di bawah prefix `/api`. Format error standar dari `backend/src/middleware/error.ts`:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Pesan kesalahan",
    "details": []
  }
}
```

### Health Check
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/health` | Publik | — | Status server (`status`, `environment`, `timestamp`). Terpasang sebelum global API rate limiter |

### Autentikasi (`/api/auth`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | Publik | — | Validasi email & password, mengembalikan `{ data: { user } }` dan menyetel JWT pada `httpOnly` cookie `token`. Dilindungi `loginRateLimiter` |
| `POST` | `/api/auth/logout` | Cookie | Admin, Customer | Menghapus cookie `token` |
| `GET` | `/api/auth/me` | Cookie | Admin, Customer | Mengembalikan profil pengguna yang sedang login (`{ data: { user } }`) |

### Manajemen Customer (`/api/customers`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/customers` | Cookie | Admin | Daftar customer (`?search=&page=1&limit=10`) |
| `POST` | `/api/customers` | Cookie | Admin | Buat customer baru (`name`, `email`, `password` min. 6 karakter) → `201` |
| `GET` | `/api/customers/:id` | Cookie | Admin | Detail customer beserta ringkasan histori |
| `PATCH` | `/api/customers/:id` | Cookie | Admin | Ubah `name`, `email`, `password`, atau `is_active` |
| `DELETE` | `/api/customers/:id` | Cookie | Admin | *Soft-delete* customer (`deleted_at`) |

### Manajemen Video (`/api/videos`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/videos` | Cookie | Admin, Customer | Daftar video (`?search=&status=&page=1&limit=10`) + `meta.max_upload_mb`. Customer hanya melihat video `published` disertai `access_state` |
| `GET` | `/api/videos/:id` | Cookie | Admin, Customer | Detail video (Customer mendapat `access_state`, `expires_at`, `remaining_seconds`) |
| `GET` | `/api/videos/:id/thumbnail` | Cookie | Admin, Customer | Mengembalikan thumbnail JPEG hasil ekstraksi `ffmpeg` (cache lokal di `uploads/thumbnails/`, header `Cache-Control: private, no-cache`) |
| `POST` | `/api/videos` | Cookie | Admin | Upload video baru (`multipart/form-data`: `file`, `title`, `description`, `status`) → `201` |
| `PATCH` | `/api/videos/:id` | Cookie | Admin | Ubah metadata dan/atau ganti file video (`multipart/form-data`) |
| `DELETE` | `/api/videos/:id` | Cookie | Admin | *Soft-delete* video, auto-reject request `pending` terkait, dan hapus file fisik + thumbnail |

### Permintaan Akses (`/api/requests`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/requests` | Cookie | Admin, Customer | Daftar permintaan (`?status=&page=1&limit=10`). Customer hanya melihat milik sendiri |
| `POST` | `/api/requests` | Cookie | Customer | Ajukan akses menonton (`video_id`, `note` opsional maks. 255 karakter) → `201`. Mengembalikan `409` jika sudah ada request `pending` atau grant `active` |
| `PATCH` | `/api/requests/:id/cancel` | Cookie | Customer | Batalkan permintaan `pending` milik sendiri |
| `PATCH` | `/api/requests/:id/approve` | Cookie | Admin | Setujui permintaan dalam transaksi atomik (`duration_minutes`: 1–43200 atau `expires_at` ISO datetime maks. 30 hari) dan buat `access_grant` |
| `PATCH` | `/api/requests/:id/reject` | Cookie | Admin | Tolak permintaan (`admin_note` opsional maks. 255 karakter) |

### Izin Menonton (`/api/grants`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/grants` | Cookie | Admin | Daftar seluruh grant (`?status=active\|expired\|revoked&page=1&limit=10`) |
| `GET` | `/api/grants/my` | Cookie | Customer | Daftar grant milik customer yang sedang login |
| `PATCH` | `/api/grants/:id/extend` | Cookie | Admin | Perpanjang masa berlaku grant (`duration_minutes`: 1–43200) |
| `PATCH` | `/api/grants/:id/revoke` | Cookie | Admin | Cabut grant seketika (`revoked_at`, `revoked_by`) |

### Video Streaming (`/api/stream`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/stream/:videoId` | Cookie | Admin, Customer | Streaming video private. Mendukung header `Range: bytes=start-end` (`206 Partial Content`), full stream (`200`), atau `416` untuk range tidak valid. Customer tanpa izin aktif ditolak dengan `403` (`ACCESS_DENIED`, `ACCESS_EXPIRED`, atau `ACCESS_REVOKED`) |

### Administrasi & Logging (`/api/admin`)
| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/admin/stats` | Cookie | Admin | Ringkasan metrik dasbor, permintaan terbaru, dan log pemutaran terbaru |
| `GET` | `/api/admin/audit-logs` | Cookie | Admin | Daftar audit log (`?page=1&limit=20&action=`) |
| `GET` | `/api/admin/watch-logs` | Cookie | Admin | Daftar watch log (`?page=1&limit=20&event=start\|denied`) |

---

## 16. Mekanisme Upload & Streaming Video

### Upload Video (`backend/src/middleware/upload.ts` & `videos.service.ts`)
1. File diterima oleh Multer `diskStorage` pada field `file` dengan batas `MAX_UPLOAD_MB` (default `500 MB`), maksimal `1` file per request.
2. Penyaringan ekstensi & MIME hanya mengizinkan `.mp4` (`video/mp4`) dan `.webm` (`video/webm`).
3. Nama file di disk diganti dengan **UUID v4** (`crypto.randomUUID() + ext`) sehingga nama file asli pengguna tidak dipakai sebagai path disk.
4. Setelah file tersimpan, `validateVideoMagicBytes` memeriksa *file signature* aktual (`ftyp` pada offset 4 untuk MP4, atau EBML `0x1A 0x45 0xDF 0xA3` pada offset 0 untuk WebM). Jika tidak valid atau insert database gagal, file langsung dihapus dari disk.
5. Jika file video diganti melalui `PATCH /api/videos/:id`, file lama dan thumbnail cache-nya dihapus, serta frontend memakai query *cache-buster* `?v=<updated_at>` agar thumbnail terbaru langsung dimuat.

### Streaming Video (`backend/src/modules/stream/stream.service.ts`)
1. Endpoint `/api/stream/:videoId` dilindungi `requireAuth`.
2. Untuk `customer`, server memeriksa status video (`published`) dan keberadaan `access_grant` yang memenuhi `starts_at <= now`, `expires_at > now`, dan `revoked_at IS NULL`.
3. Jika tidak ditemukan grant aktif, server mencatat event `denied` ke `watch_logs` dan mengembalikan:
   - `403 ACCESS_REVOKED` jika pernah memiliki grant yang dicabut.
   - `403 ACCESS_EXPIRED` jika grant terakhir telah kedaluwarsa.
   - `403 ACCESS_DENIED` jika belum pernah memiliki izin atau video berstatus `draft`.
4. Jika valid, server mengirim stream dengan header `Accept-Ranges: bytes`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, dan `Content-Disposition: inline`.
5. Event `start` dicatat ke `watch_logs` saat pemutaran dimulai (`start === 0` pada Range request atau full stream `200`). Stream file otomatis di-destroy jika koneksi klien terputus (`res.on('close')`).

---

## 17. Pengujian (Testing)

Proyek ini memiliki **4 file pengujian otomatis** di `backend/tests/` menggunakan **Vitest** dan **Supertest** (menggunakan `request.agent(app)` berbasis cookie `httpOnly`):

| File Test | Jumlah Skenario | Cakupan Utama |
|---|---|---|
| `backend/tests/auth.test.ts` | 6 | Validasi input login (`400`), kredensial salah (`401`), login cookie-only tanpa `token` di body JSON, atribut `Set-Cookie`, `/auth/me`, dan rate limit login `429` |
| `backend/tests/business.test.ts` | 7 | RBAC Admin vs Customer, pencegahan request `pending` ganda (`409`), pembatalan & penolakan request, manajemen customer |
| `backend/tests/stream.test.ts` | 7 | Penolakan tanpa cookie (`401`), penolakan tanpa grant (`403`), Range request `206`, invalid range `416`, pencabutan grant instan (`403 ACCESS_REVOKED`) |
| `backend/tests/e2e-acceptance.test.ts` | 13 | Alur penerimaan 13 langkah dari pembuatan customer & upload video, request, approve, streaming, simulasi expiry langsung dengan mengubah kolom `expires_at` di MySQL, re-request, hingga revoke |

### Menjalankan Pengujian
> **Penting:** Test suite mengakses database yang terkonfigurasi pada `DATABASE_URL` di `backend/.env` dan memodifikasi data uji. Pastikan Anda menggunakan database lokal khusus pengujian (bukan database produksi).

```bash
cd backend
npm test
```

*Catatan verifikasi:* Pada eksekusi terakhir terhadap database MySQL lokal sebelum dokumentasi ini disusun, seluruh **4 file test (33 skenario)** lulus (`vitest run`). Pengujian frontend otomatis (unit/E2E UI) belum tersedia pada repository ini.

---

## 18. Implementasi Keamanan

Mekanisme keamanan yang benar-benar diterapkan di source code:

- **Password Hashing:** `bcryptjs` dengan cost factor `12` (`auth.service.ts`, `customers.service.ts`, `seed.ts`).
- **Autentikasi JWT Cookie `httpOnly`:** Token JWT (`HS256`) dikirim hanya lewat cookie `token` dengan opsi `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `maxAge: 8 jam`, `secure: env.NODE_ENV === 'production'`, dan `domain` opsional (`auth.controller.ts`). Token tidak disertakan di body JSON response dan `requireAuth` hanya membaca `req.cookies?.token` tanpa fallback `Authorization: Bearer`.
- **Verifikasi Pengguna Aktif pada Setiap Request:** `requireAuth` memverifikasi signature JWT sekaligus mengecek ke database bahwa user belum di-soft-delete (`deleted_at: null`) dan masih aktif (`is_active: true`).
- **Rate Limiting (`rateLimit.ts`):**
  - `loginRateLimiter` pada `POST /api/auth/login`: maksimal **10 percobaan per 15 menit per kombinasi IP + email** (mengembalikan `429 TOO_MANY_REQUESTS`).
  - `apiRateLimiter` pada `/api`: maksimal **300 request per menit per IP** (dinonaktifkan saat `NODE_ENV=test`).
- **Security Headers & CORS (`app.ts`):** Menggunakan `helmet` (dengan `crossOriginResourcePolicy: 'cross-origin'` untuk kebutuhan media streaming), whitelist `CORS_ORIGIN` dengan `credentials: true`, serta pemeriksaan header `Origin`/`Referer` untuk request mutasi (`POST`, `PATCH`, `PUT`, `DELETE`) saat `NODE_ENV=production`.
- **Proteksi Upload & Penyimpanan Private:** Validasi ekstensi, MIME type, dan *magic bytes* file; penamaan file acak UUID v4; penyimpanan di luar folder publik Next.js (`backend/uploads/`).
- **Validasi Input & Error Handling:** Validasi skema Zod di seluruh modul; global error handler menyembunyikan detail error internal saat `NODE_ENV=production` dan menerjemahkan error Prisma (`P2002`, `P2025`) agar tidak membocorkan informasi skema database.

---

## 19. Keterbatasan & Catatan Teknis

- **Tanpa DRM / Anti-Screen-Recording:** Sistem tidak mengimplementasikan enkripsi DRM (Widevine/FairPlay) atau transcoding HLS/DASH. Proteksi difokuskan pada otorisasi akses berbatas waktu di sisi server, penyimpanan private, dan pencatatan log pemutaran.
- **Next.js Edge Middleware (`frontend/src/middleware.ts`):** Middleware frontend hanya membaca payload `role` dan `exp` dari cookie JWT untuk redirect UX antar rute `/admin/*` dan `/customer/*`. Verifikasi tanda tangan kriptografis JWT dan status aktif user dilakukan oleh Express backend pada setiap panggilan API.
- **Ketergantungan `ffmpeg` untuk Thumbnail:** Ekstraksi thumbnail (`GET /api/videos/:id/thumbnail`) memanggil biner `ffmpeg` melalui `execFile`. Jika `ffmpeg` tidak terpasang di host, fitur upload & pemutaran video tetap berjalan normal, namun thumbnail otomatis akan fallback ke ikon placeholder di UI.
- **Validasi Origin CSRF:** Pemeriksaan `Origin`/`Referer` pada `backend/src/app.ts` hanya aktif saat `NODE_ENV=production`.
- **Rate Limiter In-Memory:** `express-rate-limit` menggunakan *memory store* bawaan (cocok untuk single-instance; untuk multi-instance/cluster diperlukan external store seperti Redis).
- **Dependensi `npm audit`:** Paket dengan advisory yang kompatibel pada minor/patch telah diperbarui (`multer@2.5.0`, `next@14.2.35`, `eslint-config-next@14.2.35`). Upgrade major lintas generasi (`next@16`, `zod@4`, `vitest@5`) sengaja tidak dilakukan guna menjaga kompatibilitas React 18 dan ekosistem Next.js 14.

---

## 20. Lisensi & Penggunaan

Repository ini **belum menyertakan file `LICENSE`**. Seluruh kode sumber dan dokumentasi di dalamnya disusun untuk keperluan evaluasi *technical assessment* dan pembelajaran; penggunaan di luar konteks evaluasi memerlukan izin dari pembuat proyek.

---

## 21. Informasi Technical Assessment

- **Proyek:** VIMA — Video Access Management System
- **Tujuan:** Technical Test Web Developer — CV Mediatama Solo
- **Repository:** `https://github.com/mabrsyd/vima-video-access-management`
