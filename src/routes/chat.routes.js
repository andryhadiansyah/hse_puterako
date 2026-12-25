const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { env } = require('../config/env');
const { all, get, run } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');
const {
  AI_SENDER_NAME,
  shouldHandoffToAdmin,
  isEmergencyMessage,
  getAiReply,
} = require('../utils/hseAi');

const router = express.Router();

// =========================================================
// Manajemen Koneksi Real-Time (Server-Sent Events / SSE)
// =========================================================
const roomClients = new Map(); // roomId -> Set<res>
const adminClients = new Set(); // Set<res>

function addRoomClient(roomId, res) {
  if (!roomClients.has(roomId)) {
    roomClients.set(roomId, new Set());
  }
  roomClients.get(roomId).add(res);
}

function removeRoomClient(roomId, res) {
  const set = roomClients.get(roomId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) roomClients.delete(roomId);
}

function sendSseEvent(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function broadcastToRoom(roomId, event, data) {
  const clients = roomClients.get(roomId);
  if (!clients) return;
  for (const res of clients) {
    sendSseEvent(res, event, data);
  }
}

function broadcastToAdmins(event, data) {
  for (const res of adminClients) {
    sendSseEvent(res, event, data);
  }
}

function broadcastMessage(msg, roomMode) {
  broadcastToRoom(msg.roomId, 'message', msg);
  broadcastToAdmins('message', { ...msg, roomMode });
}

function initSseResponse(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
  sendSseEvent(res, 'connected', { ok: true, time: new Date().toISOString() });
}

// Heartbeat berkala agar koneksi SSE tidak terputus
setInterval(() => {
  for (const set of roomClients.values()) {
    for (const res of set) {
      res.write(': ping\n\n');
    }
  }
  for (const res of adminClients) {
    res.write(': ping\n\n');
  }
}, 25000).unref();

// =========================================================
// Helper Room & Validasi
// =========================================================
const roomIdRegex = /^[a-zA-Z0-9_-]{8,64}$/;

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak pesan dikirim dalam 1 menit. Tunggu sebentar ya.',
  },
});

const userMessageSchema = z.object({
  roomId: z.string().regex(roomIdRegex, 'ID ruang chat tidak valid.'),
  senderName: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(80),
  department: z.string().trim().min(1).max(80).default('Umum'),
  message: z
    .string()
    .trim()
    .min(1, 'Pesan tidak boleh kosong.')
    .max(1000, 'Pesan maksimal 1000 karakter.'),
});

const handoffSchema = z.object({
  roomId: z.string().regex(roomIdRegex, 'ID ruang chat tidak valid.'),
  senderName: z.string().trim().min(2).max(80).default('Pengunjung'),
  department: z.string().trim().min(1).max(80).default('Umum'),
  reason: z.string().trim().max(300).optional(),
});

const adminReplySchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Balasan tidak boleh kosong.')
    .max(1000, 'Balasan maksimal 1000 karakter.'),
});

const modeSchema = z.object({
  mode: z.enum(['ai', 'human']),
});

function formatChatRow(row) {
  return {
    id: Number(row.id),
    roomId: row.room_id,
    senderName: row.sender_name,
    department: row.department,
    senderRole: row.sender_role,
    message: row.message,
    isReadByAdmin: Boolean(row.is_read_by_admin),
    createdAt: row.created_at,
  };
}

function ensureRoom(roomId, userName = 'Pengunjung', department = 'Umum') {
  const existing = get('SELECT * FROM chat_rooms WHERE room_id = ?', [roomId]);
  if (existing) {
    run(
      `UPDATE chat_rooms SET updated_at = datetime('now', 'localtime') WHERE room_id = ?`,
      [roomId]
    );
    return existing;
  }

  run(
    `INSERT INTO chat_rooms (room_id, user_name, department, mode)
     VALUES (?, ?, ?, 'ai')`,
    [roomId, userName, department]
  );
  return get('SELECT * FROM chat_rooms WHERE room_id = ?', [roomId]);
}

function insertAiMessage(roomId, text) {
  const result = run(
    `INSERT INTO chat_messages (room_id, sender_name, department, sender_role, message, is_read_by_admin)
     VALUES (?, ?, 'Asisten AI', 'ai', ?, 1)`,
    [roomId, AI_SENDER_NAME, text]
  );
  const row = get('SELECT * FROM chat_messages WHERE id = ?', [result.lastInsertRowid]);
  return formatChatRow(row);
}

function performHandoff(roomId, userName, department, isEmergency = false) {
  ensureRoom(roomId, userName, department);
  run(
    `UPDATE chat_rooms
     SET mode = 'human',
         user_name = ?,
         department = ?,
         handed_off_at = datetime('now', 'localtime'),
         updated_at = datetime('now', 'localtime')
     WHERE room_id = ?`,
    [userName, department, roomId]
  );

  const handoffText = isEmergency
    ? '⚠️ Deteksi kondisi darurat! Percakapan ini sudah saya sambungkan langsung ke Admin HSE.\n\n' +
      'Untuk penanganan SEGERA, silakan telepon Hotline Darurat K3:\n' +
      '📞 (031) 3761298 / 0895-3267-68577'
    : 'Siap! Percakapan ini sudah saya sambungkan ke Tim / Admin HSE PT PUTERAKO INTI BUANA. Mohon tunggu sebentar, admin akan segera membalas pesan Anda.\n\n' +
      'Catatan: untuk keadaan darurat hubungi (031) 3761298 / 0895-3267-68577.';

  const aiMsg = insertAiMessage(roomId, handoffText);
  broadcastToRoom(roomId, 'room_mode', { roomId, mode: 'human' });
  broadcastToAdmins('handoff', {
    roomId,
    userName,
    department,
    isEmergency,
  });
  broadcastMessage(aiMsg, 'human');
  return aiMsg;
}

// =========================================================
// Endpoint Publik (Karyawan / Pengunjung)
// =========================================================

// GET /api/chat/messages?roomId=...
router.get('/messages', (req, res) => {
  const roomId = String(req.query.roomId || '').trim();
  if (!roomIdRegex.test(roomId)) {
    return res.status(400).json({
      success: false,
      message: 'ID ruang chat tidak valid.',
    });
  }

  const room = get('SELECT mode FROM chat_rooms WHERE room_id = ?', [roomId]);
  const rows = all(
    'SELECT * FROM chat_messages WHERE room_id = ? ORDER BY id ASC LIMIT 200',
    [roomId]
  );

  res.json({
    success: true,
    mode: room ? room.mode : 'ai',
    aiEnabled: Boolean(env.geminiApiKey),
    data: rows.map(formatChatRow),
  });
});

// POST /api/chat/messages (AI balas otomatis kecuali user minta Admin / mode sudah 'human')
router.post('/messages', chatLimiter, async (req, res, next) => {
  try {
    const parsed = userMessageSchema.parse(req.body);
    const room = ensureRoom(parsed.roomId, parsed.senderName, parsed.department);
    const currentMode = room.mode || 'ai';

    const wantHandoff =
      currentMode === 'ai' && shouldHandoffToAdmin(parsed.message);
    const emergency =
      currentMode === 'ai' && isEmergencyMessage(parsed.message);

    // Jika mode sudah 'human' ATAU butuh handoff sekarang, tandai belum dibaca untuk Admin
    const isReadByAdmin = currentMode === 'human' || wantHandoff || emergency ? 0 : 1;

    const historyBefore = all(
      'SELECT sender_role, message FROM chat_messages WHERE room_id = ? ORDER BY id DESC LIMIT 10',
      [parsed.roomId]
    ).reverse();

    const userInsert = run(
      `INSERT INTO chat_messages (room_id, sender_name, department, sender_role, message, is_read_by_admin)
       VALUES (?, ?, ?, 'user', ?, ?)`,
      [
        parsed.roomId,
        parsed.senderName,
        parsed.department,
        parsed.message,
        isReadByAdmin,
      ]
    );
    const userRow = get('SELECT * FROM chat_messages WHERE id = ?', [
      userInsert.lastInsertRowid,
    ]);
    const userMsg = formatChatRow(userRow);

    if (wantHandoff || emergency) {
      broadcastMessage(userMsg, 'human');
      const aiReply = performHandoff(
        parsed.roomId,
        parsed.senderName,
        parsed.department,
        emergency
      );
      return res.status(201).json({
        success: true,
        mode: 'human',
        data: userMsg,
        aiReply,
      });
    }

    broadcastMessage(userMsg, currentMode);

    if (currentMode === 'ai') {
      const replyText = await getAiReply(historyBefore, parsed.message);
      const aiMsg = insertAiMessage(parsed.roomId, replyText);
      broadcastMessage(aiMsg, 'ai');
      return res.status(201).json({
        success: true,
        mode: 'ai',
        data: userMsg,
        aiReply: aiMsg,
      });
    }

    res.status(201).json({
      success: true,
      mode: 'human',
      data: userMsg,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/handoff (Tombol manual "Hubungi Admin HSE")
router.post('/handoff', chatLimiter, (req, res, next) => {
  try {
    const parsed = handoffSchema.parse(req.body);
    const room = ensureRoom(parsed.roomId, parsed.senderName, parsed.department);

    if (room.mode === 'human') {
      return res.json({
        success: true,
        mode: 'human',
        message: 'Percakapan sudah terhubung ke Admin HSE.',
      });
    }

    const aiReply = performHandoff(
      parsed.roomId,
      parsed.senderName,
      parsed.department,
      false
    );
    res.json({
      success: true,
      mode: 'human',
      message: 'Berhasil menyambungkan ke Admin HSE.',
      aiReply,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/stream?roomId=... (SSE khusus 1 room)
router.get('/stream', (req, res) => {
  const roomId = String(req.query.roomId || '').trim();
  if (!roomIdRegex.test(roomId)) {
    return res.status(400).json({
      success: false,
      message: 'ID ruang chat tidak valid.',
    });
  }

  initSseResponse(res);
  addRoomClient(roomId, res);

  req.on('close', () => {
    removeRoomClient(roomId, res);
  });
});

// =========================================================
// Endpoint Admin HSE
// =========================================================

// GET /api/chat/admin/stream?token=<jwt>
router.get('/admin/stream', (req, res) => {
  const token = String(req.query.token || '').trim();
  if (!token) {
    return res.status(401).json({ success: false, message: 'Token wajib disertakan.' });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Akses ditolak.' });
    }
  } catch (_err) {
    return res.status(401).json({ success: false, message: 'Token tidak valid.' });
  }

  initSseResponse(res);
  adminClients.add(res);

  req.on('close', () => {
    adminClients.delete(res);
  });
});

// GET /api/chat/admin/rooms (Daftar percakapan + status mode AI/Admin)
router.get('/admin/rooms', requireAdmin, (_req, res) => {
  const rows = all(`
    SELECT
      m.room_id,
      COALESCE(r.mode, 'ai') AS mode,
      COALESCE(
        r.user_name,
        (SELECT sender_name FROM chat_messages u WHERE u.room_id = m.room_id AND u.sender_role = 'user' ORDER BY u.id ASC LIMIT 1),
        'Pengunjung'
      ) AS user_name,
      COALESCE(
        r.department,
        (SELECT department FROM chat_messages u WHERE u.room_id = m.room_id AND u.sender_role = 'user' ORDER BY u.id ASC LIMIT 1),
        '-'
      ) AS department,
      (SELECT message FROM chat_messages l WHERE l.room_id = m.room_id ORDER BY l.id DESC LIMIT 1) AS last_message,
      (SELECT sender_role FROM chat_messages l WHERE l.room_id = m.room_id ORDER BY l.id DESC LIMIT 1) AS last_sender_role,
      (SELECT created_at FROM chat_messages l WHERE l.room_id = m.room_id ORDER BY l.id DESC LIMIT 1) AS last_at,
      SUM(CASE WHEN m.sender_role = 'user' AND m.is_read_by_admin = 0 AND COALESCE(r.mode, 'ai') = 'human' THEN 1 ELSE 0 END) AS unread_count,
      COUNT(*) AS total_messages
    FROM chat_messages m
    LEFT JOIN chat_rooms r ON r.room_id = m.room_id
    GROUP BY m.room_id
    ORDER BY
      CASE WHEN COALESCE(r.mode, 'ai') = 'human' THEN 0 ELSE 1 END ASC,
      MAX(m.id) DESC
  `);

  const rooms = rows.map((r) => ({
    roomId: r.room_id,
    mode: r.mode,
    userName: r.user_name,
    department: r.department,
    lastMessage: r.last_message,
    lastSenderRole: r.last_sender_role,
    lastAt: r.last_at,
    unreadCount: Number(r.unread_count || 0),
    totalMessages: Number(r.total_messages || 0),
  }));

  const totalUnread = rooms.reduce((sum, r) => sum + r.unreadCount, 0);

  res.json({
    success: true,
    totalUnread,
    data: rooms,
  });
});

// PATCH /api/chat/admin/rooms/:roomId/read
router.patch('/admin/rooms/:roomId/read', requireAdmin, (req, res) => {
  const roomId = String(req.params.roomId || '').trim();
  if (!roomIdRegex.test(roomId)) {
    return res.status(400).json({ success: false, message: 'ID room tidak valid.' });
  }

  run(
    `UPDATE chat_messages SET is_read_by_admin = 1
     WHERE room_id = ? AND sender_role = 'user' AND is_read_by_admin = 0`,
    [roomId]
  );

  res.json({ success: true, message: 'Pesan ditandai sudah dibaca.' });
});

// PATCH /api/chat/admin/rooms/:roomId/mode (Kembalikan ke AI atau ambil alih Admin)
router.patch('/admin/rooms/:roomId/mode', requireAdmin, (req, res, next) => {
  try {
    const roomId = String(req.params.roomId || '').trim();
    if (!roomIdRegex.test(roomId)) {
      return res.status(400).json({ success: false, message: 'ID room tidak valid.' });
    }

    const { mode } = modeSchema.parse(req.body);
    ensureRoom(roomId);
    run(
      `UPDATE chat_rooms SET mode = ?, updated_at = datetime('now', 'localtime') WHERE room_id = ?`,
      [mode, roomId]
    );

    const notice =
      mode === 'ai'
        ? 'Sesi dengan Admin telah selesai. Sekarang Anda kembali dilayani oleh Asisten AI HSE.'
        : 'Admin HSE telah mengambil alih percakapan ini.';
    const noticeMsg = insertAiMessage(roomId, notice);

    broadcastToRoom(roomId, 'room_mode', { roomId, mode });
    broadcastMessage(noticeMsg, mode);

    res.json({
      success: true,
      mode,
      message:
        mode === 'ai'
          ? 'Percakapan dikembalikan ke Asisten AI.'
          : 'Percakapan diambil alih oleh Admin.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/admin/rooms/:roomId/reply (Admin otomatis mengunci room ke mode 'human')
router.post('/admin/rooms/:roomId/reply', requireAdmin, (req, res, next) => {
  try {
    const roomId = String(req.params.roomId || '').trim();
    if (!roomIdRegex.test(roomId)) {
      return res.status(400).json({ success: false, message: 'ID room tidak valid.' });
    }

    const parsed = adminReplySchema.parse(req.body);
    const adminName = req.user.fullName || req.user.username || 'Admin HSE';

    ensureRoom(roomId);
    run(
      `UPDATE chat_rooms SET mode = 'human', updated_at = datetime('now', 'localtime') WHERE room_id = ?`,
      [roomId]
    );
    run(
      `UPDATE chat_messages SET is_read_by_admin = 1
       WHERE room_id = ? AND sender_role = 'user' AND is_read_by_admin = 0`,
      [roomId]
    );

    const result = run(
      `INSERT INTO chat_messages (room_id, sender_name, department, sender_role, message, is_read_by_admin)
       VALUES (?, ?, 'HSE & K3', 'admin', ?, 1)`,
      [roomId, adminName, parsed.message]
    );

    const created = get('SELECT * FROM chat_messages WHERE id = ?', [
      result.lastInsertRowid,
    ]);
    const formatted = formatChatRow(created);
    broadcastToRoom(roomId, 'room_mode', { roomId, mode: 'human' });
    broadcastMessage(formatted, 'human');

    res.status(201).json({
      success: true,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/chat/admin/rooms/:roomId
router.delete('/admin/rooms/:roomId', requireAdmin, (req, res) => {
  const roomId = String(req.params.roomId || '').trim();
  if (!roomIdRegex.test(roomId)) {
    return res.status(400).json({ success: false, message: 'ID room tidak valid.' });
  }

  run('DELETE FROM chat_messages WHERE room_id = ?', [roomId]);
  run('DELETE FROM chat_rooms WHERE room_id = ?', [roomId]);
  broadcastToRoom(roomId, 'room_deleted', { roomId });
  broadcastToAdmins('room_deleted', { roomId });

  res.json({
    success: true,
    message: 'Riwayat chat berhasil dihapus.',
  });
});

module.exports = router;
