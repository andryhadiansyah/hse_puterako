const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const ROOT_DIR = path.resolve(__dirname, '..', '..');

const env = {
  rootDir: ROOT_DIR,
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',

  // Catatan: untuk production, wajib set JWT_SECRET di file .env
  jwtSecret:
    process.env.JWT_SECRET ||
    'dev-only-hse-puterako-secret-change-this-in-production-env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',

  // Akun admin awal (Super Admin)
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'AdminHSE2026!',
  adminFullName: process.env.ADMIN_FULL_NAME || 'Administrator HSE',

  // Akun default tambahan (Petugas HSE & Viewer / Direksi)
  officerUsername: process.env.OFFICER_USERNAME || 'petugas_hse',
  officerPassword: process.env.OFFICER_PASSWORD || 'PetugasHSE2026!',
  officerFullName: process.env.OFFICER_FULL_NAME || 'Petugas HSE Lapangan',

  viewerUsername: process.env.VIEWER_USERNAME || 'direksi',
  viewerPassword: process.env.VIEWER_PASSWORD || 'DireksiHSE2026!',
  viewerFullName: process.env.VIEWER_FULL_NAME || 'Direksi / Manajemen',

  corsOrigin: process.env.CORS_ORIGIN || '*',
  maxUploadMb: Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 10),

  // Nomor WhatsApp hotline HSE (format internasional tanpa "+", contoh: 62895326768577)
  whatsappHotline: (process.env.WHATSAPP_HOTLINE || '62895326768577').replace(/\D/g, ''),

  // Email tujuan notifikasi laporan K3 (tombol Kirim Email / mailto)
  alertEmail: (process.env.ALERT_EMAIL || 'hse.department@puterako.co.id').trim(),

  // (Opsional) Webhook untuk kirim notif otomatis (misal n8n / Make / Fonnte / Slack)
  alertWebhookUrl: (process.env.ALERT_WEBHOOK_URL || '').trim(),

  // (Opsional) Google Gemini API Key untuk balasan AI Live Chat (kosong = pakai AI lokal bawaan)
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim(),

  dbPath: path.resolve(ROOT_DIR, process.env.DB_PATH || 'data/hse.db'),
  uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'uploads'),
  reportsUploadDir: path.resolve(
    ROOT_DIR,
    process.env.UPLOAD_DIR || 'uploads',
    'reports'
  ),
  smk3UploadDir: path.resolve(
    ROOT_DIR,
    process.env.UPLOAD_DIR || 'uploads',
    'smk3'
  ),
};

// Opsi dropdown yang dipakai validasi backend (bisa lu tambah/ubah di sini)
const ALLOWED_REPORT_TYPES = [
  'Laporan Inspeksi K3',
  'Laporan Hazard (Unsafe Act/Condition)',
  'Daftar Hadir Toolbox Meeting',
  'Dokumen Audit / Checklist SMK3',
  'Izin Kerja Berbahaya (PTW)',
];

const ALLOWED_DEPARTMENTS = [
  'Operasional & Produksi',
  'Engineering & Maintenance',
  'HSE & K3',
  'Logistik & Gudang',
  'HRGA & Umum',
];

const ALLOWED_RISK_LEVELS = ['Rendah', 'Sedang', 'Tinggi'];
const ALLOWED_REPORT_STATUSES = ['Open', 'In Progress', 'Closed'];
const ALLOWED_KPI_STATUSES = ['Aman', 'Waspada', 'Siaga'];
const ALLOWED_ACTIVITY_CATEGORIES = ['harian', 'inspeksi', 'pelatihan'];

module.exports = {
  env,
  ALLOWED_REPORT_TYPES,
  ALLOWED_DEPARTMENTS,
  ALLOWED_RISK_LEVELS,
  ALLOWED_REPORT_STATUSES,
  ALLOWED_KPI_STATUSES,
  ALLOWED_ACTIVITY_CATEGORIES,
};
