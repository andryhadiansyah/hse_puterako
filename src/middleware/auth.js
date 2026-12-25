const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Wajib login sebagai Admin HSE.
 */
function requireAdmin(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Akses ditolak. Silakan login sebagai Admin HSE terlebih dahulu.',
    });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki hak akses Admin HSE.',
      });
    }
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Sesi login tidak valid atau sudah kedaluwarsa. Silakan login ulang.',
    });
  }
}

module.exports = { requireAdmin };
