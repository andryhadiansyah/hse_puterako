const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { env } = require('../config/env');
const { all, get, run } = require('../db/database');
const {
  requireAuth,
  requireSuperAdmin,
  normalizeRole,
} = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan login. Silakan coba lagi 15 menit lagi.',
  },
});

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi.').max(60),
  password: z.string().min(1, 'Password wajib diisi.').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password lama wajib diisi.'),
  newPassword: z
    .string()
    .min(8, 'Password baru minimal 8 karakter.')
    .max(128, 'Password baru maksimal 128 karakter.'),
});

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh huruf, angka, titik, _ atau -.'),
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(80),
  password: z.string().min(8, 'Password minimal 8 karakter.').max(128),
  role: z.enum(['super_admin', 'hse_officer', 'viewer']),
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  role: z.enum(['super_admin', 'hse_officer', 'viewer']).optional(),
  password: z.string().min(8).max(128).optional(),
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);
    const user = get(
      'SELECT id, username, password_hash, full_name, role FROM users WHERE username = ?',
      [username]
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah.',
      });
    }

    const normalizedRole = normalizeRole(user.role);
    const token = jwt.sign(
      {
        sub: user.id,
        username: user.username,
        fullName: user.full_name,
        role: normalizedRole,
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    res.json({
      success: true,
      message: 'Login berhasil.',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.full_name,
          role: normalizedRole,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = get(
    'SELECT id, username, full_name AS fullName, role, created_at AS createdAt FROM users WHERE id = ?',
    [req.user.sub]
  );

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Akun tidak ditemukan.',
    });
  }

  res.json({
    success: true,
    data: { ...user, role: normalizeRole(user.role) },
  });
});

// PUT /api/auth/password
router.put('/password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = get('SELECT id, password_hash FROM users WHERE id = ?', [
      req.user.sub,
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Akun tidak ditemukan.',
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Password lama tidak sesuai.',
      });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    run(
      `UPDATE users SET password_hash = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`,
      [newHash, user.id]
    );

    res.json({
      success: true,
      message: 'Password berhasil diperbarui.',
    });
  } catch (err) {
    next(err);
  }
});

// =========================================================
// Manajemen Multi-User & Role (Khusus Super Admin)
// =========================================================

// GET /api/auth/users
router.get('/users', requireSuperAdmin, (_req, res) => {
  const rows = all(
    'SELECT id, username, full_name AS fullName, role, created_at AS createdAt FROM users ORDER BY id ASC'
  );
  res.json({
    success: true,
    data: rows.map((r) => ({ ...r, role: normalizeRole(r.role) })),
  });
});

// POST /api/auth/users
router.post('/users', requireSuperAdmin, async (req, res, next) => {
  try {
    const parsed = createUserSchema.parse(req.body);
    const existing = get('SELECT id FROM users WHERE username = ?', [parsed.username]);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Username "${parsed.username}" sudah digunakan.`,
      });
    }

    const hash = await bcrypt.hash(parsed.password, 10);
    const result = run(
      `INSERT INTO users (username, password_hash, full_name, role)
       VALUES (?, ?, ?, ?)`,
      [parsed.username, hash, parsed.fullName, parsed.role]
    );
    const created = get(
      'SELECT id, username, full_name AS fullName, role, created_at AS createdAt FROM users WHERE id = ?',
      [result.lastInsertRowid]
    );

    res.status(201).json({
      success: true,
      message: `Akun "${created.username}" berhasil ditambahkan.`,
      data: created,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/users/:id
router.put('/users/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID akun tidak valid.' });
    }
    const existing = get('SELECT * FROM users WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Akun tidak ditemukan.' });
    }

    const parsed = updateUserSchema.parse(req.body);
    const nextName = parsed.fullName ?? existing.full_name;
    const nextRole = parsed.role ?? normalizeRole(existing.role);
    const nextHash = parsed.password
      ? await bcrypt.hash(parsed.password, 10)
      : existing.password_hash;

    run(
      `UPDATE users SET full_name = ?, role = ?, password_hash = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`,
      [nextName, nextRole, nextHash, id]
    );
    const updated = get(
      'SELECT id, username, full_name AS fullName, role, created_at AS createdAt FROM users WHERE id = ?',
      [id]
    );
    res.json({
      success: true,
      message: 'Akun berhasil diperbarui.',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/users/:id
router.delete('/users/:id', requireSuperAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID akun tidak valid.' });
  }
  if (id === Number(req.user.sub)) {
    return res.status(400).json({
      success: false,
      message: 'Anda tidak dapat menghapus akun sendiri yang sedang login.',
    });
  }

  const result = run('DELETE FROM users WHERE id = ?', [id]);
  if (result.changes === 0) {
    return res.status(404).json({ success: false, message: 'Akun tidak ditemukan.' });
  }
  res.json({ success: true, message: 'Akun berhasil dihapus.' });
});

module.exports = router;
