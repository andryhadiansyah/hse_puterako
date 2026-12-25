const express = require('express');
const { z } = require('zod');
const { ALLOWED_ACTIVITY_CATEGORIES } = require('../config/env');
const { all, get, run } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const CATEGORY_LABELS = {
  harian: 'Rutin Harian',
  inspeksi: 'Inspeksi & Audit',
  pelatihan: 'Pelatihan & Simulasi',
};

const CATEGORY_DEFAULTS = {
  harian: {
    iconClass: 'fa-solid fa-users-gear',
    iconColorClass: 'text-gold-500',
    gradientClass: 'from-navy-900 to-navy-700',
  },
  inspeksi: {
    iconClass: 'fa-solid fa-magnifying-glass-chart',
    iconColorClass: 'text-gold-500',
    gradientClass: 'from-emerald-900 to-emerald-700',
  },
  pelatihan: {
    iconClass: 'fa-solid fa-shield-halved',
    iconColorClass: 'text-emerald-400',
    gradientClass: 'from-slate-900 to-navy-800',
  },
};

const activitySchema = z.object({
  title: z.string().trim().min(3, 'Judul kegiatan minimal 3 karakter.').max(120),
  category: z.enum(ALLOWED_ACTIVITY_CATEGORIES, {
    errorMap: () => ({ message: 'Kategori harus harian, inspeksi, atau pelatihan.' }),
  }),
  schedule: z.string().trim().min(2, 'Jadwal wajib diisi.').max(80),
  summary: z.string().trim().min(10, 'Ringkasan minimal 10 karakter.').max(400),
  detail: z.string().trim().min(10, 'Detail minimal 10 karakter.').max(2000),
});

function formatActivity(row) {
  return {
    id: Number(row.id),
    title: row.title,
    category: row.category,
    categoryLabel: row.category_label,
    schedule: row.schedule,
    summary: row.summary,
    detail: row.detail,
    iconClass: row.icon_class,
    iconColorClass: row.icon_color_class,
    gradientClass: row.gradient_class,
    sortOrder: Number(row.sort_order),
  };
}

// GET /api/activities?category=harian|inspeksi|pelatihan
router.get('/', (req, res) => {
  const { category } = req.query;
  let rows;
  if (category && ALLOWED_ACTIVITY_CATEGORIES.includes(category)) {
    rows = all(
      'SELECT * FROM activities WHERE category = ? ORDER BY sort_order ASC, id ASC',
      [category]
    );
  } else {
    rows = all('SELECT * FROM activities ORDER BY sort_order ASC, id ASC');
  }

  res.json({
    success: true,
    data: rows.map(formatActivity),
  });
});

// POST /api/activities (Admin HSE)
router.post('/', requireAdmin, (req, res, next) => {
  try {
    const parsed = activitySchema.parse(req.body);
    const defaults = CATEGORY_DEFAULTS[parsed.category];
    const maxSort = get('SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM activities');
    const nextOrder = Number(maxSort?.maxOrder || 0) + 1;

    const result = run(
      `INSERT INTO activities
        (title, category, category_label, schedule, summary, detail, icon_class, icon_color_class, gradient_class, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        parsed.title,
        parsed.category,
        CATEGORY_LABELS[parsed.category],
        parsed.schedule,
        parsed.summary,
        parsed.detail,
        defaults.iconClass,
        defaults.iconColorClass,
        defaults.gradientClass,
        nextOrder,
      ]
    );

    const created = get('SELECT * FROM activities WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json({
      success: true,
      message: 'Kegiatan HSE berhasil ditambahkan.',
      data: formatActivity(created),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/activities/:id (Admin HSE)
router.put('/:id', requireAdmin, (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID kegiatan tidak valid.' });
    }

    const existing = get('SELECT id FROM activities WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Kegiatan tidak ditemukan.' });
    }

    const parsed = activitySchema.parse(req.body);
    run(
      `UPDATE activities
       SET title = ?,
           category = ?,
           category_label = ?,
           schedule = ?,
           summary = ?,
           detail = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`,
      [
        parsed.title,
        parsed.category,
        CATEGORY_LABELS[parsed.category],
        parsed.schedule,
        parsed.summary,
        parsed.detail,
        id,
      ]
    );

    const updated = get('SELECT * FROM activities WHERE id = ?', [id]);
    res.json({
      success: true,
      message: 'Kegiatan HSE berhasil diperbarui.',
      data: formatActivity(updated),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/activities/:id (Admin HSE)
router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID kegiatan tidak valid.' });
  }

  const result = run('DELETE FROM activities WHERE id = ?', [id]);
  if (result.changes === 0) {
    return res.status(404).json({ success: false, message: 'Kegiatan tidak ditemukan.' });
  }

  res.json({
    success: true,
    message: 'Kegiatan HSE berhasil dihapus.',
  });
});

module.exports = router;
