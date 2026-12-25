-- =========================================================
-- SKEMA DATABASE SQLITE - PORTAL HSE PT PUTERAKO INTI BUANA
-- Mudah dibaca dan dimodifikasi sesuai kebutuhan perusahaan.
-- =========================================================

-- 1. Tabel Pengguna / Admin HSE
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. Tabel KPI K3 (1 baris utama dengan id = 1)
CREATE TABLE IF NOT EXISTS kpi_metrics (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  status_label TEXT NOT NULL DEFAULT 'Aman',
  safe_work_hours INTEGER NOT NULL DEFAULT 1482500,
  lti_cases INTEGER NOT NULL DEFAULT 0,
  apd_compliance REAL NOT NULL DEFAULT 99.4,
  audit_score REAL NOT NULL DEFAULT 94.8,
  updated_by TEXT NOT NULL DEFAULT 'Sistem',
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 3. Tabel Kegiatan Rutin HSE
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('harian', 'inspeksi', 'pelatihan')),
  category_label TEXT NOT NULL,
  schedule TEXT NOT NULL,
  summary TEXT NOT NULL,
  detail TEXT NOT NULL,
  icon_class TEXT NOT NULL DEFAULT 'fa-solid fa-shield-halved',
  icon_color_class TEXT NOT NULL DEFAULT 'text-gold-500',
  gradient_class TEXT NOT NULL DEFAULT 'from-navy-900 to-navy-700',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 4. Tabel Dokumen Induk & SOP SMK3
CREATE TABLE IF NOT EXISTS smk3_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  doc_code TEXT NOT NULL UNIQUE,
  file_type TEXT NOT NULL DEFAULT 'PDF',
  file_size_label TEXT NOT NULL DEFAULT '-',
  original_filename TEXT NOT NULL,
  stored_filename TEXT,
  mime_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 5. Tabel Arsip Laporan & Upload Dokumen HSE (Fitur Utama)
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_code TEXT UNIQUE,
  tanggal TEXT NOT NULL,
  pelapor TEXT NOT NULL,
  departemen TEXT NOT NULL,
  jenis TEXT NOT NULL,
  lokasi TEXT NOT NULL,
  risiko TEXT NOT NULL CHECK (risiko IN ('Rendah', 'Sedang', 'Tinggi')),
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Closed')),
  deskripsi TEXT NOT NULL,
  catatan_tindak_lanjut TEXT NOT NULL DEFAULT '',
  original_filename TEXT NOT NULL,
  stored_filename TEXT,
  mime_type TEXT,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  closed_at TEXT,
  closed_by TEXT,
  close_original_filename TEXT,
  close_stored_filename TEXT,
  close_mime_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_reports_tanggal ON reports(tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_reports_risiko ON reports(risiko);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_departemen ON reports(departemen);

-- 6. Tabel Ruang Chat HSE (Status mode: 'ai' -> 'human' saat user minta Admin)
CREATE TABLE IF NOT EXISTS chat_rooms (
  room_id TEXT PRIMARY KEY,
  user_name TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '-',
  mode TEXT NOT NULL DEFAULT 'ai' CHECK (mode IN ('ai', 'human')),
  handed_off_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 7. Tabel Live Chat HSE (Real-Time via Server-Sent Events)
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '-',
  sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'ai', 'admin')),
  message TEXT NOT NULL,
  is_read_by_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_chat_room ON chat_messages(room_id, id ASC);
CREATE INDEX IF NOT EXISTS idx_chat_unread ON chat_messages(sender_role, is_read_by_admin);

-- 8. Tabel Permit to Work (PTW) Digital + Approval Alur Kerja
CREATE TABLE IF NOT EXISTS permits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  permit_code TEXT NOT NULL UNIQUE,
  work_type TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  department TEXT NOT NULL,
  location TEXT NOT NULL,
  work_description TEXT NOT NULL,
  start_datetime TEXT NOT NULL,
  end_datetime TEXT NOT NULL,
  checklist_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Closed')),
  reviewed_by TEXT,
  reviewed_at TEXT,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_permits_status ON permits(status);

-- 9. Tabel Monitoring Sertifikat, SIO, MCU & Aset APAR (Expiry Alert H-30)
CREATE TABLE IF NOT EXISTS compliance_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  code_ref TEXT NOT NULL DEFAULT '',
  owner_or_location TEXT NOT NULL,
  issued_date TEXT,
  expiry_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_compliance_expiry ON compliance_items(expiry_date ASC);

-- 10. Tabel Absensi Toolbox Meeting (P5M) + Tanda Tangan Digital
CREATE TABLE IF NOT EXISTS tbm_attendances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  meeting_date TEXT NOT NULL,
  topic TEXT NOT NULL,
  location TEXT NOT NULL,
  participant_name TEXT NOT NULL,
  department TEXT NOT NULL,
  signature_data TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_tbm_date ON tbm_attendances(meeting_date DESC);
