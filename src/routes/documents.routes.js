const fs = require('fs');
const path = require('path');
const express = require('express');
const { z } = require('zod');
const { env } = require('../config/env');
const { all, get, run } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');
const { uploadSmk3File } = require('../middleware/upload');
const {
  sanitizeDownloadName,
  resolveSafePath,
  deleteFileIfExists,
  formatFileSize,
} = require('../utils/file');

const router = express.Router();

const createDocSchema = z.object({
  title: z.string().trim().min(3, 'Judul dokumen minimal 3 karakter.').max(150),
  docCode: z.string().trim().min(2, 'Kode dokumen wajib diisi.').max(40),
});

function formatDoc(row) {
  return {
    id: Number(row.id),
    title: row.title,
    docCode: row.doc_code,
    fileType: row.file_type,
    fileSizeLabel: row.file_size_label,
    originalFilename: row.original_filename,
    hasFile: Boolean(row.stored_filename),
    downloadUrl: row.stored_filename ? `/api/documents/${row.id}/file` : null,
    createdAt: row.created_at,
  };
}

// GET /api/documents
router.get('/', (_req, res) => {
  const rows = all('SELECT * FROM smk3_documents ORDER BY id ASC');
  res.json({
    success: true,
    data: rows.map(formatDoc),
  });
});

// GET /api/documents/:id/file
router.get('/:id/file', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID dokumen tidak valid.' });
  }

  const row = get(
    'SELECT original_filename, stored_filename FROM smk3_documents WHERE id = ?',
    [id]
  );
  if (!row) {
    return res.status(404).json({ success: false, message: 'Dokumen tidak ditemukan.' });
  }
  if (!row.stored_filename) {
    return res.status(404).json({
      success: false,
      message:
        'File fisik SOP ini belum diunggah. Login sebagai Admin HSE untuk mengunggah filenya.',
    });
  }

  const filePath = resolveSafePath(env.smk3UploadDir, row.stored_filename);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      message: 'File dokumen tidak ditemukan di server.',
    });
  }

  res.download(filePath, sanitizeDownloadName(row.original_filename));
});

// POST /api/documents (Admin HSE — tambah atau unggah dokumen SOP SMK3)
router.post('/', requireAdmin, uploadSmk3File.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Harap pilih file dokumen SMK3 untuk diunggah.',
      });
    }

    const parsed = createDocSchema.parse(req.body);
    const existing = get('SELECT id FROM smk3_documents WHERE doc_code = ?', [
      parsed.docCode,
    ]);
    if (existing) {
      deleteFileIfExists(env.smk3UploadDir, req.file.filename);
      return res.status(409).json({
        success: false,
        message: `Kode dokumen "${parsed.docCode}" sudah terdaftar. Gunakan kode lain.`,
      });
    }

    const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'FILE';
    const sizeLabel = formatFileSize(req.file.size);

    const result = run(
      `INSERT INTO smk3_documents
        (title, doc_code, file_type, file_size_label, original_filename, stored_filename, mime_type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        parsed.title,
        parsed.docCode,
        ext,
        sizeLabel,
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
      ]
    );

    const created = get('SELECT * FROM smk3_documents WHERE id = ?', [
      result.lastInsertRowid,
    ]);
    res.status(201).json({
      success: true,
      message: 'Dokumen SMK3 berhasil ditambahkan.',
      data: formatDoc(created),
    });
  } catch (err) {
    if (req.file) {
      deleteFileIfExists(env.smk3UploadDir, req.file.filename);
    }
    next(err);
  }
});

// PUT /api/documents/:id/file (Admin HSE — ganti file dokumen yang sudah ada)
router.put('/:id/file', requireAdmin, uploadSmk3File.single('file'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      if (req.file) deleteFileIfExists(env.smk3UploadDir, req.file.filename);
      return res.status(400).json({ success: false, message: 'ID dokumen tidak valid.' });
    }
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Harap pilih file baru untuk mengganti dokumen.',
      });
    }

    const existing = get('SELECT id, stored_filename FROM smk3_documents WHERE id = ?', [
      id,
    ]);
    if (!existing) {
      deleteFileIfExists(env.smk3UploadDir, req.file.filename);
      return res.status(404).json({ success: false, message: 'Dokumen tidak ditemukan.' });
    }

    const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'FILE';
    const sizeLabel = formatFileSize(req.file.size);

    run(
      `UPDATE smk3_documents
       SET file_type = ?,
           file_size_label = ?,
           original_filename = ?,
           stored_filename = ?,
           mime_type = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [ext, sizeLabel, req.file.originalname, req.file.filename, req.file.mimetype, id]
    );

    if (existing.stored_filename) {
      deleteFileIfExists(env.smk3UploadDir, existing.stored_filename);
    }

    const updated = get('SELECT * FROM smk3_documents WHERE id = ?', [id]);
    res.json({
      success: true,
      message: 'File dokumen SMK3 berhasil diperbarui.',
      data: formatDoc(updated),
    });
  } catch (err) {
    if (req.file) deleteFileIfExists(env.smk3UploadDir, req.file.filename);
    next(err);
  }
});

// DELETE /api/documents/:id (Admin HSE)
router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID dokumen tidak valid.' });
  }

  const existing = get('SELECT id, stored_filename FROM smk3_documents WHERE id = ?', [
    id,
  ]);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Dokumen tidak ditemukan.' });
  }

  run('DELETE FROM smk3_documents WHERE id = ?', [id]);
  if (existing.stored_filename) {
    deleteFileIfExists(env.smk3UploadDir, existing.stored_filename);
  }

  res.json({
    success: true,
    message: 'Dokumen SMK3 berhasil dihapus.',
  });
});

module.exports = router;
