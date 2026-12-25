const multer = require('multer');
const { ZodError } = require('zod');
const { env } = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  // Error dari Multer (upload)
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: `Ukuran file melebihi batas maksimal ${env.maxUploadMb} MB.`,
      });
    }
    return res.status(400).json({
      success: false,
      message: `Gagal mengunggah file: ${err.message}`,
    });
  }

  // Error validasi Zod
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return res.status(400).json({
      success: false,
      message: firstIssue ? firstIssue.message : 'Data input tidak valid.',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error('[SERVER ERROR]', err);
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && env.isProduction
        ? 'Terjadi kesalahan internal pada server.'
        : err.message || 'Terjadi kesalahan.',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
