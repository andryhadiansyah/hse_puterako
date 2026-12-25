const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { all, get, run } = require('../db/database');
const { requireAuth, requireOperator } = require('../middleware/auth');

const router = express.Router();

const tbmLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak pengiriman absensi dalam waktu singkat.',
  },
});

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createTbmSchema = z.object({
  meetingDate: z.string().regex(dateRegex, 'Tanggal harus format YYYY-MM-DD.'),
  topic: z.string().trim().min(3, 'Topik P5M wajib diisi.').max(200),
  location: z.string().trim().min(2, 'Lokasi wajib diisi.').max(150),
  participantName: z.string().trim().min(2, 'Nama peserta wajib diisi.').max(100),
  department: z.string().trim().min(2).max(100),
  signatureData: z
    .string()
    .max(250000, 'Ukuran tanda tangan terlalu besar.')
    .refine(
      (val) => !val || val.startsWith('data:image/png;base64,'),
      'Format tanda tangan tidak valid.'
    )
    .default(''),
});

function formatTbm(row) {
  return {
    id: Number(row.id),
    meetingDate: row.meeting_date,
    topic: row.topic,
    location: row.location,
    participantName: row.participant_name,
    department: row.department,
    signatureData: row.signature_data || '',
    createdAt: row.created_at,
  };
}

// POST /api/tbm (Publik — pekerja absen Toolbox Meeting P5M + tanda tangan digital)
router.post('/', tbmLimiter, (req, res, next) => {
  try {
    const parsed = createTbmSchema.parse(req.body);
    const result = run(
      `INSERT INTO tbm_attendances (meeting_date, topic, location, participant_name, department, signature_data)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        parsed.meetingDate,
        parsed.topic,
        parsed.location,
        parsed.participantName,
        parsed.department,
        parsed.signatureData,
      ]
    );
    const created = get('SELECT * FROM tbm_attendances WHERE id = ?', [
      result.lastInsertRowid,
    ]);
    res.status(201).json({
      success: true,
      message: `Absensi P5M atas nama ${parsed.participantName} berhasil dicatat!`,
      data: formatTbm(created),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/tbm?date=YYYY-MM-DD (Auth: Admin / Petugas HSE / Viewer)
router.get('/', requireAuth, (req, res) => {
  const date = String(req.query.date || '').trim();
  const rows = dateRegex.test(date)
    ? all(
        'SELECT * FROM tbm_attendances WHERE meeting_date = ? ORDER BY id DESC',
        [date]
      )
    : all('SELECT * FROM tbm_attendances ORDER BY meeting_date DESC, id DESC LIMIT 200');

  res.json({
    success: true,
    count: rows.length,
    data: rows.map(formatTbm),
  });
});

// DELETE /api/tbm/:id
router.delete('/:id', requireOperator, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID absensi tidak valid.' });
  }
  const result = run('DELETE FROM tbm_attendances WHERE id = ?', [id]);
  if (result.changes === 0) {
    return res.status(404).json({ success: false, message: 'Data absensi tidak ditemukan.' });
  }
  res.json({ success: true, message: 'Data absensi berhasil dihapus.' });
});

module.exports = router;
