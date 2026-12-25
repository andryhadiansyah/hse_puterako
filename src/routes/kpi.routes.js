const express = require('express');
const { z } = require('zod');
const { env, ALLOWED_KPI_STATUSES } = require('../config/env');
const { all, get, run } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const updateKpiSchema = z.object({
  statusLabel: z.enum(ALLOWED_KPI_STATUSES, {
    errorMap: () => ({ message: 'Status KPI harus: Aman, Waspada, atau Siaga.' }),
  }),
  safeWorkHours: z.coerce.number().int().min(0).max(999999999),
  ltiCases: z.coerce.number().int().min(0).max(99999),
  apdCompliance: z.coerce.number().min(0).max(100),
  auditScore: z.coerce.number().min(0).max(100),
});

function formatKpiRow(row) {
  return {
    statusLabel: row.status_label,
    safeWorkHours: Number(row.safe_work_hours),
    ltiCases: Number(row.lti_cases),
    apdCompliance: Number(row.apd_compliance),
    auditScore: Number(row.audit_score),
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

// GET /api/kpi
router.get('/', (_req, res) => {
  const row = get('SELECT * FROM kpi_metrics WHERE id = 1');
  if (!row) {
    return res.status(404).json({
      success: false,
      message: 'Data KPI belum tersedia.',
    });
  }

  // Hitung ringkasan otomatis dari tabel laporan K3
  const summary = get(`
    SELECT
      COUNT(*) AS totalReports,
      SUM(CASE WHEN risiko = 'Tinggi' THEN 1 ELSE 0 END) AS highRisk,
      SUM(CASE WHEN risiko = 'Sedang' THEN 1 ELSE 0 END) AS mediumRisk,
      SUM(CASE WHEN risiko = 'Rendah' THEN 1 ELSE 0 END) AS lowRisk,
      SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS openCount,
      SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressCount,
      SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) AS closedCount,
      SUM(CASE WHEN risiko = 'Tinggi' AND status != 'Closed' THEN 1 ELSE 0 END) AS activeHighRisk
    FROM reports
  `);

  const byDepartment = all(`
    SELECT departemen, COUNT(*) AS total
    FROM reports
    GROUP BY departemen
    ORDER BY total DESC, departemen ASC
  `);

  const byMonth = all(`
    SELECT strftime('%Y-%m', tanggal) AS month, COUNT(*) AS total
    FROM reports
    WHERE tanggal IS NOT NULL AND length(tanggal) >= 7
    GROUP BY strftime('%Y-%m', tanggal)
    ORDER BY month DESC
    LIMIT 6
  `).reverse();

  const ptwPending = get("SELECT COUNT(*) AS total FROM permits WHERE status = 'Pending'");
  const tbmToday = get(
    "SELECT COUNT(*) AS total FROM tbm_attendances WHERE meeting_date = date('now', 'localtime')"
  );
  const compRows = all('SELECT expiry_date FROM compliance_items');
  const today0 = new Date();
  today0.setHours(0, 0, 0, 0);
  let expiredCount = 0;
  let expiringSoonCount = 0;
  for (const rowItem of compRows) {
    const exp = new Date(`${rowItem.expiry_date}T00:00:00`);
    const days = Math.ceil((exp.getTime() - today0.getTime()) / (1000 * 60 * 60 * 24));
    if (days < 0) expiredCount++;
    else if (days <= 30) expiringSoonCount++;
  }

  res.json({
    success: true,
    data: {
      ...formatKpiRow(row),
      whatsappHotline: env.whatsappHotline,
      alertEmail: env.alertEmail,
      alerts: {
        pendingPermits: Number(ptwPending?.total || 0),
        expiredCompliance: expiredCount,
        expiringSoonCompliance: expiringSoonCount,
        tbmTodayCount: Number(tbmToday?.total || 0),
      },
      reportSummary: {
        totalReports: Number(summary?.totalReports || 0),
        highRisk: Number(summary?.highRisk || 0),
        mediumRisk: Number(summary?.mediumRisk || 0),
        lowRisk: Number(summary?.lowRisk || 0),
        openCount: Number(summary?.openCount || 0),
        inProgressCount: Number(summary?.inProgressCount || 0),
        closedCount: Number(summary?.closedCount || 0),
        activeHighRisk: Number(summary?.activeHighRisk || 0),
        byDepartment: byDepartment.map((d) => ({
          departemen: d.departemen,
          total: Number(d.total),
        })),
        byMonth: byMonth.map((m) => ({
          month: m.month,
          total: Number(m.total),
        })),
      },
    },
  });
});

// PUT /api/kpi (Admin HSE)
router.put('/', requireAdmin, (req, res, next) => {
  try {
    const data = updateKpiSchema.parse(req.body);
    const updatedBy = req.user.fullName || req.user.username;

    run(
      `UPDATE kpi_metrics
       SET status_label = ?,
           safe_work_hours = ?,
           lti_cases = ?,
           apd_compliance = ?,
           audit_score = ?,
           updated_by = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = 1`,
      [
        data.statusLabel,
        data.safeWorkHours,
        data.ltiCases,
        Math.round(data.apdCompliance * 10) / 10,
        Math.round(data.auditScore * 10) / 10,
        updatedBy,
      ]
    );

    const updated = get('SELECT * FROM kpi_metrics WHERE id = 1');
    res.json({
      success: true,
      message: 'Indikator Kinerja K3 berhasil diperbarui.',
      data: formatKpiRow(updated),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
