const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { all, get, run } = require('../db/database');
const {
  requireAuth,
  requireOperator,
  requireSuperAdmin,
} = require('../middleware/auth');

const router = express.Router();

const ptwLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak pengajuan PTW dalam waktu singkat. Coba lagi nanti.',
  },
});

const ALLOWED_WORK_TYPES = [
  'Bekerja di Ketinggian',
  'Pekerjaan Listrik',
  'Hot Work / Pengelasan',
  'Ruang Terbatas (Confined Space)',
  'Lifting / Pengangkatan Berat',
];

const createPtwSchema = z.object({
  workType: z.enum(ALLOWED_WORK_TYPES, {
    errorMap: () => ({ message: 'Jenis pekerjaan PTW tidak valid.' }),
  }),
  applicantName: z.string().trim().min(2, 'Nama pemohon wajib diisi.').max(100),
  department: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2, 'Lokasi wajib diisi.').max(150),
  workDescription: z.string().trim().min(5, 'Uraian pekerjaan minimal 5 karakter.').max(1500),
  startDatetime: z.string().trim().min(8, 'Waktu mulai wajib diisi.').max(40),
  endDatetime: z.string().trim().min(8, 'Waktu selesai wajib diisi.').max(40),
  checklist: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
});

const reviewPtwSchema = z.object({
  status: z.enum(['Approved', 'Rejected', 'Closed']),
  reviewNote: z.string().trim().max(1000).optional(),
});

function formatPermit(row) {
  let checklist = [];
  try {
    checklist = JSON.parse(row.checklist_json || '[]');
  } catch (_err) {
    checklist = [];
  }
  return {
    id: Number(row.id),
    permitCode: row.permit_code,
    workType: row.work_type,
    applicantName: row.applicant_name,
    department: row.department,
    location: row.location,
    workDescription: row.work_description,
    startDatetime: row.start_datetime,
    endDatetime: row.end_datetime,
    checklist,
    status: row.status,
    reviewedBy: row.reviewed_by || null,
    reviewedAt: row.reviewed_at || null,
    reviewNote: row.review_note || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function generatePermitCode(id) {
  const year = new Date().getFullYear();
  return `PTW-${year}-${String(id).padStart(4, '0')}`;
}

// POST /api/permits (Publik — karyawan ajukan Permit to Work)
router.post('/', ptwLimiter, (req, res, next) => {
  try {
    const parsed = createPtwSchema.parse(req.body);
    const tempCode = `PTW-TMP-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    const result = run(
      `INSERT INTO permits
        (permit_code, work_type, applicant_name, department, location, work_description, start_datetime, end_datetime, checklist_json, status, review_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', '')`,
      [
        tempCode,
        parsed.workType,
        parsed.applicantName,
        parsed.department,
        parsed.location,
        parsed.workDescription,
        parsed.startDatetime,
        parsed.endDatetime,
        JSON.stringify(parsed.checklist),
      ]
    );

    const permitCode = generatePermitCode(result.lastInsertRowid);
    run('UPDATE permits SET permit_code = ? WHERE id = ?', [
      permitCode,
      result.lastInsertRowid,
    ]);

    const created = get('SELECT * FROM permits WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json({
      success: true,
      message: `Pengajuan PTW berhasil dikirim! Kode izin: ${permitCode}`,
      data: formatPermit(created),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/permits/track/:permitCode (Publik — cek status PTW by kode)
router.get('/track/:permitCode', (req, res) => {
  const code = String(req.params.permitCode || '').trim().toUpperCase();
  if (!/^PTW-\d{4}-\d{1,6}$/.test(code)) {
    return res.status(400).json({
      success: false,
      message: 'Format kode PTW tidak valid (contoh: PTW-2026-0001).',
    });
  }
  const row = get('SELECT * FROM permits WHERE UPPER(permit_code) = ?', [code]);
  if (!row) {
    return res.status(404).json({
      success: false,
      message: `Permit to Work dengan kode "${code}" tidak ditemukan.`,
    });
  }
  res.json({ success: true, data: formatPermit(row) });
});

// GET /api/permits (Auth: semua role admin/hse/viewer)
router.get('/', requireAuth, (req, res) => {
  const status = String(req.query.status || '').trim();
  const allowed = ['Pending', 'Approved', 'Rejected', 'Closed'];
  const rows = allowed.includes(status)
    ? all('SELECT * FROM permits WHERE status = ? ORDER BY id DESC', [status])
    : all('SELECT * FROM permits ORDER BY id DESC');

  res.json({
    success: true,
    data: rows.map(formatPermit),
  });
});

// PATCH /api/permits/:id/review (Petugas HSE / Super Admin — Approve / Reject / Close)
router.patch('/:id/review', requireOperator, (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID PTW tidak valid.' });
    }
    const existing = get('SELECT id FROM permits WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Data PTW tidak ditemukan.' });
    }

    const parsed = reviewPtwSchema.parse(req.body);
    const reviewer = req.user.fullName || req.user.username;

    run(
      `UPDATE permits
       SET status = ?,
           review_note = ?,
           reviewed_by = ?,
           reviewed_at = datetime('now', 'localtime'),
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [parsed.status, parsed.reviewNote || '', reviewer, id]
    );

    const updated = get('SELECT * FROM permits WHERE id = ?', [id]);
    res.json({
      success: true,
      message: `PTW ${updated.permit_code} diubah menjadi ${parsed.status}.`,
      data: formatPermit(updated),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/permits/:id (Khusus Super Admin)
router.delete('/:id', requireSuperAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID PTW tidak valid.' });
  }
  const result = run('DELETE FROM permits WHERE id = ?', [id]);
  if (result.changes === 0) {
    return res.status(404).json({ success: false, message: 'Data PTW tidak ditemukan.' });
  }
  res.json({ success: true, message: 'Data PTW berhasil dihapus.' });
});

module.exports = router;
