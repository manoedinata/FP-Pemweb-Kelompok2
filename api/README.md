# StudentHub ITS: API

REST API untuk StudentHub ITS. Express 5 + Prisma 7 (PostgreSQL, driver adapter `@prisma/adapter-pg`). Di lokal berjalan sebagai server Express biasa (`_server.js`); di Vercel, `index.js` dipakai langsung sebagai satu Vercel Function, dan `vercel.json` meneruskan semua `/api/*` ke sana.

## Struktur

```
api/
├── index.js          # app Express: middleware + mount semua router di /api
├── _server.js        # entry lokal (dotenv + app.listen), port 3000
├── _lib/
│   ├── auth.js       # cookie JWT, requireAuth, requireAdmin, requireOrgMember
│   └── prisma.js     # PrismaClient dengan adapter pg
├── _routes/          # satu file per fitur, *.test.js di sebelahnya
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.js       # data demo
└── .config/prisma.ts # konfigurasi Prisma CLI (koneksi migrasi)
```

Folder berawalan `_` tidak dijadikan function terpisah oleh Vercel.

## Menjalankan

Dari root repo:

```bash
npm install                      # juga menjalankan prisma generate
cp api/.env.example api/.env
npm run db:migrate -w api        # prisma migrate dev
npm run db:seed -w api           # opsional: data demo, lihat README root
npm run dev:api                  # http://localhost:3000, auto-reload
```

`npm run dev` di root menjalankan API dan frontend bersamaan.

Script lain di `api/`:

| Script | Fungsi |
|---|---|
| `npm start` | jalankan server tanpa watch |
| `npm test` | test dengan `node --test` |
| `npm run db:studio` | buka Prisma Studio |

### Environment

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | URL pooled, dipakai aplikasi saat runtime |
| `DIRECT_URL` | URL direct, dipakai Prisma CLI untuk migrasi (fallback ke `DATABASE_URL`) |
| `JWT_SECRET` | secret tanda tangan JWT, minimal 32 karakter: `openssl rand -base64 48` |
| `PORT` | opsional, default `3000` |

## Autentikasi

Login dan register memasang cookie `token` (JWT, `httpOnly`, `sameSite=lax`, `secure` di production) yang berlaku 7 hari. Setiap request terautentikasi memuat ulang user dari database, sehingga akun yang dinonaktifkan admin langsung kehilangan akses.

Middleware di `_lib/auth.js`:

- `requireAuth`: wajib login, mengisi `req.user`.
- `requireAdmin`: wajib login dengan `role = ADMIN`.
- `requireOrgMember(role?)`: wajib anggota Penyelenggara `req.params.id`; `requireOrgMember('OWNER')` khusus owner. Mengisi `req.membership`.

## Format respons

JSON. Error berbentuk `{ "error": "pesan" }`, ditambah `errors: { field: "pesan" }` untuk error validasi per field. Status yang dipakai: `400` validasi, `401` belum login, `403` tidak punya akses, `404` tidak ditemukan, `409` konflik, `500` error server.

## Endpoint

Semua path di bawah diawali `/api`. Kolom Akses: **publik**, **login**, **anggota** (anggota Penyelenggara), **owner** (owner Penyelenggara), **admin**.

### Health dan auth

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/health` | publik | cek API hidup |
| GET | `/health/db` | publik | cek koneksi database |
| POST | `/auth/register` | publik | daftar akun mahasiswa, langsung login |
| POST | `/auth/login` | publik | login dengan email + password |
| POST | `/auth/logout` | publik | hapus cookie |
| GET | `/auth/me` | login | user yang sedang login |

### Kegiatan

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/activities` | publik | daftar kegiatan, lihat query di bawah |
| GET | `/activities/:id` | publik | detail kegiatan |
| POST | `/organizations/:id/activities` | anggota | buat kegiatan |
| PUT | `/activities/:id` | anggota | ubah kegiatan |
| DELETE | `/activities/:id` | anggota | hapus kegiatan (ditolak bila sudah ada pendaftar) |

Query `GET /activities`:

| Param | Nilai |
|---|---|
| `category` | `EVENT`, `SCHOLARSHIP`, `SEMINAR`, `COMPETITION`, atau `ALL` |
| `q` | kata kunci pencarian |
| `status` | `open` atau `closed` (status pendaftaran) |
| `from`, `to` | rentang tanggal |
| `org` | slug Penyelenggara |
| `upcoming` | `true` untuk menyembunyikan kegiatan yang sudah lewat |
| `sort` | `default`, `newest`, `deadline` |
| `page`, `limit` | paginasi, `limit` default 12, maksimal 50 |

### Pendaftaran dan bookmark

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/activities/:id/registrations` | login | daftar ke kegiatan (daftar ulang setelah batal memakai baris yang sama) |
| DELETE | `/registrations/:id` | login | batalkan pendaftaran sendiri |
| GET | `/me/registrations` | login | pendaftaran saya |
| GET | `/activities/:id/registrations` | anggota | daftar pendaftar kegiatan |
| PATCH | `/registrations/:id` | anggota | ubah status pendaftar + catatan penyelenggara |
| POST | `/activities/:id/bookmark` | login | simpan kegiatan |
| DELETE | `/activities/:id/bookmark` | login | hapus simpanan |
| GET | `/me/bookmarks` | login | kegiatan tersimpan |

### Penyelenggara dan anggota

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/organizations` | publik | daftar Penyelenggara |
| GET | `/organizations/:slug` | publik | profil Penyelenggara |
| POST | `/organizations` | login | buat Penyelenggara, pembuat jadi owner |
| PUT | `/organizations/:id` | owner | ubah profil |
| GET | `/me/organizations` | login | Penyelenggara yang saya ikuti |
| GET | `/me/organizations/:id` | anggota | detail untuk dashboard |
| GET | `/organizations/:id/members` | anggota | daftar anggota |
| POST | `/organizations/:id/invites` | owner | undang via email (akun harus sudah ada) |
| DELETE | `/organizations/:id/members/:userId` | anggota | keluarkan anggota atau keluar sendiri |
| GET | `/me/invites` | login | undangan masuk |
| POST | `/invites/:id/accept` | login | terima undangan |
| POST | `/invites/:id/decline` | login | tolak undangan |

### Prestasi dan pengguna

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/achievements` | publik | prestasi terverifikasi (ApresiasITS) |
| GET | `/achievements/:id` | publik | detail prestasi |
| POST | `/achievements` | login | ajukan prestasi, status awal `PENDING` |
| PUT | `/achievements/:id` | login | ubah prestasi sendiri |
| GET | `/me/achievements` | login | prestasi saya, semua status |
| GET | `/users/:id` | publik | profil publik pengguna |
| PUT | `/me` | login | ubah profil |
| PUT | `/me/password` | login | ganti password |

### Admin

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/admin/achievements` | admin | antrean verifikasi prestasi |
| PATCH | `/admin/achievements/:id` | admin | verifikasi atau tolak (dengan alasan) |
| GET | `/admin/activities` | admin | semua kegiatan untuk moderasi |
| PATCH | `/admin/activities/:id` | admin | sembunyikan / tampilkan kegiatan |
| GET | `/admin/organizations` | admin | semua Penyelenggara untuk moderasi |
| PATCH | `/admin/organizations/:id` | admin | sembunyikan / tampilkan Penyelenggara |
| GET | `/admin/users` | admin | daftar pengguna |
| PATCH | `/admin/users/:id` | admin | aktifkan / nonaktifkan akun |

## Database

Sumber kebenaran skema ada di [`prisma/schema.prisma`](prisma/schema.prisma). Setelah mengubah skema, buat migrasi dengan `npm run db:migrate -w api`.

### ERD

```mermaid
erDiagram
    User ||--o{ OrganizationMember : "menjadi anggota"
    Organization ||--o{ OrganizationMember : "punya anggota"
    Organization ||--o{ OrganizationInvite : "mengirim"
    User ||--o{ OrganizationInvite : "diundang (Invitee)"
    User ||--o{ OrganizationInvite : "mengundang (Inviter)"
    Organization ||--o{ Activity : "menyelenggarakan"
    User |o--o{ Activity : "membuat"
    Activity ||--o{ Registration : "punya pendaftar"
    User ||--o{ Registration : "mendaftar"
    Activity ||--o{ Bookmark : "disimpan"
    User ||--o{ Bookmark : "menyimpan"
    User ||--o{ Achievement : "memiliki (AchievementOwner)"
    User |o--o{ Achievement : "memverifikasi (AchievementVerifier)"

    User {
        Int id PK
        String name
        String nrp UK
        String email UK
        String passwordHash
        Role role "STUDENT | ADMIN"
        Boolean isActive
        String department "nullable"
        Int batchYear "nullable, angkatan"
        String phone "nullable"
        String photoUrl "nullable"
        String bio "nullable"
        DateTime createdAt
        DateTime updatedAt
    }

    Organization {
        Int id PK
        String name
        String slug UK
        String description "nullable"
        String logoUrl "nullable"
        String contact "nullable"
        Boolean isHidden
        DateTime createdAt
        DateTime updatedAt
    }

    OrganizationMember {
        Int organizationId PK,FK
        Int userId PK,FK
        OrgRole role "OWNER | MEMBER"
        DateTime joinedAt
    }

    OrganizationInvite {
        Int id PK
        Int organizationId FK
        Int userId FK "yang diundang"
        Int invitedById FK "yang mengundang"
        InviteStatus status "PENDING | ACCEPTED | DECLINED"
        DateTime createdAt
        DateTime respondedAt "nullable"
    }

    Activity {
        Int id PK
        Int organizationId FK
        Int createdById FK "nullable"
        String title
        ActivityCategory category "EVENT | SCHOLARSHIP | SEMINAR | COMPETITION"
        String posterUrl "nullable"
        String summary
        String description
        String requirements "nullable"
        DateTime startDate
        DateTime endDate "nullable"
        String location "nullable"
        Boolean registrationEnabled
        Boolean registrationClosed
        DateTime registrationDeadline "nullable"
        Int quota "nullable = tanpa batas"
        String externalUrl "nullable"
        String contactPerson "nullable"
        Boolean isHidden
        DateTime createdAt
        DateTime updatedAt
    }

    Registration {
        Int id PK
        Int activityId FK "unik bersama userId"
        Int userId FK
        RegistrationStatus status "PENDING | ACCEPTED | REJECTED | COMPLETED | CANCELLED"
        String note "nullable"
        String organizerNote "nullable"
        DateTime createdAt
        DateTime updatedAt
    }

    Bookmark {
        Int activityId FK "unik bersama userId"
        Int userId FK
        DateTime createdAt
    }

    Achievement {
        Int id PK
        Int userId FK
        String title
        String competitionName
        String competitionOrganizer
        AchievementLevel level "DEPARTMENT | INSTITUTE | REGIONAL | NATIONAL | INTERNATIONAL"
        String rank
        DateTime date
        String description "nullable"
        String photoUrl "nullable"
        String certificateUrl
        AchievementStatus status "PENDING | VERIFIED | REJECTED"
        String rejectionReason "nullable"
        DateTime reviewedAt "nullable"
        Int verifiedById FK "nullable"
        DateTime createdAt
        DateTime updatedAt
    }
```

### Aturan hapus

- Hapus `User` atau `Organization` ikut menghapus keanggotaan, undangan, bookmark, pendaftaran, dan prestasi miliknya (`Cascade`).
- Hapus `Organization` ikut menghapus kegiatannya, sehingga gagal bila salah satu kegiatannya sudah punya pendaftar.
- `Registration.activity` memakai `Restrict`: kegiatan yang sudah punya pendaftar tidak bisa dihapus.
- `Activity.createdBy` dan `Achievement.verifiedBy` memakai `SetNull`: data tetap ada bila user pembuat/verifikator dihapus.

## Test

```bash
npm test -w api
```

Test berada di sebelah route-nya (`_routes/*.test.js`) dan memakai runner bawaan Node (`node:test`). Prisma di-stub, jadi tidak butuh database.
