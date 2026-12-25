const { env } = require('../config/env');
const { all, get } = require('../db/database');

const AI_SENDER_NAME = 'Asisten AI HSE';

// Kata kunci untuk otomatis menyambungkan percakapan ke Admin HSE manusia
const HANDOFF_KEYWORDS = [
  'hubungi admin',
  'bicara admin',
  'bicara dengan admin',
  'chat admin',
  'panggil admin',
  'sambungkan admin',
  'sambungkan ke admin',
  'minta admin',
  'butuh admin',
  'admin asli',
  'orang asli',
  'tim hse',
  'petugas hse',
  'operator',
  'customer service',
  'human',
  'manusia',
  'cs ',
  'bicara langsung',
];

const EMERGENCY_KEYWORDS = [
  'darurat',
  'kecelakaan',
  'kebakaran',
  'api ',
  'pingsan',
  'luka berat',
  'tersengat',
  'kesetrum',
  'jatuh dari ketinggian',
  'emergency',
  'p3k',
  'ambulans',
  'evakuasi',
];

function normalize(text) {
  return ` ${String(text || '').toLowerCase().trim()} `;
}

function shouldHandoffToAdmin(text) {
  const clean = normalize(text);
  return (
    clean.trim() === 'admin' ||
    clean.trim() === 'cs' ||
    HANDOFF_KEYWORDS.some((kw) => clean.includes(kw))
  );
}

function isEmergencyMessage(text) {
  const clean = normalize(text);
  return EMERGENCY_KEYWORDS.some((kw) => clean.includes(kw));
}

function getLiveContext() {
  const kpi = get('SELECT * FROM kpi_metrics WHERE id = 1');
  const docs = all('SELECT title, doc_code FROM smk3_documents ORDER BY id ASC');
  const activities = all(
    'SELECT title, schedule FROM activities ORDER BY sort_order ASC, id ASC'
  );
  return { kpi, docs, activities };
}

/**
 * Balasan AI pintar via Google Gemini API (opsional, aktif jika GEMINI_API_KEY diisi di .env).
 */
async function generateGeminiReply(history, userMessage) {
  if (!env.geminiApiKey) return null;

  const { kpi, docs, activities } = getLiveContext();
  const kpiText = kpi
    ? `Status: ${kpi.status_label}, Jam Kerja Aman: ${Number(
        kpi.safe_work_hours
      ).toLocaleString('id-ID')}, LTI: ${kpi.lti_cases} kasus, Kepatuhan APD: ${
        kpi.apd_compliance
      }%, Skor Audit SMK3: ${kpi.audit_score}%.`
    : 'Belum tersedia.';
  const docsText = docs.map((d) => `- ${d.title} (${d.doc_code})`).join('\n');
  const actText = activities.map((a) => `- ${a.title} (${a.schedule})`).join('\n');

  const systemInstruction = `Kamu adalah Asisten AI HSE resmi untuk PT PUTERAKO INTI BUANA.
Jawab singkat, ramah, jelas dalam Bahasa Indonesia (maksimal 4-5 kalimat).
Data resmi perusahaan:
- Kantor: Komplek Ruko Atom Megah, Jl. Gembong 32 H, Surabaya 60141.
- Hotline Darurat K3: (031) 3761298 / 0895-3267-68577.
- Email HSE: ${env.alertEmail}.
- KPI K3 Terkini: ${kpiText}
- Regulasi acuan: UU No. 1 Tahun 1970, PP No. 50 Tahun 2012 (SMK3), Permenaker No. 8/2010 (APD), Permenaker No. 9/2016 (K3 Ketinggian), Permenaker No. 12/2015 (K3 Listrik).
- Dokumen SMK3 yang tersedia di web:
${docsText}
- Kegiatan rutin HSE:
${actText}
- Cara melapor K3: scroll ke bagian "Portal Input Data & Upload Dokumen HSE", isi formulir, unggah bukti (PDF/DOCX/XLSX/JPG/PNG maks 10 MB), lalu kirim.

Jika pertanyaan butuh verifikasi manusia, izin khusus, atau persetujuan resmi, arahkan pengguna untuk menekan tombol "Hubungi Admin" atau mengetik "hubungi admin".`;

  const contents = history.slice(-8).map((m) => ({
    role: m.sender_role === 'user' ? 'user' : 'model',
    parts: [{ text: m.message }],
  }));
  contents.push({ role: 'user', parts: [{ text: userMessage }] });

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.geminiModel
    )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 320 },
      }),
    });
    clearTimeout(timeout);

    if (!response.ok) return null;
    const json = await response.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? String(text).trim() : null;
  } catch (err) {
    console.warn('[AI GEMINI] Fallback ke AI lokal:', err.message);
    return null;
  }
}

/**
 * Balasan AI lokal bawaan (selalu aktif walau tanpa API key!).
 */
function generateLocalReply(userMessage) {
  const clean = normalize(userMessage);
  const { kpi, docs } = getLiveContext();

  // Salam
  if (/(^|\s)(halo|hai|hello|hi|assalamualaikum|selamat pagi|selamat siang|selamat sore|selamat malam|permisi|p)\b/.test(clean)) {
    return (
      'Halo! Saya Asisten AI HSE PT PUTERAKO INTI BUANA.\n' +
      'Saya bisa bantu info soal:\n' +
      '• Cara lapor bahaya / upload bukti K3\n' +
      '• Dokumen SOP / HIRADC / PTW\n' +
      '• KPI K3 terkini & jadwal kegiatan (P5M, Fire Drill)\n' +
      '• Kontak darurat & lokasi kantor\n\n' +
      'Kalau perlu bicara langsung dengan petugas, ketik "hubungi admin" atau klik tombol Hubungi Admin di atas ya!'
    );
  }

  // Ucapan terima kasih
  if (/(terima kasih|makasih|thanks|thank you|oke sip|siap makasih)/.test(clean)) {
    return 'Sama-sama! Utamakan keselamatan kerja dan budaya Zero Accident ya. Ada lagi yang bisa saya bantu?';
  }

  // Cara lapor / upload / hazard
  if (/(lapor|upload|unggah|form|hazard|inspeksi|near miss|nearmiss|bukti|foto)/.test(clean)) {
    return (
      'Untuk melapor temuan K3 atau unggah dokumen:\n' +
      '1. Buka bagian "Portal Input Data & Upload Dokumen HSE".\n' +
      '2. Pilih jenis laporan, isi nama, departemen, tanggal, tingkat risiko, lokasi & deskripsi.\n' +
      '3. Unggah foto/dokumen bukti (PDF, DOC/DOCX, XLS/XLSX, JPG/PNG maks. 10 MB).\n' +
      '4. Klik "Kirim Data & Simpan Dokumen".\n\n' +
      'Butuh bantuan admin untuk laporan tertentu? Ketik "hubungi admin".'
    );
  }

  // KPI / jam kerja aman / LTI / statistik
  if (/(kpi|jam kerja|lti|statistik|apd|skor audit|zero accident)/.test(clean) && kpi) {
    return (
      `Ringkasan Indikator Kinerja K3 terkini:\n` +
      `• Status: ${kpi.status_label}\n` +
      `• Jam Kerja Aman: ${Number(kpi.safe_work_hours).toLocaleString('id-ID')} jam\n` +
      `• Kasus LTI: ${kpi.lti_cases} kasus\n` +
      `• Kepatuhan APD: ${kpi.apd_compliance}%\n` +
      `• Skor Audit SMK3: ${kpi.audit_score}%`
    );
  }

  // Dokumen SOP / HIRADC / JSA / PTW / SMK3
  if (/(sop|dokumen|hiradc|jsa|permit|ptw|izin kerja|manual|smk3|unduh|download|pdf|excel)/.test(clean)) {
    const list = docs
      .slice(0, 6)
      .map((d) => `• ${d.title} (${d.doc_code})`)
      .join('\n');
    return (
      `Dokumen induk & SOP tersedia di bagian "Direktori Dokumen Induk & SOP SMK3":\n${list}\n\n` +
      'Jika dokumen yang dicari belum tersedia, ketik "hubungi admin" agar Tim HSE bisa mengirimkannya.'
    );
  }

  // Jadwal kegiatan (P5M, Fire Drill, Safety Induction, MCU)
  if (/(kegiatan|jadwal|toolbox|p5m|fire drill|simulasi|induction|induksi|mcu|kesehatan|limbah)/.test(clean)) {
    return (
      'Program rutin HSE PT PUTERAKO INTI BUANA:\n' +
      '• Toolbox Meeting (P5M): Setiap pagi pukul 07.30 WIB\n' +
      '• Inspeksi K3 & Patroli Lapangan: Mingguan & Bulanan\n' +
      '• Simulasi Tanggap Darurat (Fire Drill): Per Semester\n' +
      '• Safety Induction: Setiap karyawan baru masuk kerja\n' +
      '• Pemantauan Lingkungan & Limbah B3: Berkala Triwulan\n' +
      '• Fit to Work & MCU: Harian & Tahunan\n\n' +
      'Detail lengkapnya ada di bagian "Kegiatan Rutin HSE".'
    );
  }

  // Regulasi / Kebijakan K3 / Stop Work Authority
  if (/(regulasi|uu |pp |permenaker|kebijakan|stop work|ketinggian|listrik|iso)/.test(clean)) {
    return (
      'Kebijakan K3 kami mengacu pada:\n' +
      '• UU No. 1 Tahun 1970 (Keselamatan Kerja)\n' +
      '• PP No. 50 Tahun 2012 (SMK3)\n' +
      '• Permenaker No. 8/2010 (APD)\n' +
      '• Permenaker No. 9/2016 (K3 Bekerja di Ketinggian)\n' +
      '• Permenaker No. 12/2015 (K3 Listrik)\n' +
      'Setiap pekerja berhak melakukan Stop Work Authority bila menemukan kondisi tidak aman!'
    );
  }

  // Kontak / Alamat / Email / Hotline
  if (/(kontak|nomor|telepon|telp|wa|whatsapp|email|alamat|lokasi kantor|kantor|surabaya)/.test(clean)) {
    return (
      'Kontak Resmi PT PUTERAKO INTI BUANA:\n' +
      '• Alamat: Komplek Ruko Atom Megah, Jl. Gembong 32 H, Surabaya 60141\n' +
      '• Hotline K3: (031) 3761298 / 0895-3267-68577\n' +
      `• Email HSE: ${env.alertEmail}\n` +
      '• Website: www.puterako.com'
    );
  }

  // Default fallback ramah + tawarkan sambungkan ke Admin
  return (
    'Terima kasih pertanyaannya! Untuk pertanyaan spesifik tersebut, saya bisa menyambungkan Anda langsung ke Admin HSE PT PUTERAKO INTI BUANA.\n\n' +
    'Silakan klik tombol "Hubungi Admin" di atas atau balas dengan kata "hubungi admin".'
  );
}

async function getAiReply(history, userMessage) {
  const geminiText = await generateGeminiReply(history, userMessage);
  if (geminiText) return geminiText;
  return generateLocalReply(userMessage);
}

module.exports = {
  AI_SENDER_NAME,
  shouldHandoffToAdmin,
  isEmergencyMessage,
  getAiReply,
};
