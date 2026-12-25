const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { env } = require('../config/env');

let dbInstance = null;

function ensureDirectories() {
  const dirs = [
    path.dirname(env.dbPath),
    env.uploadDir,
    env.reportsUploadDir,
    env.smk3UploadDir,
  ];
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function saveDatabase() {
  if (!dbInstance) return;
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${env.dbPath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, env.dbPath);
}

/**
 * Menginisialisasi SQLite (sql.js) tanpa perlu compiler native C++ di Windows.
 * File database disimpan otomatis ke env.dbPath (default: data/hse.db).
 */
async function initDatabase() {
  if (dbInstance) return dbInstance;

  ensureDirectories();

  const SQL = await initSqlJs();
  if (fs.existsSync(env.dbPath)) {
    const fileBuffer = fs.readFileSync(env.dbPath);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  dbInstance.exec(schemaSql);

  // Migrasi aman untuk database lama: izinkan sender_role = 'ai' di chat_messages
  const tableInfo = dbInstance.exec(
    "SELECT sql FROM sqlite_master WHERE type='table' AND name='chat_messages'"
  );
  const currentSql = tableInfo.length ? String(tableInfo[0].values[0][0] || '') : '';
  if (currentSql && !currentSql.includes("'ai'")) {
    dbInstance.exec(`
      BEGIN TRANSACTION;
      CREATE TABLE chat_messages_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        department TEXT NOT NULL DEFAULT '-',
        sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'ai', 'admin')),
        message TEXT NOT NULL,
        is_read_by_admin INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
      INSERT INTO chat_messages_new (id, room_id, sender_name, department, sender_role, message, is_read_by_admin, created_at)
        SELECT id, room_id, sender_name, department, sender_role, message, is_read_by_admin, created_at
        FROM chat_messages;
      DROP TABLE chat_messages;
      ALTER TABLE chat_messages_new RENAME TO chat_messages;
      CREATE INDEX IF NOT EXISTS idx_chat_room ON chat_messages(room_id, id ASC);
      CREATE INDEX IF NOT EXISTS idx_chat_unread ON chat_messages(sender_role, is_read_by_admin);
      COMMIT;
    `);
  }

  // Migrasi aman untuk database lama: tambahkan kolom close-out di tabel reports
  const reportColsInfo = dbInstance.exec('PRAGMA table_info(reports)');
  const existingCols = reportColsInfo.length
    ? reportColsInfo[0].values.map((row) => String(row[1]))
    : [];
  const closeOutCols = [
    ['ticket_code', 'TEXT'],
    ['closed_at', 'TEXT'],
    ['closed_by', 'TEXT'],
    ['close_original_filename', 'TEXT'],
    ['close_stored_filename', 'TEXT'],
    ['close_mime_type', 'TEXT'],
  ];
  for (const [colName, colType] of closeOutCols) {
    if (existingCols.length && !existingCols.includes(colName)) {
      dbInstance.run(`ALTER TABLE reports ADD COLUMN ${colName} ${colType};`);
    }
  }

  // Pastikan semua laporan lama punya nomor tiket unik
  const missingTickets = dbInstance.exec(
    "SELECT id, tanggal FROM reports WHERE ticket_code IS NULL OR ticket_code = ''"
  );
  if (missingTickets.length) {
    for (const [id, tanggal] of missingTickets[0].values) {
      const year = String(tanggal || new Date().getFullYear()).slice(0, 4);
      const code = `HSE-${year}-${String(id).padStart(4, '0')}`;
      dbInstance.run('UPDATE reports SET ticket_code = ? WHERE id = ?', [code, id]);
    }
  }
  dbInstance.run(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_ticket ON reports(ticket_code);'
  );

  // Upgrade role lama 'admin' menjadi 'super_admin' agar konsisten dengan multi-role
  dbInstance.run("UPDATE users SET role = 'super_admin' WHERE role = 'admin';");

  saveDatabase();

  return dbInstance;
}

function requireDb() {
  if (!dbInstance) {
    throw new Error('Database belum diinisialisasi. Panggil initDatabase() dulu.');
  }
  return dbInstance;
}

/**
 * Mengambil banyak baris sebagai array of object.
 */
function all(sql, params = []) {
  const db = requireDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

/**
 * Mengambil 1 baris sebagai object (atau null jika tidak ada).
 */
function get(sql, params = []) {
  const rows = all(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Menjalankan INSERT / UPDATE / DELETE dan langsung menyimpan ke disk.
 * Mengembalikan { lastInsertRowid, changes }.
 */
function run(sql, params = []) {
  const db = requireDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }

  const changesResult = db.exec('SELECT changes() AS changes');
  const changes = changesResult.length ? Number(changesResult[0].values[0][0]) : 0;

  const idResult = db.exec('SELECT last_insert_rowid() AS id');
  const lastInsertRowid = idResult.length ? Number(idResult[0].values[0][0]) : 0;

  saveDatabase();
  return { lastInsertRowid, changes };
}

module.exports = {
  initDatabase,
  saveDatabase,
  all,
  get,
  run,
};
