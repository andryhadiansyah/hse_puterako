const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { env } = require('../config/env');
const { get, run } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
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

    const token = jwt.sign(
      {
        sub: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    res.json({
      success: true,
      message: 'Login Admin HSE berhasil.',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.full_name,
          role: user.role,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAdmin, (req, res) => {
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

  res.json({ success: true, data: user });
});

// PUT /api/auth/password
router.put('/password', requireAdmin, async (req, res, next) => {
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
      message: 'Password Admin HSE berhasil diperbarui.',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
