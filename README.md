# StudentHub ITS

Portal informasi kegiatan dan prestasi mahasiswa ITS. Frontend React (Vite) di `frontend/`, API Express + Prisma di `api/`.

## Menjalankan lokal

```bash
npm install
cp api/.env.example api/.env   # isi DATABASE_URL, DIRECT_URL, JWT_SECRET
npm run db:migrate -w api
npm run db:seed -w api         # data demo, lihat di bawah
npm run dev                    # API + frontend sekaligus
```

## Data demo

`npm run db:seed -w api` mengisi database kosong dengan 6 akun, 3 Penyelenggara, 24 kegiatan (6 per kategori: buka, kuota penuh, ditutup, lewat deadline, tanpa pendaftaran internal, sudah lewat), pendaftaran dengan berbagai status, dan prestasi (terverifikasi, menunggu, ditolak). Tanggal kegiatan dihitung dari hari seed dijalankan.

Kalau database sudah berisi data, seed berhenti tanpa mengubah apa pun. `npm run db:seed -w api -- --reset` **menghapus semua data** lalu mengisi ulang: jangan jalankan di database yang berisi data asli.

Semua akun demo memakai password `demo12345`:

| Peran | Email | Catatan |
|---|---|---|
| Admin | `admin@studenthub.its.ac.id` | verifikasi prestasi, moderasi |
| Mahasiswa | `andi@student.its.ac.id` | owner HMIT ITS, anggota BEM ITS |
| Mahasiswa | `bunga@student.its.ac.id` | anggota HMIT ITS |
| Mahasiswa | `citra@student.its.ac.id` | owner BEM ITS, punya undangan dari Tim Robotika ITS |
| Mahasiswa | `dimas@student.its.ac.id` | owner Tim Robotika ITS |
| Mahasiswa | `eka@student.its.ac.id` | anggota BEM ITS, satu prestasi ditolak |
