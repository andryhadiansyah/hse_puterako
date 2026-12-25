const fs = require('fs');
const path = require('path');

/**
 * Membersihkan nama file untuk header Content-Disposition agar aman.
 */
function sanitizeDownloadName(filename) {
  const base = path.basename(filename || 'dokumen');
  return base.replace(/[\r\n"]/g, '_').replace(/[^\w.\- ()]/g, '_');
}

/**
 * Memastikan path file berada di dalam baseDir (mencegah path traversal).
 */
function resolveSafePath(baseDir, storedFilename) {
  if (!storedFilename || typeof storedFilename !== 'string') {
    return null;
  }
  const safeBase = path.resolve(baseDir);
  const target = path.resolve(safeBase, path.basename(storedFilename));
  if (!target.startsWith(safeBase + path.sep)) {
    return null;
  }
  return target;
}

/**
 * Menghapus file upload secara aman jika ada.
 */
function deleteFileIfExists(baseDir, storedFilename) {
  const target = resolveSafePath(baseDir, storedFilename);
  if (target && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
      return true;
    } catch (err) {
      console.error('Gagal menghapus file:', target, err.message);
      return false;
    }
  }
  return false;
}

/**
 * Format ukuran byte menjadi label ramah dibaca (KB / MB).
 */
function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(0)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

module.exports = {
  sanitizeDownloadName,
  resolveSafePath,
  deleteFileIfExists,
  formatFileSize,
};
