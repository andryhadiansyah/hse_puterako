const express = require('express');
const { z } = require('zod');
const { all, get, run } = require('../db/database');
const { requireAuth, requireOperator } = require('../middleware/auth');

const router = express.Router();

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const complianceSchema = z.object({
  category: z.enum([
    'Sertifikat K3',
    'SIO / Lisensi',
    'MCU Pekerja',
    'APAR',
    'Hydrant / P3K',
    'Alat Angkat / Riksa Uji',
  ]),
  name: z.string().trim().min(3, 'Nama sertifikat/aset minimal 3 karakter.').max(150),
  codeRef: z.string().trim().max(60).default(''),
  ownerOrLocation: z.string().trim().min(2, 'Pemilik atau lokasi wajib diisi.').max(150),
  issuedDate: z.string().trim().optional().default(''),
  expiryDate: z.string().regex(dateRegex, 'Tanggal kedaluwarsa harus format YYYY-MM-DD.'),
  notes: z.string().trim().max(500).default(''),
});

function formatCompliance(row) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${row.expiry_date}T00:00:00`);
  const diffMs = exp.getTime() - today.getTime();
  const daysLeft = Number.isNaN(diffMs) ? 999 : Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  let expiryStatus = 'Aman';
  if (daysLeft < 0) expiryStatus = 'Expired';
  else if (daysLeft <= 30) expiryStatus = 'Segera Habis';

  return {
    id: Number(row.id),
    category: row.category,
    name: row.name,
    codeRef: row.code_ref || '',
    ownerOrLocation: row.owner_or_location,
    issuedDate: row.issued_date || '',
    expiryDate: row.expiry_date,
    notes: row.notes || '',
    daysLeft,
    expiryStatus,
  };
}

// GET /api/compliance (Auth: semua role)
router.get('/', requireAuth, (req, res) => {
  const rows = all('SELECT * FROM compliance_items ORDER BY expiry_date ASC, id ASC');
  const items = rows.map(formatCompliance);

  const expiredCount = items.filter((i) => i.expiryStatus === 'Expired').length;
  const expiringSoonCount = items.filter((i) => i.expiryStatus === 'Segera Habis').length;

  res.json({
    success: true,
    summary: {
      total: items.length,
      expiredCount,
      expiringSoonCount,
      safeCount: items.length - expiredCount - expiringSoonCount,
    },
    data: items,
  });
});

// POST /api/compliance
router.post('/', requireOperator, (req, res, next) => {
  try {
    const parsed = complianceSchema.parse(req.body);
    const result = run(
      `INSERT INTO compliance_items (category, name, code_ref, owner_or_location, issued_date, expiry_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        parsed.category,
        parsed.name,
        parsed.codeRef,
        parsed.ownerOrLocation,
        parsed.issuedDate || '',
        parsed.expiryDate,
        parsed.notes,
      ]
    );
    const created = get('SELECT * FROM compliance_items WHERE id = ?', [
      result.lastInsertRowid,
    ]);
    res.status(201).json({
      success: true,
      message: 'Data sertifikat/aset berhasil ditambahkan.',
      data: formatCompliance(created),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/compliance/:id
router.put('/:id', requireOperator, (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID tidak valid.' });
    }
    const existing = get('SELECT id FROM compliance_items WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });
    }

    const parsed = complianceSchema.parse(req.body);
    run(
      `UPDATE compliance_items
       SET category = ?,
           name = ?,
           code_ref = ?,
           owner_or_location = ?,
           issued_date = ?,
           expiry_date = ?,
           notes = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [
        parsed.category,
        parsed.name,
        parsed.codeRef,
        parsed.ownerOrLocation,
        parsed.issuedDate || '',
        parsed.expiryDate,
        parsed.notes,
        id,
      ]
    );
    const updated = get('SELECT * FROM compliance_items WHERE id = ?', [id]);
    res.json({
      success: true,
      message: 'Data sertifikat/aset berhasil diperbarui.',
      data: formatCompliance(updated),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/compliance/:id
router.delete('/:id', requireOperator, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID tidak valid.' });
  }
  const result = run('DELETE FROM compliance_items WHERE id = ?', [id]);
  if (result.changes === 0) {
    return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });
  }
  res.json({ success: true, message: 'Data berhasil dihapus.' });
});

module.exports = router;
