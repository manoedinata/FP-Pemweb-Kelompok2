# StudentHub ITS: Frontend

SPA React 19 + Vite 8, routing dengan React Router 8, styling dengan Tailwind CSS 4. Panduan visual ada di [`DESIGN.md`](../DESIGN.md) di root repo.

## Menjalankan

Dari root repo:

```bash
npm install
npm run dev              # API + frontend sekaligus (disarankan)
npm run dev:frontend     # frontend saja, http://localhost:5173
```

Vite meneruskan request `/api` ke `http://localhost:3000` (lihat `vite.config.js`), jadi API harus berjalan agar halaman bisa memuat data. Setup API ada di [`api/README.md`](../api/README.md).

Script di `frontend/`:

| Script | Fungsi |
|---|---|
| `npm run dev` | dev server dengan HMR |
| `npm run build` | build production ke `dist/` |
| `npm run preview` | sajikan hasil build |
| `npm run lint` | lint dengan Oxlint |

Di Vercel, build root menjalankan `npm run build -w frontend` dan menyajikan `frontend/dist`; semua path selain `/api/*` diarahkan ke `index.html`.

## Struktur

```
src/
├── main.jsx          # mount app + provider
├── router.jsx        # semua route
├── index.css         # Tailwind + token tema
├── auth/             # AuthProvider, useAuth, RequireAuth, RequireAdmin
├── bookmarks/        # BookmarkProvider: status simpan kegiatan
├── layouts/          # RootLayout, Navbar, Footer, DashboardLayout, AdminLayout
├── components/       # komponen bersama (ActivityCard, FormField, StatusBadge, ...)
├── lib/              # helper: api(), kategori, format tanggal, status pendaftaran
└── pages/
    ├── dashboard/    # halaman dashboard pengguna dan Penyelenggara
    └── admin/        # halaman admin
```

## Memanggil API

Pakai `api()` dari `src/lib/api.js`, jangan `fetch` langsung:

```js
import { api, ApiError } from '../lib/api'

const user = await api('/auth/login', { method: 'POST', body: { email, password } })
```

`api()` menambahkan prefix `/api`, mengirim cookie (`credentials: 'include'`), dan melempar `ApiError` bila respons tidak OK. `ApiError` membawa `status`, `message`, dan `errors` (error per field dari API) yang bisa langsung ditampilkan di form.

## Autentikasi

Sesi disimpan di cookie `httpOnly` yang dipasang API. `AuthProvider` memanggil `/api/auth/me` saat app dimuat dan menahan render sampai status sesi diketahui. Pakai `useAuth()` untuk membaca user yang login.

Route yang butuh login dibungkus `RequireAuth`; route admin dibungkus `RequireAdmin`. Pengguna yang belum login diarahkan ke `/login?next=...` dan kembali ke halaman asal setelah login.

## Halaman

| Path | Halaman | Akses |
|---|---|---|
| `/` | Beranda | publik |
| `/cari` | Pencarian kegiatan | publik |
| `/kategori/:kategori` | Kegiatan per kategori | publik |
| `/kegiatan/:id` | Detail kegiatan | publik |
| `/apresiasits` | Galeri prestasi terverifikasi | publik |
| `/apresiasits/:id` | Detail prestasi | publik |
| `/penyelenggara/:slug` | Profil Penyelenggara | publik |
| `/u/:id` | Profil pengguna | publik |
| `/login`, `/register` | Masuk dan daftar akun | publik |
| `/profil` | Profil saya | login |
| `/dashboard/pendaftaran` | Pendaftaran saya | login |
| `/dashboard/tersimpan` | Kegiatan tersimpan | login |
| `/dashboard/prestasi` | Prestasi saya | login |
| `/dashboard/penyelenggara` | Penyelenggara saya dan undangan | login |
| `/dashboard/penyelenggara/:orgId` | Kelola Penyelenggara dan kegiatannya | anggota |
| `/dashboard/penyelenggara/:orgId/anggota` | Kelola anggota | anggota |
| `/dashboard/penyelenggara/:orgId/kegiatan/baru` | Buat kegiatan | anggota |
| `/dashboard/penyelenggara/:orgId/kegiatan/:activityId/edit` | Ubah kegiatan | anggota |
| `/dashboard/penyelenggara/:orgId/kegiatan/:activityId/pendaftar` | Kelola pendaftar | anggota |
| `/admin` | Antrean verifikasi prestasi | admin |
| `/admin/moderasi` | Moderasi kegiatan dan Penyelenggara | admin |
| `/admin/pengguna` | Kelola pengguna | admin |

Akses "anggota" dicek oleh API; frontend menampilkan pesan error bila pengguna bukan anggota.
