const { env } = require('../config/env');

/**
 * Mengirim notifikasi otomatis opsional ke webhook (WA Gateway / Email / n8n / Make)
 * apabila ALERT_WEBHOOK_URL diisi di file .env.
 * Gagal kirim webhook tidak akan menggagalkan penyimpanan laporan ke database.
 */
async function sendReportWebhookAlert(report) {
  if (!env.alertWebhookUrl) return false;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(env.alertWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        event: 'hse.report.created',
        source: 'Portal HSE PT PUTERAKO INTI BUANA',
        targetEmail: env.alertEmail,
        targetWhatsapp: env.whatsappHotline,
        report: {
          id: report.id,
          tanggal: report.tanggal,
          pelapor: report.pelapor,
          departemen: report.departemen,
          jenis: report.jenis,
          lokasi: report.lokasi,
          risiko: report.risiko,
          status: report.status,
          deskripsi: report.deskripsi,
          fileName: report.fileName,
        },
        sentAt: new Date().toISOString(),
      }),
    });
    clearTimeout(timeout);

    if (!response.ok) {
      console.warn(`[WEBHOOK] Gagal kirim alert (HTTP ${response.status})`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[WEBHOOK] Alert tidak terkirim:', err.message);
    return false;
  }
}

module.exports = { sendReportWebhookAlert };
