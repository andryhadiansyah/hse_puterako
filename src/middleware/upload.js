const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { env } = require('../config/env');

// Daftar ekstensi & MIME yang diizinkan (bisa ditambah sesuai kebutuhan)
const ALLOWED_MIME_BY_EXT = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword', 'application/octet-stream'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
  ],
  '.xls': ['application/vnd.ms-excel', 'application/octet-stream'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/octet-stream',
  ],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
};

function createUploader(destinationDir) {
  fs.mkdirSync(destinationDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, destinationDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
      cb(null, uniqueName);
    },
  });

  const fileFilter = (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMimes = ALLOWED_MIME_BY_EXT[ext];

    if (!allowedMimes) {
      const err = new Error(
        'Format file tidak didukung. Gunakan: PDF, DOC, DOCX, XLS, XLSX, JPG, atau PNG.'
      );
      err.statusCode = 400;
      return cb(err, false);
    }

    if (!allowedMimes.includes(file.mimetype)) {
      const err = new Error(
        'Tipe MIME file tidak sesuai dengan ekstensi yang diunggah.'
      );
      err.statusCode = 400;
      return cb(err, false);
    }

    cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: env.maxUploadMb * 1024 * 1024,
      files: 1,
    },
  });
}

const uploadReportFile = createUploader(env.reportsUploadDir);
const uploadSmk3File = createUploader(env.smk3UploadDir);

module.exports = {
  uploadReportFile,
  uploadSmk3File,
};
