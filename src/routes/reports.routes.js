const fs = require('fs');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const {
  env,
  ALLOWED_REPORT_TYPES,
  ALLOWED_DEPARTMENTS,
  ALLOWED_RISK_LEVELS,
  ALLOWED_REPORT_STATUSES,
} = require('../config/env');
const { all, get, run } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');
const { uploadReportFile } = require('../middleware/upload');
const {
  sanitizeDownloadName,
  resolveSafePath,
  deleteFileIfExists,
} = require('../utils/file');
const { buildCsv } = require('../utils/csv');
const { sendReportWebhookAlert } = require('../utils/notify');

const router = express.Router();

const submitLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak pengiriman laporan dalam waktu singkat. Coba lagi nanti.',
  },
});

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createReportSchema = z.object({
  tanggal: z.string().regex(dateRegex, 'Format tanggal harus YYYY-MM-DD.'),
  pelapor: z.string().trim().min(2, 'Nama pelapor minimal 2 karakter.').max(100),
  departemen: z.enum(ALLOWED_DEPARTMENTS, {
    errorMap: () => ({ message: 'Departemen tidak valid.' }),
  }),
  jenis: z.enum(ALLOWED_REPORT_TYPES, {
    errorMap: () => ({ message: 'Jenis laporan tidak valid.' }),
  }),
  lokasi: z.string().trim().min(2, 'Lokasi area kerja wajib diisi.').max(150),
  risiko: z.enum(ALLOWED_RISK_LEVELS, {
    errorMap: () => ({ message: 'Tingkat risiko harus Rendah, Sedang, atau Tinggi.' }),
  }),
  deskripsi: z.string().trim().min(5, 'Deskripsi minimal 5 karakter.').max(2000),
});

const updateReportSchema = z.object({
  status: z.enum(ALLOWED_REPORT_STATUSES).optional(),
  risiko: z.enum(ALLOWED_RISK_LEVELS).optional(),
  lokasi: z.string().trim().min(2).max(150).optional(),
  deskripsi: z.string().trim().min(5).max(2000).optional(),
  catatanTindakLanjut: z.string().trim().max(2000).optional(),
});

function formatReport(row) {
  return {
    id: Number(row.id),
    ticketCode:
      row.ticket_code ||
      `HSE-${String(row.tanggal || new Date().getFullYear()).slice(0, 4)}-${String(row.id).padStart(4, '0')}`,
    tanggal: row.tanggal,
    pelapor: row.pelapor,
    departemen: row.departemen,
    jenis: row.jenis,
    lokasi: row.lokasi,
    risiko: row.risiko,
    status: row.status,
    deskripsi: row.deskripsi,
    catatanTindakLanjut: row.catatan_tindak_lanjut || '',
    fileName: row.original_filename,
    hasFile: Boolean(row.stored_filename),
    fileSizeBytes: Number(row.file_size_bytes || 0),
    fileUrl: row.stored_filename ? `/api/reports/${row.id}/file` : null,
    closedAt: row.closed_at || null,
    closedBy: row.closed_by || null,
    closeFileName: row.close_original_filename || null,
    hasCloseFile: Boolean(row.close_stored_filename),
    closeFileUrl: row.close_stored_filename ? `/api/reports/${row.id}/close-file` : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildFilterQuery(query) {
  const conditions = [];
  const params = [];

  if (query.risiko && ALLOWED_RISK_LEVELS.includes(query.risiko)) {
    conditions.push('risiko = ?');
    params.push(query.risiko);
  }
  if (query.status && ALLOWED_REPORT_STATUSES.includes(query.status)) {
    conditions.push('status = ?');
    params.push(query.status);
  }
  if (query.departemen && ALLOWED_DEPARTMENTS.includes(query.departemen)) {
    conditions.push('departemen = ?');
    params.push(query.departemen);
  }
  if (query.jenis && ALLOWED_REPORT_TYPES.includes(query.jenis)) {
    conditions.push('jenis = ?');
    params.push(query.jenis);
  }
  if (query.month && /^\d{4}-\d{2}$/.test(String(query.month).trim())) {
    conditions.push("strftime('%Y-%m', tanggal) = ?");
    params.push(String(query.month).trim());
  }
  if (query.search && String(query.search).trim()) {
    const keyword = `%${String(query.search).trim()}%`;
    conditions.push(
      '(pelapor LIKE ? OR lokasi LIKE ? OR jenis LIKE ? OR deskripsi LIKE ? OR original_filename LIKE ?)'
    );
    params.push(keyword, keyword, keyword, keyword, keyword);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereClause, params };
}

// GET /api/reports/export/csv  (Harus sebelum /:id)
router.get('/export/csv', (req, res) => {
  const { whereClause, params } = buildFilterQuery(req.query);
  const rows = all(
    `SELECT * FROM reports ${whereClause} ORDER BY tanggal DESC, id DESC`,
    params
  );

  const columns = [
    { key: 'ticket_code', label: 'Kode Tiket' },
    { key: 'id', label: 'ID' },
    { key: 'tanggal', label: 'Tanggal' },
    { key: 'pelapor', label: 'Pelapor' },
    { key: 'departemen', label: 'Departemen' },
    { key: 'jenis', label: 'Jenis Laporan' },
    { key: 'lokasi', label: 'Lokasi' },
    { key: 'risiko', label: 'Tingkat Risiko' },
    { key: 'status', label: 'Status' },
    { key: 'deskripsi', label: 'Deskripsi' },
    { key: 'catatan_tindak_lanjut', label: 'Catatan Tindak Lanjut' },
    { key: 'closed_at', label: 'Waktu Ditutup (Closed)' },
    { key: 'closed_by', label: 'Ditutup Oleh' },
    { key: 'close_original_filename', label: 'Bukti Penyelesaian' },
    { key: 'original_filename', label: 'Nama Lampiran' },
    { key: 'created_at', label: 'Waktu Input' },
  ];

  const csvContent = buildCsv(columns, rows);
  const filename = `Laporan_HSE_PUTERAKO_${new Date().toISOString().slice(0, 10)}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csvContent);
});

// GET /api/reports
router.get('/', (req, res) => {
  const { whereClause, params } = buildFilterQuery(req.query);
  const rows = all(
    `SELECT * FROM reports ${whereClause} ORDER BY tanggal DESC, id DESC`,
    params
  );

  const totalAll = get('SELECT COUNT(*) AS total FROM reports');
  res.json({
    success: true,
    total: Number(totalAll?.total || 0),
    count: rows.length,
    data: rows.map(formatReport),
  });
});

// GET /api/reports/track/:ticketCode (Publik — cek status laporan berdasarkan nomor tiket)
router.get('/track/:ticketCode', (req, res) => {
  const raw = String(req.params.ticketCode || '').trim().toUpperCase();
  if (!/^HSE-\d{4}-\d{1,6}$/.test(raw) && !/^HSE-\d{1,6}$/.test(raw)) {
    return res.status(400).json({
      success: false,
      message: 'Format kode tiket tidak valid (contoh: HSE-2026-0001).',
    });
  }

  let row = get('SELECT * FROM reports WHERE UPPER(ticket_code) = ?', [raw]);
  if (!row && /^HSE-\d{1,6}$/.test(raw)) {
    const id = Number(raw.replace('HSE-', ''));
    row = get('SELECT * FROM reports WHERE id = ?', [id]);
  }
  if (!row) {
    return res.status(404).json({
      success: false,
      message: `Laporan dengan kode tiket "${raw}" tidak ditemukan.`,
    });
  }

  res.json({ success: true, data: formatReport(row) });
});

// GET /api/reports/:id
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
  }

  const row = get('SELECT * FROM reports WHERE id = ?', [id]);
  if (!row) {
    return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
  }

  res.json({ success: true, data: formatReport(row) });
});

// GET /api/reports/track/:ticketCode (Publik — cek status laporan berdasarkan nomor tiket)
router.get('/track/:ticketCode', (req, res) => {
  const raw = String(req.params.ticketCode || '').trim().toUpperCase();
  if (!/^HSE-\d{4}-\d{1,6}$/.test(raw) && !/^HSE-\d{1,6}$/.test(raw)) {
    return res.status(400).json({
      success: false,
      message: 'Format kode tiket tidak valid (contoh: HSE-2026-0001).',
    });
  }

  let row = get('SELECT * FROM reports WHERE UPPER(ticket_code) = ?', [raw]);
  if (!row && /^HSE-\d{1,6}$/.test(raw)) {
    const id = Number(raw.replace('HSE-', ''));
    row = get('SELECT * FROM reports WHERE id = ?', [id]);
  }
  if (!row) {
    return res.status(404).json({
      success: false,
      message: `Laporan dengan kode tiket "${raw}" tidak ditemukan.`,
    });
  }

  res.json({ success: true, data: formatReport(row) });
});

// GET /api/reports/:id/file (Download lampiran aman)
router.get('/:id/file', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
  }

  const row = get(
    'SELECT original_filename, stored_filename, mime_type FROM reports WHERE id = ?',
    [id]
  );
  if (!row) {
    return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
  }
  if (!row.stored_filename) {
    return res.status(404).json({
      success: false,
      message: 'Laporan ini adalah data contoh dan belum memiliki file fisik di server.',
    });
  }

  const filePath = resolveSafePath(env.reportsUploadDir, row.stored_filename);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      message: 'File lampiran tidak ditemukan di server.',
    });
  }

  const downloadName = sanitizeDownloadName(row.original_filename);
  const inlineRequested = req.query.inline === '1';
  const safeInlineTypes = ['image/jpeg', 'image/png', 'application/pdf'];

  if (inlineRequested && safeInlineTypes.includes(row.mime_type)) {
    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    return res.sendFile(filePath);
  }

  res.download(filePath, downloadName);
});

// POST /api/reports (Publik — karyawan lapangan bisa langsung lapor + upload bukti)
router.post('/', submitLimiter, uploadReportFile.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Harap unggah dokumen atau foto bukti terlebih dahulu.',
      });
    }

    const parsed = createReportSchema.parse(req.body);
    const result = run(
      `INSERT INTO reports
        (tanggal, pelapor, departemen, jenis, lokasi, risiko, status, deskripsi, catatan_tindak_lanjut, original_filename, stored_filename, mime_type, file_size_bytes)
       VALUES (?, ?, ?, ?, ?, ?, 'Open', ?, '', ?, ?, ?, ?)`,
      [
        parsed.tanggal,
        parsed.pelapor,
        parsed.departemen,
        parsed.jenis,
        parsed.lokasi,
        parsed.risiko,
        parsed.deskripsi,
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
      ]
    );

    const createdId = result.lastInsertRowid;
    const year = parsed.tanggal.slice(0, 4);
    const ticketCode = `HSE-${year}-${String(createdId).padStart(4, '0')}`;
    run('UPDATE reports SET ticket_code = ? WHERE id = ?', [ticketCode, createdId]);

    const created = get('SELECT * FROM reports WHERE id = ?', [createdId]);
    const formatted = formatReport(created);

    // Kirim notif webhook opsional (jika ALERT_WEBHOOK_URL dikonfigurasi di .env)
    sendReportWebhookAlert(formatted);

    res.status(201).json({
      success: true,
      message: `Laporan berhasil dikirim! Kode Tiket: ${ticketCode}`,
      data: formatted,
    });
  } catch (err) {
    // Jika validasi gagal, hapus file yang terlanjur tersimpan
    if (req.file) {
      deleteFileIfExists(env.reportsUploadDir, req.file.filename);
    }
    next(err);
  }
});

// GET /api/reports/track/:ticketCode (Publik — cek status laporan berdasarkan nomor tiket)
router.get('/track/:ticketCode', (req, res) => {
  const raw = String(req.params.ticketCode || '').trim().toUpperCase();
  if (!/^HSE-\d{4}-\d{1,6}$/.test(raw) && !/^HSE-\d{1,6}$/.test(raw)) {
    return res.status(400).json({
      success: false,
      message: 'Format kode tiket tidak valid (contoh: HSE-2026-0001).',
    });
  }

  let row = get('SELECT * FROM reports WHERE UPPER(ticket_code) = ?', [raw]);
  if (!row && /^HSE-\d{1,6}$/.test(raw)) {
    const id = Number(raw.replace('HSE-', ''));
    row = get('SELECT * FROM reports WHERE id = ?', [id]);
  }
  if (!row) {
    return res.status(404).json({
      success: false,
      message: `Laporan dengan kode tiket "${raw}" tidak ditemukan.`,
    });
  }

  res.json({ success: true, data: formatReport(row) });
});

// GET /api/reports/:id/close-file (Download / Preview bukti penyelesaian close-out)
router.get('/:id/close-file', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
  }

  const row = get(
    'SELECT close_original_filename, close_stored_filename, close_mime_type FROM reports WHERE id = ?',
    [id]
  );
  if (!row || !row.close_stored_filename) {
    return res.status(404).json({
      success: false,
      message: 'Bukti penyelesaian laporan tidak ditemukan.',
    });
  }

  const filePath = resolveSafePath(env.reportsUploadDir, row.close_stored_filename);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      message: 'File bukti penyelesaian tidak ditemukan di server.',
    });
  }

  const downloadName = sanitizeDownloadName(row.close_original_filename);
  const inlineRequested = req.query.inline === '1';
  const safeInlineTypes = ['image/jpeg', 'image/png', 'application/pdf'];

  if (inlineRequested && safeInlineTypes.includes(row.close_mime_type)) {
    res.setHeader('Content-Type', row.close_mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    return res.sendFile(filePath);
  }

  res.download(filePath, downloadName);
});

const closeReportSchema = z.object({
  catatanTindakLanjut: z
    .string()
    .trim()
    .min(3, 'Catatan penyelesaian minimal 3 karakter.')
    .max(2000),
});

// POST /api/reports/:id/close (Admin HSE — tutup laporan + catatan & opsional foto bukti perbaikan)
router.post('/:id/close', requireAdmin, uploadReportFile.single('closeFile'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      if (req.file) deleteFileIfExists(env.reportsUploadDir, req.file.filename);
      return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
    }

    const existing = get('SELECT * FROM reports WHERE id = ?', [id]);
    if (!existing) {
      if (req.file) deleteFileIfExists(env.reportsUploadDir, req.file.filename);
      return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
    }

    const parsed = closeReportSchema.parse(req.body);
    const closedBy = req.user.fullName || req.user.username || 'Admin HSE';

    const closeOrig = req.file ? req.file.originalname : existing.close_original_filename;
    const closeStored = req.file ? req.file.filename : existing.close_stored_filename;
    const closeMime = req.file ? req.file.mimetype : existing.close_mime_type;

    run(
      `UPDATE reports
       SET status = 'Closed',
           catatan_tindak_lanjut = ?,
           closed_at = datetime('now', 'localtime'),
           closed_by = ?,
           close_original_filename = ?,
           close_stored_filename = ?,
           close_mime_type = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [parsed.catatanTindakLanjut, closedBy, closeOrig, closeStored, closeMime, id]
    );

    if (req.file && existing.close_stored_filename) {
      deleteFileIfExists(env.reportsUploadDir, existing.close_stored_filename);
    }

    const updated = get('SELECT * FROM reports WHERE id = ?', [id]);
    res.json({
      success: true,
      message: `Laporan HSE-${id} berhasil ditutup (Closed)!`,
      data: formatReport(updated),
    });
  } catch (err) {
    if (req.file) deleteFileIfExists(env.reportsUploadDir, req.file.filename);
    next(err);
  }
});

// POST /api/reports/:id/reopen (Admin HSE — buka kembali laporan yang sudah Closed)
router.post('/:id/reopen', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
  }

  const existing = get('SELECT id FROM reports WHERE id = ?', [id]);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
  }

  run(
    `UPDATE reports
     SET status = 'Open',
         closed_at = NULL,
         closed_by = NULL,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`,
    [id]
  );

  const updated = get('SELECT * FROM reports WHERE id = ?', [id]);
  res.json({
    success: true,
    message: `Laporan HSE-${id} dibuka kembali (Open).`,
    data: formatReport(updated),
  });
});

// PATCH /api/reports/:id (Admin HSE — edit status, risiko, catatan tindak lanjut, dll.)
router.patch('/:id', requireAdmin, (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
    }

    const existing = get('SELECT * FROM reports WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
    }

    const parsed = updateReportSchema.parse(req.body);
    const nextStatus = parsed.status ?? existing.status;
    const nextRisiko = parsed.risiko ?? existing.risiko;
    const nextLokasi = parsed.lokasi ?? existing.lokasi;
    const nextDeskripsi = parsed.deskripsi ?? existing.deskripsi;
    const nextCatatan =
      parsed.catatanTindakLanjut !== undefined
        ? parsed.catatanTindakLanjut
        : existing.catatan_tindak_lanjut || '';

    const adminName = req.user.fullName || req.user.username || 'Admin HSE';
    let nextClosedAt = existing.closed_at || null;
    let nextClosedBy = existing.closed_by || null;
    if (nextStatus === 'Closed' && existing.status !== 'Closed') {
      nextClosedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
      nextClosedBy = adminName;
    } else if (nextStatus !== 'Closed') {
      nextClosedAt = null;
      nextClosedBy = null;
    }

    run(
      `UPDATE reports
       SET status = ?,
           risiko = ?,
           lokasi = ?,
           deskripsi = ?,
           catatan_tindak_lanjut = ?,
           closed_at = ?,
           closed_by = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [nextStatus, nextRisiko, nextLokasi, nextDeskripsi, nextCatatan, nextClosedAt, nextClosedBy, id]
    );

    const updated = get('SELECT * FROM reports WHERE id = ?', [id]);
    res.json({
      success: true,
      message: 'Laporan K3 berhasil diperbarui.',
      data: formatReport(updated),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/reports/:id (Admin HSE — hapus laporan + file lampiran)
router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID laporan tidak valid.' });
  }

  const existing = get(
    'SELECT id, stored_filename, close_stored_filename FROM reports WHERE id = ?',
    [id]
  );
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
  }

  run('DELETE FROM reports WHERE id = ?', [id]);
  if (existing.stored_filename) {
    deleteFileIfExists(env.reportsUploadDir, existing.stored_filename);
  }
  if (existing.close_stored_filename) {
    deleteFileIfExists(env.reportsUploadDir, existing.close_stored_filename);
  }

  res.json({
    success: true,
    message: 'Data laporan berhasil dihapus dari arsip.',
  });
});

module.exports = router;
