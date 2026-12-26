# TaskFlow — Team Project & Task Management System

**Live Demo**: https://task-flow-dun-five-11.vercel.app

**TaskFlow** adalah aplikasi web fullstack manajemen proyek dan tugas tim berbasis **Next.js (App Router)**, **PostgreSQL 16**, **Prisma ORM**, dan **Better Auth**. Dibangun untuk **Seleksi Magang Mandiri SEAL Batch 1 2027 — Fullstack Developer Technical Test**.

## Fitur Utama

- **Otentikasi Ganda & Sesi Aman**: Email/Password (ter-hash aman oleh Better Auth, cookie `httpOnly`) + OAuth (GitHub & Google dengan account linking) serta proteksi anti-eskalasi role (`input: false`).
- **Server-Side RBAC & Fresh Role Lookup**: Seluruh otorisasi ditegakkan di server (`src/lib/auth-guard.ts`) dengan pembacaan `role` terbaru langsung dari PostgreSQL agar perubahan role oleh Admin berlaku seketika.
- **Isolasi Proyek & Manajemen Anggota**: Pembuat proyek otomatis menjadi Owner & Member dalam 1 transaksi Prisma; hanya Owner/Admin yang dapat menambah/menghapus anggota dan mengubah/menghapus proyek.
- **Workflow Status Tugas Ketat (State Machine)**: Transisi satu arah `TODO -> IN_PROGRESS -> DONE`. Lompatan `TODO -> DONE` atau transisi mundur ditolak server dengan HTTP `422`.
- **Integritas Data Tugas**: Validasi assignee merupakan anggota proyek, validasi due date `>= hari ini` (UTC date-only; tanggal lampau yang tidak diubah tetap diizinkan saat edit), serta pencarian & filter (status, assignee, prioritas).
- **Private Attachment Upload & Download**: Disimpan di luar `public/` (`./storage/uploads/<uuid>.<ext>`), validasi ukuran <= 2 MB + ekstensi + MIME + **magic bytes** (`PDF`, `PNG`, `JPG/JPEG`, `DOCX`), unduhan eksklusif melalui endpoint terotorisasi dengan header `X-Content-Type-Options: nosniff`, dan pembersihan file fisik otomatis saat lampiran/task/proyek/user dihapus.
- **Activity Log & Admin Console**: Audit trail aktivitas per proyek serta halaman `/admin/users` khusus Admin untuk mengubah role dan menghapus akun (dengan proteksi self-demotion/self-deletion).

---

## Tech Stack

| Lapisan | Teknologi | Alasan |
| :--- | :--- | :--- |
| **Framework** | Next.js 15 (App Router) + TypeScript (`strict`) | Fullstack terpadu (RSC, Route Handlers, Middleware) dengan type-safety penuh. |
| **Database** | PostgreSQL 16 (`docker-compose.yml`) | Relasional production-grade; konsisten dijalankan lokal oleh reviewer. |
| **ORM** | Prisma ORM v6 | Schema deklaratif, migration SQL terversi, seeder idempotent. |
| **Authentication** | Better Auth (Prisma Adapter) | Email/Password + GitHub/Google OAuth native, DB sessions (`httpOnly`), custom `role`. |
| **Validation** | Zod + React Hook Form | Validasi tunggal di client & server. |
| **UI** | Tailwind CSS v4 + shadcn/ui + Lucide Icons | Minimalist Swiss UI yang cepat, aksesibel, dan responsif (desktop sidebar + mobile drawer). |
| **Testing** | Vitest | Unit test cepat untuk domain state machine, due date, magic-byte validator, dan RBAC guard. |

---

## Arsitektur Sistem & Alur Request

```mermaid
flowchart TD
    Client["Browser / API Client"] --> MW["Next.js Middleware (src/middleware.ts)<br/>Session Cookie Gate -> /login"]
    MW --> App["App Router RSC & API Route Handlers"]
    App --> Guard["RBAC Guards (src/lib/auth-guard.ts)<br/>Better Auth Session + Fresh DB Role Lookup"]
    Guard --> Domain["Pure Domain Logic (src/lib/domain/)<br/>Status State Machine · Due Date · Magic Bytes"]
    Domain --> Prisma["Prisma ORM (src/lib/prisma.ts)"]
    Domain --> Storage["Private Local Storage (src/lib/storage.ts)<br/>./storage/uploads/&lt;uuid&gt;.&lt;ext&gt;"]
    Prisma --> PG[("PostgreSQL 16<br/>Docker Compose")]
```

### Keputusan Arsitektur Kunci
1. **Defense-in-Depth RBAC**: `middleware.ts` hanya gerbang UX cepat; setiap Server Component dan Route Handler memverifikasi sesi asli dan membaca `user.role` terbaru dari PostgreSQL.
2. **Pure Domain Modules**: Aturan transisi status, validasi tanggal UTC, dan pengecekan magic bytes dipisah ke `src/lib/domain/` sehingga dipakai identik oleh API dan unit test Vitest.
3. **Private Storage & Cleanup**: File tidak pernah ditaruh di `public/`. Saat lampiran, task, proyek, atau user dihapus, seluruh `storageKey` terkait dikumpulkan terlebih dahulu dan dihapus dari disk.

---

## Database Schema & ERD

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ ACCOUNT : links
    USER ||--o{ PROJECT : owns
    USER ||--o{ PROJECT_MEMBER : joins
    USER ||--o{ TASK : assigned_to
    USER ||--o{ TASK : creates
    USER ||--o{ ATTACHMENT : uploads
    USER ||--o{ ACTIVITY_LOG : performs
    PROJECT ||--o{ PROJECT_MEMBER : has_members
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ ACTIVITY_LOG : tracks
    TASK ||--o{ ATTACHMENT : has_files

    USER {
        string id PK
        string name
        string email UK
        boolean emailVerified
        string image
        enum role "ADMIN | MEMBER"
        datetime createdAt
        datetime updatedAt
    }

    SESSION {
        string id PK
        string token UK
        string userId FK
        datetime expiresAt
        string ipAddress
        string userAgent
    }

    ACCOUNT {
        string id PK
        string accountId
        string providerId
        string userId FK
        string password
    }

    VERIFICATION {
        string id PK
        string identifier
        string value
        datetime expiresAt
    }

    PROJECT {
        string id PK
        string name
        string description
        string ownerId FK
        datetime createdAt
        datetime updatedAt
    }

    PROJECT_MEMBER {
        string id PK
        string projectId FK
        string userId FK
        datetime joinedAt
    }

    TASK {
        string id PK
        string projectId FK
        string title
        string description
        enum status "TODO | IN_PROGRESS | DONE"
        enum priority "LOW | MEDIUM | HIGH"
        datetime dueDate
        string assigneeId FK
        string createdById FK
    }

    ATTACHMENT {
        string id PK
        string taskId FK
        string uploadedById FK
        string originalName
        string storageKey UK
        string mimeType
        int sizeBytes
    }

    ACTIVITY_LOG {
        string id PK
        string projectId FK
        string actorId FK
        string action
        json metadata
        datetime createdAt
    }
```

---

## Panduan Instalasi & Menjalankan Lokal

### Prasyarat
- Node.js 20+ (disarankan Node 22/24 LTS)
- Docker & Docker Compose (untuk PostgreSQL 16)

### Langkah Setup
```bash
# 1. Clone repository
git clone https://github.com/m4ulanaash/task-flow.git
cd task-flow

# 2. Install dependencies
npm install

# 3. Salin konfigurasi environment
cp .env.example .env
# (Windows PowerShell: Copy-Item .env.example .env)
# Isi BETTER_AUTH_SECRET dengan minimal 32 karakter acak

# 4. Jalankan PostgreSQL 16 (port 5433 agar tidak bentrok dengan Postgres lokal 5432)
docker compose up -d

# 5. Jalankan Prisma migration & generate client
npx prisma migrate dev

# 6. Jalankan seeder idempotent
npx prisma db seed

# 7. Jalankan development server
npm run dev
```

Aplikasi tersedia di `http://localhost:3000`.

### Konfigurasi OAuth (Opsional / Siap Pakai)
Untuk mengaktifkan login GitHub dan/atau Google OAuth, isi variabel berikut di `.env`:
- **GitHub OAuth App** -> Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
  - `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET`
- **Google OAuth Client** -> Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
  - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`

---

## Akun Demo (Hasil Seeder)

| Peran | Email | Password | Akses Proyek Awal |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@taskflow.dev` | `Admin123!` | Semua proyek (*Website Redesign 2027*, *Mobile App MVP*) + `/admin/users` |
| **Member (Owner A)** | `budi@taskflow.dev` | `Member123!` | Owner *Website Redesign 2027* (ditolak `403` pada *Mobile App MVP* & `/admin/users`) |
| **Member (Owner B)** | `siti@taskflow.dev` | `Member123!` | Member *Website Redesign 2027*, Owner *Mobile App MVP* |

---

## Dokumentasi API

Koleksi Postman siap import tersedia di [docs/postman_collection.json](docs/postman_collection.json).  
Format respons seragam:
- **Sukses**: `{ "data": ... }`
- **Error**: `{ "error": { "code": "FORBIDDEN", "message": "...", "details"?: ... } }`

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `*` | `/api/auth/[...all]` | Public | Handler Better Auth (sign-up, sign-in, sign-out, OAuth callback, session). |
| `GET` | `/api/projects` | Auth | Daftar proyek sesuai RBAC (Member: milik/diikuti; Admin: semua). |
| `POST` | `/api/projects` | Auth | Buat proyek baru (creator otomatis jadi Owner & Member). |
| `GET` | `/api/projects/[id]` | Member / Admin | Detail proyek, anggota, statistik status task, dan activity log. |
| `PATCH` | `/api/projects/[id]` | Owner / Admin | Ubah nama/deskripsi proyek. |
| `DELETE` | `/api/projects/[id]` | Owner / Admin | Hapus proyek beserta tasks, members, dan file fisik lampiran. |
| `POST` | `/api/projects/[id]/members` | Owner / Admin | Tambah anggota proyek berdasarkan `email`. |
| `DELETE` | `/api/projects/[id]/members/[userId]` | Owner / Admin | Hapus anggota proyek (Owner tidak bisa dihapus -> `400`). |
| `GET` | `/api/projects/[id]/tasks` | Member / Admin | Daftar task dengan query `?q=&status=&assigneeId=&priority=`. |
| `POST` | `/api/projects/[id]/tasks` | Member / Admin | Buat task baru (JSON atau `multipart/form-data` + `attachment`). Status wajib `TODO`. |
| `GET` | `/api/tasks/[taskId]` | Member / Admin | Detail satu task beserta daftar lampiran. |
| `PATCH` | `/api/tasks/[taskId]` | Member / Admin | Update task / transisi status (`TODO -> IN_PROGRESS -> DONE`; lompatan -> `422`). |
| `DELETE` | `/api/tasks/[taskId]` | Member / Admin | Hapus task beserta file lampiran dari disk. |
| `POST` | `/api/tasks/[taskId]/attachments` | Member / Admin | Upload lampiran tambahan (`file`, maks 2 MB, PDF/PNG/JPG/DOCX + magic bytes). |
| `GET` | `/api/attachments/[id]/download` | Member / Admin | Unduh lampiran privat (`nosniff`, `Content-Disposition: attachment`). |
| `DELETE` | `/api/attachments/[id]` | Member / Admin | Hapus lampiran dari DB & disk. |
| `GET` | `/api/admin/users` | **Admin Only** | Daftar semua pengguna beserta statistik proyek & task. |
| `PATCH` | `/api/admin/users/[id]/role` | **Admin Only** | Ubah role pengguna (`MEMBER` <-> `ADMIN`, proteksi akun sendiri -> `400`). |
| `DELETE` | `/api/admin/users/[id]` | **Admin Only** | Hapus pengguna & file terkait (proteksi akun sendiri -> `400`). |

---

## Testing & Verifikasi

```bash
# Unit test Vitest (state machine, due date, magic-byte file validator, RBAC guard, auth schemas)
npm test

# Type check & Lint
npx tsc --noEmit
npm run lint

# Production build
npm run build

# Reset DB dari kosong (migration + seed otomatis)
npx prisma migrate reset --force
```
