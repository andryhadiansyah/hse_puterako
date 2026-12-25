const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const ALL_ROLES = ['super_admin', 'admin', 'hse_officer', 'viewer'];
const OPERATOR_ROLES = ['super_admin', 'admin', 'hse_officer'];
const SUPER_ROLES = ['super_admin', 'admin'];

function normalizeRole(role) {
  return role === 'admin' ? 'super_admin' : role;
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function createRoleGuard(allowedRoles, errorMessage) {
  return (req, res, next) => {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak. Silakan login terlebih dahulu.',
      });
    }

    try {
      const payload = jwt.verify(token, env.jwtSecret);
      const role = payload.role;
      if (!allowedRoles.includes(role)) {
        return res.status(403).json({
          success: false,
          message: errorMessage,
        });
      }
      req.user = { ...payload, normalizedRole: normalizeRole(role) };
      next();
    } catch (_err) {
      return res.status(401).json({
        success: false,
        message: 'Sesi login tidak valid atau sudah kedaluwarsa. Silakan login ulang.',
      });
    }
  };
}

// Semua user terdaftar (Super Admin, Petugas HSE, Direksi/Viewer)
const requireAuth = createRoleGuard(
  ALL_ROLES,
  'Anda tidak memiliki hak akses ke dashboard ini.'
);

// Super Admin & Petugas HSE (tindak lanjut laporan, PTW, SOP, kegiatan, KPI, chat)
const requireOperator = createRoleGuard(
  OPERATOR_ROLES,
  'Aksi ini hanya untuk Petugas HSE atau Super Admin (akun Viewer hanya bisa melihat).'
);

// Khusus Super Admin (kelola akun pengguna, hapus permanen, backup DB)
const requireSuperAdmin = createRoleGuard(
  SUPER_ROLES,
  'Aksi ini khusus Super Admin.'
);

// Kompatibilitas balik: requireAdmin = requireOperator (kelola operasional HSE)
module.exports = {
  requireAdmin: requireOperator,
  requireAuth,
  requireOperator,
  requireSuperAdmin,
  normalizeRole,
  ALL_ROLES,
  OPERATOR_ROLES,
  SUPER_ROLES,
};
