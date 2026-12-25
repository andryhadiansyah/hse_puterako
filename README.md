# Portal & Backend HSE PT PUTERAKO INTI BUANA

Backend REST API lengkap + frontend yang sudah terhubung untuk **Portal Sistem Manajemen Keselamatan & Kesehatan Kerja (HSE) PT PUTERAKO INTI BUANA**.

Dibuat dengan **Node.js + Express + SQLite (`sql.js`)** supaya ringan, aman, nol setup database rumit di Windows (tanpa compiler C++), dan super gampang lu edit-edit sendiri.

---

## Fitur Utama

- **Portal Laporan & Upload Dokumen K3 (Publik)** — Karyawan lapangan bisa kirim laporan inspeksi, hazard report, TBM, audit SMK3, atau PTW lengkap dengan upload bukti (PDF, DOC/DOCX, XLS/XLSX, JPG/PNG maks. 10 MB, drag & drop).
- **Arsip Laporan Real-Time** — Tersimpan permanen di SQLite (`data/hse.db`), lengkap dengan fitur **cari, filter per bulan (`YYYY-MM`), departemen, risiko, status (`Open` / `In Progress` / `Closed`), preview foto/PDF langsung di modal, download lampiran aman, cetak PDF resmi (satuan & rekap), dan export CSV (rapi di Excel)**.
- **Notifikasi Risiko Tinggi, WhatsApp & Email** — Alert banner otomatis kalau ada temuan Risiko Tinggi belum `Closed`, tombol **WA / Email / Salin** instan di tiap laporan, plus webhook opsional (`ALERT_WEBHOOK_URL`) untuk auto-kirim notifikasi via Fonnte/Wablas/n8n/Make.
- **Analitik K3 & Backup Database** — Bar chart **Distribusi Risiko**, **Laporan per Departemen**, dan **Tren Bulanan (6 bulan terakhir, klik bar untuk filter bulan)**, serta tombol **Backup DB (.db)** 1 klik khusus Admin.
- **Live Chat HSE Real-Time (AI-First + Handoff Admin)** — Pertama masuk, **Asisten AI HSE** langsung membalas pertanyaan seputar SOP, cara lapor K3, KPI, kegiatan rutin, regulasi, dan kontak kantor (otomatis jalan tanpa API key; bisa di-upgrade ke Google Gemini dengan mengisi `GEMINI_API_KEY` di `.env`). Begitu user klik **Hubungi Admin**, mengetik `"hubungi admin"`, atau mendeteksi kata **darurat**, percakapan langsung disambungkan ke **Inbox Admin HSE** secara real-time via SSE (`room_mode` & badge unread). Admin juga bisa mengembalikan chat ke mode AI kapan saja.
- **Nomor Tiket & Cek Status (`HSE-YYYY-NNNN` / `PTW-YYYY-NNNN`)** — Karyawan langsung mendapat kode tiket setelah lapor dan bisa mengecek progres + bukti penyelesaian.
- **Permit to Work (PTW) Digital** — Pengajuan izin kerja berisiko tinggi (Ketinggian, Listrik, Hot Work, Ruang Terbatas, Lifting) lengkap dengan checklist K3, Approval/Reject di `/admin`, & cetak PDF resmi.
- **Monitoring Sertifikat, SIO, MCU & APAR** — Pelacakan masa berlaku dengan peringatan otomatis **H-30** dan badge `Expired`.
- **Absensi Toolbox Meeting (P5M) + Tanda Tangan Digital** — Absen via HP pakai canvas tanda tangan, rekap di `/admin`, & cetak daftar hadir PDF ber-kop PUTERAKO.
- **Generator Stiker QR Code Lokasi / APAR** — Cetak QR Code yang saat di-scan langsung mengisi kolom Lokasi di form laporan / PTW / P5M.
- **Multi-User & Role** — `super_admin` (kelola akun, backup DB, hapus PTW), `hse_officer` (tindak lanjut/approval/close), & `viewer` (lihat dashboard & cetak saja).
- **Auto-Kompres Foto & PWA** — Foto HP > 500 KB otomatis dikompres sebelum upload, dan portal bisa di-install ke Home Screen HP (`manifest.json` + `sw.js`).
- **Sync GitHub Pages Otomatis** — Jalankan `npm.cmd run sync:pages` kapan saja untuk menyalin update dari `public/` ke `docs/`.
- **Indikator Kinerja K3 (KPI) Dinamis** — Angka jam kerja aman, LTI, kepatuhan APD, skor audit, status (`Aman` / `Waspada` / `Siaga`), plus ringkasan otomatis jumlah laporan Open/In Progress/Closed.
- **Direktori Dokumen Induk & SOP SMK3** — Admin bisa upload file SOP baru, ganti file yang sudah ada, atau hapus dokumen langsung dari browser.
- **Kegiatan Rutin HSE** — Filter kategori + Admin bisa tambah/edit/hapus kartu kegiatan dari web.
- **Login Admin HSE (JWT + bcrypt)** — Karyawan bebas lapor, tapi fitur sensitif (hapus laporan, ubah status/catatan tindak lanjut, edit KPI, upload/hapus SOP, kelola kegiatan) dilindungi login Admin.
- **Keamanan Dasar Terpasang** — `helmet` security headers, `cors`, `express-rate-limit` (anti spam/brute-force), validasi input dengan `zod`, validasi ekstensi & MIME upload, nama file acak UUID di disk (anti path traversal), parameterized SQL query, escape HTML di frontend (anti XSS), dan proteksi CSV formula injection.

---

## Struktur Folder (Mudah Diedit)

```text
hse-puterako/
├── .env.example                 # Template konfigurasi (salin jadi .env)
├── package.json                 # Dependencies & script npm
├── server.js                    # Entry point Express server
├── src/
│   ├── config/env.js            # Konfigurasi & daftar opsi dropdown
│   ├── db/
│   │   ├── schema.sql           # Skema tabel database SQLite
│   │   ├── database.js          # Koneksi & auto-save SQLite (sql.js)
│   │   ├── seed.js              # Data awal otomatis
│   │   └── seed-cli.js          # Script manual: npm run seed
│   ├── middleware/
│   │   ├── auth.js              # Proteksi JWT Admin HSE
│   │   ├── upload.js            # Validasi upload Multer (ekstensi, MIME, max MB)
│   │   └── errorHandler.js      # Penanganan error terpusat
│   ├── routes/
│   │   ├── auth.routes.js       # Login, cek sesi, ganti password
│   │   ├── kpi.routes.js        # Ambil & update KPI K3
│   │   ├── reports.routes.js    # CRUD laporan, upload, download, export CSV
│   │   ├── documents.routes.js  # CRUD & upload dokumen SOP SMK3
│   │   └── activities.routes.js # CRUD kegiatan rutin HSE
│   └── utils/
│       ├── csv.js               # Export CSV UTF-8 BOM aman
│       ├── file.js              # Helper sanitasi & hapus file aman
│       ├── hseAi.js             # Asisten AI HSE (lokal + opsional Gemini API)
│       └── notify.js            # Webhook notifikasi otomatis opsional (WA/Email)
├── public/                      # Frontend yang sudah tersambung ke API
│   ├── index.html               # Portal Publik HSE (karyawan & tamu)
│   ├── admin.html               # Dashboard Admin HSE terpisah (/admin)
│   ├── css/styles.css           # Styling jam digital, chat & kop cetak PDF
│   ├── js/api.js                # Wrapper fetch ke semua endpoint /api/*
│   ├── js/app.js                # Logika UI portal publik + Live Chat AI
│   ├── js/admin.js              # Logika dashboard Admin terpisah
│   └── assets/                  # logo-puterako.jpg & kop-puterako.png
├── uploads/
│   ├── reports/                 # Penyimpanan file bukti laporan K3
│   └── smk3/                    # Penyimpanan file SOP SMK3
└── data/                        # File database SQLite (hse.db)
```

---

## Cara Menjalankan (Windows)

### 1. Install Node.js LTS (jika belum ada)
Jalankan di PowerShell atau download dari https://nodejs.org :
```powershell
winget install OpenJS.NodeJS.LTS
```
Setelah selesai, **tutup dan buka lagi** terminal / VS Code, lalu cek dengan `node -v`.

### 2. Install Dependency & Siapkan `.env`
Masuk ke folder project:
```powershell
cd C:\Users\PIBJKTLPS\.gemini\antigravity\scratch\hse-puterako
npm install
Copy-Item .env.example .env
```
> Edit file `.env` untuk mengganti `JWT_SECRET`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD` sesuai kebutuhan lu.

### 3. Jalankan Server
```powershell
npm start
```
Untuk mode edit-edit (auto restart setiap ada file yang diubah):
```powershell
npm run dev
```

Buka di browser:
- Portal Publik: `http://localhost:3000`
- Dashboard Admin HSE: `http://localhost:3000/admin`
- Cek API Health: `http://localhost:3000/api/health`

### 4. Login Admin HSE (Default)
- **Username**: `admin`
- **Password**: `AdminHSE2026!`

*(Segera ganti password lewat menu **Ganti Password** setelah login, atau ubah di `.env` sebelum database pertama kali dibuat).*

---

## Cara Menaruh Logo & File SOP Lama

1. **Logo perusahaan**: Taruh file `hse.png` lu ke `public/assets/hse.png` — otomatis menggantikan ikon helm di navbar!
2. **Dokumen SOP SMK3 lama** (`HIRADC_JSA_PT_Puterako_Inti_Buana.xlsx`, `11. Rencana tanggap darurat...pdf`, dll.): login sebagai **Admin HSE** di web, lalu klik tombol **Upload** di kartu dokumen SMK3 masing-masing. File langsung tersimpan di `uploads/smk3/` dan siap diunduh siapa saja.

---

## Daftar Endpoint REST API

| Method | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/health` | Publik | Cek status server |
| `POST` | `/api/auth/login` | Publik | Login Admin HSE (dapat JWT token) |
| `GET` | `/api/auth/me` | Admin | Cek akun admin aktif |
| `PUT` | `/api/auth/password` | Admin | Ganti password admin |
| `GET` | `/api/kpi` | Publik | Ambil KPI K3 + ringkasan laporan |
| `PUT` | `/api/kpi` | Admin | Update KPI K3 |
| `GET` | `/api/activities` | Publik | List kegiatan HSE (`?category=`) |
| `POST` | `/api/activities` | Admin | Tambah kegiatan HSE |
| `PUT` | `/api/activities/:id` | Admin | Edit kegiatan HSE |
| `DELETE` | `/api/activities/:id` | Admin | Hapus kegiatan HSE |
| `GET` | `/api/documents` | Publik | List dokumen SOP SMK3 |
| `GET` | `/api/documents/:id/file` | Publik | Download file SOP SMK3 |
| `POST` | `/api/documents` | Admin | Upload dokumen SOP baru (`multipart/form-data`, field `file`) |
| `PUT` | `/api/documents/:id/file` | Admin | Ganti file dokumen SOP |
| `DELETE` | `/api/documents/:id` | Admin | Hapus dokumen SOP |
| `GET` | `/api/reports` | Publik | List arsip laporan (`?search=&month=YYYY-MM&risiko=&status=&departemen=&jenis=`) |
| `GET` | `/api/reports/export/csv` | Publik | Export arsip laporan ke CSV |
| `GET` | `/api/reports/:id` | Publik | Detail 1 laporan |
| `GET` | `/api/reports/:id/file` | Publik | Download lampiran bukti laporan (`?inline=1` untuk preview foto/PDF) |
| `POST` | `/api/reports` | Publik | Kirim laporan + upload bukti (`multipart/form-data`, field `file`) |
| `POST` | `/api/reports/:id/close` | Admin | Tutup laporan (`Closed`) + catatan & opsional foto bukti (`closeFile`) |
| `POST` | `/api/reports/:id/reopen` | Admin | Buka kembali laporan menjadi `Open` |
| `GET` | `/api/reports/:id/close-file` | Publik | Download / preview bukti penyelesaian (`?inline=1`) |
| `PATCH` | `/api/reports/:id` | Admin | Edit laporan / ubah status / tambah catatan tindak lanjut |
| `DELETE` | `/api/reports/:id` | Admin | Hapus laporan + file fisiknya |
| `GET` | `/api/admin/backup` | Admin | Download backup database SQLite (`hse.db`) |
| `GET` | `/api/chat/messages` | Publik | Riwayat chat per `?roomId=` |
| `POST` | `/api/chat/messages` | Publik | Kirim pesan (AI membalas otomatis selama mode `'ai'`) |
| `POST` | `/api/chat/handoff` | Publik | Sambungkan percakapan ke Admin HSE (`mode: 'human'`) |
| `GET` | `/api/chat/stream` | Publik | Stream SSE real-time per `?roomId=` |
| `GET` | `/api/chat/admin/rooms` | Admin | Inbox semua percakapan + status AI/Admin + unread count |
| `PATCH` | `/api/chat/admin/rooms/:roomId/mode` | Admin | Kembalikan chat ke AI atau ambil alih Admin |
| `POST` | `/api/chat/admin/rooms/:roomId/reply` | Admin | Balas chat karyawan sebagai Admin HSE |
| `DELETE` | `/api/chat/admin/rooms/:roomId` | Admin | Hapus riwayat percakapan |

---

## Mau Edit-Edit Bagian Tertentu?

- **Tambah/ubah pilihan Departemen atau Jenis Laporan**: edit `src/config/env.js` **dan** opsi `<select>` di `public/index.html`.
- **Ubah batas ukuran upload atau format file**: edit `MAX_UPLOAD_MB` di `.env` dan `ALLOWED_MIME_BY_EXT` di `src/middleware/upload.js`.
- **Tambah kolom database baru**: edit `src/db/schema.sql`, route terkait di `src/routes/`, dan form di `public/index.html` + `public/js/app.js`.
- **Reset database ke awal**: hentikan server, hapus file `data/hse.db`, lalu jalankan `npm start` lagi.
- **Kalau nanti pakai hosting domain berbeda**: ubah `API_BASE` di `public/js/api.js` dan `CORS_ORIGIN` di `.env`.
