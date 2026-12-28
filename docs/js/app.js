/**
 * Logika Utama Frontend Portal HSE PT PUTERAKO INTI BUANA.
 * Terhubung penuh ke Backend REST API (src/routes/*) melalui window.HSEApi.
 */
(() => {
  const state = {
    adminUser: null,
    kpi: null,
    activities: [],
    activityFilter: 'all',
    documents: [],
    reports: [],
    reportFilters: {
      search: '',
      month: '',
      departemen: 'all',
      risiko: 'all',
      status: 'all',
    },
    whatsappHotline: '62895326768577',
    alertEmail: 'hse.department@puterako.co.id',
    selectedFile: null,
    chat: {
      isOpen: false,
      roomId: '',
      roomMode: 'ai',
      userName: '',
      department: 'Operasional & Produksi',
      activeAdminRoomId: '',
      activeAdminRoomUser: '',
      activeAdminRoomMode: 'ai',
      rooms: [],
      messages: [],
      unreadCount: 0,
      eventSource: null,
    },
  };

  let toastTimer = null;
  let searchDebounceTimer = null;

  // =========================================================
  // Helper Keamanan & Utilitas
  // =========================================================
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumberID(num) {
    return Number(num || 0).toLocaleString('id-ID');
  }

  function showNotification(message, type = 'success') {
    const toast = document.getElementById('toast-notification');
    const box = document.getElementById('toast-box');
    const icon = document.getElementById('toast-icon');
    const text = document.getElementById('toast-message');

    text.textContent = message;
    if (type === 'error') {
      box.className =
        'bg-rose-900 text-white px-5 py-3.5 rounded-xl shadow-2xl border border-rose-500/60 flex items-center gap-3';
      icon.className = 'fa-solid fa-circle-exclamation text-rose-300 text-lg';
    } else if (type === 'info') {
      box.className =
        'bg-navy-900 text-white px-5 py-3.5 rounded-xl shadow-2xl border border-gold-500/60 flex items-center gap-3';
      icon.className = 'fa-solid fa-circle-info text-gold-500 text-lg';
    } else {
      box.className =
        'bg-navy-900 text-white px-5 py-3.5 rounded-xl shadow-2xl border border-emerald-500/40 flex items-center gap-3';
      icon.className = 'fa-solid fa-circle-check text-emerald-400 text-lg';
    }

    // Toast berada di kanan bawah, geser ke kiri saat Live Chat aktif agar tidak bertabrakan
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3800);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function openDetailModal(
    title,
    badge,
    paragraphs,
    extraActionsHtml = '',
    previewHtml = ''
  ) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-badge').textContent = badge;
    const bodyEl = document.getElementById('modal-body');
    bodyEl.innerHTML = '';

    for (const item of paragraphs) {
      const p = document.createElement('p');
      if (item.label) {
        const strong = document.createElement('strong');
        strong.className = 'text-navy-900';
        strong.textContent = `${item.label}: `;
        p.appendChild(strong);
      }
      p.appendChild(document.createTextNode(item.text));
      bodyEl.appendChild(p);
    }

    if (previewHtml) {
      const wrap = document.createElement('div');
      wrap.className = 'mt-4 pt-3 border-t border-slate-100';
      wrap.innerHTML = previewHtml;
      bodyEl.appendChild(wrap);
    }

    const extraEl = document.getElementById('modal-extra-actions');
    if (extraEl) extraEl.innerHTML = extraActionsHtml;

    openModal('detail-modal');
  }

  function buildReportShareText(record) {
    const lines = [
      'LAPORAN K3 - PT PUTERAKO INTI BUANA',
      `ID: HSE-${record.id}`,
      `Jenis: ${record.jenis}`,
      `Risiko: ${record.risiko} | Status: ${record.status}`,
      `Tanggal: ${record.tanggal}`,
      `Pelapor: ${record.pelapor} (${record.departemen})`,
      `Lokasi: ${record.lokasi}`,
      `Deskripsi: ${record.deskripsi}`,
      `Lampiran: ${record.fileName}`,
    ];
    if (record.catatanTindakLanjut) {
      lines.push(`Tindak Lanjut: ${record.catatanTindakLanjut}`);
    }
    return lines.join('\n');
  }

  function buildWhatsAppUrl(record) {
    const phone = (state.whatsappHotline || '62895326768577').replace(/\D/g, '');
    return `https://wa.me/${phone}?text=${encodeURIComponent(
      buildReportShareText(record)
    )}`;
  }

  function buildEmailUrl(record) {
    const to = state.alertEmail || 'hse.department@puterako.co.id';
    const subject = `[HSE ${record.risiko.toUpperCase()}] ${record.jenis} - ${record.lokasi}`;
    const body = buildReportShareText(record);
    return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
  }

  function buildAttachmentPreviewHtml(record) {
    if (!record.hasFile || !record.fileUrl) return '';
    const lower = String(record.fileName || '').toLowerCase();
    const inlineUrl = record.fileUrl.startsWith('data:') ? record.fileUrl : `${record.fileUrl}?inline=1`;

    if (
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.png')
    ) {
      return `
        <div class="text-xs font-bold text-slate-700 mb-2">Preview Foto Bukti</div>
        <a href="${escapeHtml(inlineUrl)}" target="_blank" rel="noopener noreferrer" class="block rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
          <img src="${escapeHtml(inlineUrl)}" alt="Lampiran ${escapeHtml(
        record.fileName
      )}" class="w-full max-h-64 object-contain">
        </a>
      `;
    }

    if (lower.endsWith('.pdf')) {
      return `
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold text-slate-700">Preview Dokumen PDF</span>
          <a href="${escapeHtml(inlineUrl)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-semibold text-emerald-700 hover:underline">
            Buka Tab Baru <i class="fa-solid fa-arrow-up-right-from-square ml-0.5"></i>
          </a>
        </div>
        <iframe src="${escapeHtml(inlineUrl)}" title="Preview ${escapeHtml(
        record.fileName
      )}" class="w-full h-64 rounded-xl border border-slate-200 bg-slate-50"></iframe>
      `;
    }

    return '';
  }

  function triggerPrintWithLetterhead(area) {
    const img = area.querySelector('img.print-letterhead');
    if (img && !img.complete) {
      let printed = false;
      const done = () => {
        if (printed) return;
        printed = true;
        window.print();
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(done, 1500);
      return;
    }
    window.print();
  }

  function printSingleReport(record) {
    const area = document.getElementById('print-area');
    const nowLabel = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    area.innerHTML = `
      <img src="./assets/kop-puterako.png" alt="Kop Surat PT PUTERAKO INTI BUANA" class="print-letterhead">

      <div style="border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 14px; display:flex; justify-content:space-between; align-items:flex-end;">
        <div>
          <div style="font-size:14px; font-weight:800; color:#0B192C; letter-spacing:0.3px;">LAPORAN RESMI HSE / K3</div>
          <div style="font-size:11px; color:#047857; font-weight:700;">Departemen Health, Safety &amp; Environment (HSE)</div>
          <div style="font-size:10px; color:#64748b;">Kode Referensi: HSE-${escapeHtml(record.id)}</div>
        </div>
        <div style="text-align:right; font-size:10px; color:#475569;">
          <div>Dicetak: ${escapeHtml(nowLabel)} WIB</div>
          <div>Standar: SMK3 PP No. 50/2012</div>
        </div>
      </div>

      <h2 style="font-size:14px; margin:0 0 10px 0; color:#0B192C;">${escapeHtml(record.jenis)}</h2>

      <table style="margin-bottom: 16px;">
        <tbody>
          <tr><th style="width:180px;">ID Laporan</th><td>HSE-${escapeHtml(record.id)}</td></tr>
          <tr><th>Tanggal Kegiatan</th><td>${escapeHtml(record.tanggal)}</td></tr>
          <tr><th>Nama Pelapor</th><td>${escapeHtml(record.pelapor)}</td></tr>
          <tr><th>Departemen / Divisi</th><td>${escapeHtml(record.departemen)}</td></tr>
          <tr><th>Lokasi Area Kerja</th><td>${escapeHtml(record.lokasi)}</td></tr>
          <tr><th>Tingkat Risiko</th><td><strong>${escapeHtml(record.risiko)}</strong></td></tr>
          <tr><th>Status Tindak Lanjut</th><td><strong>${escapeHtml(record.status)}</strong>${
            record.closedAt
              ? ` <span style="color:#047857; font-size:10px;">(Ditutup: ${escapeHtml(record.closedAt)}${record.closedBy ? ` oleh ${escapeHtml(record.closedBy)}` : ''})</span>`
              : ''
          }</td></tr>
          <tr><th>Lampiran Bukti</th><td>${escapeHtml(record.fileName)}</td></tr>
          <tr><th>Deskripsi Temuan</th><td style="white-space:pre-wrap;">${escapeHtml(record.deskripsi)}</td></tr>
          <tr><th>Catatan Tindak Lanjut HSE</th><td style="white-space:pre-wrap;">${escapeHtml(record.catatanTindakLanjut || '-')}</td></tr>
          ${
            record.closeFileName
              ? `<tr><th>Bukti Penyelesaian</th><td>${escapeHtml(record.closeFileName)}</td></tr>`
              : ''
          }
        </tbody>
      </table>
      ${
        record.status === 'Closed'
          ? `<div style="display:inline-block; border:2px solid #047857; color:#047857; padding:6px 14px; border-radius:8px; font-weight:800; font-size:11px; letter-spacing:1px; margin-bottom:10px;">✓ STATUS: CLOSED / SELESAI</div>`
          : ''
      }

      <div style="margin-top:40px; display:flex; justify-content:space-between; font-size:11px; text-align:center;">
        <div style="width:200px;">
          <div>Dilaporkan oleh,</div>
          <div style="height:56px;"></div>
          <div style="border-top:1px solid #334155; padding-top:4px; font-weight:700;">${escapeHtml(record.pelapor)}</div>
        </div>
        <div style="width:200px;">
          <div>Diverifikasi Departemen HSE,</div>
          <div style="height:56px;"></div>
          <div style="border-top:1px solid #334155; padding-top:4px; font-weight:700;">Pejabat / Admin K3</div>
        </div>
      </div>
    `;
    triggerPrintWithLetterhead(area);
  }

  function printRecapReports() {
    const area = document.getElementById('print-area');
    const nowLabel = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const filterInfo = [];
    if (state.reportFilters.month) filterInfo.push(`Bulan: ${state.reportFilters.month}`);
    if (state.reportFilters.departemen !== 'all')
      filterInfo.push(`Departemen: ${state.reportFilters.departemen}`);
    if (state.reportFilters.risiko !== 'all')
      filterInfo.push(`Risiko: ${state.reportFilters.risiko}`);
    if (state.reportFilters.status !== 'all')
      filterInfo.push(`Status: ${state.reportFilters.status}`);
    if (state.reportFilters.search)
      filterInfo.push(`Kata kunci: "${state.reportFilters.search}"`);

    const rowsHtml = state.reports
      .map(
        (r, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(r.tanggal)}</td>
        <td>${escapeHtml(r.pelapor)}<br><span style="color:#64748b;">${escapeHtml(r.departemen)}</span></td>
        <td><strong>${escapeHtml(r.jenis)}</strong><br><span style="color:#64748b;">${escapeHtml(r.lokasi)}</span></td>
        <td>${escapeHtml(r.risiko)}</td>
        <td>${escapeHtml(r.status)}</td>
        <td>${escapeHtml(r.deskripsi)}</td>
        <td>${escapeHtml(r.catatanTindakLanjut || '-')}</td>
      </tr>
    `
      )
      .join('');

    area.innerHTML = `
      <img src="./assets/kop-puterako.png" alt="Kop Surat PT PUTERAKO INTI BUANA" class="print-letterhead">

      <div style="border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 12px; display:flex; justify-content:space-between; align-items:flex-end;">
        <div>
          <div style="font-size:14px; font-weight:800; color:#0B192C;">REKAPITULASI ARSIP LAPORAN HSE / K3</div>
          <div style="font-size:10px; color:#64748b;">${escapeHtml(
            filterInfo.length ? filterInfo.join(' • ') : 'Semua Data Laporan'
          )}</div>
        </div>
        <div style="text-align:right; font-size:10px; color:#475569;">
          <div>Dicetak: ${escapeHtml(nowLabel)} WIB</div>
          <div>Total Baris: ${state.reports.length}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>No</th>
            <th>Tanggal</th>
            <th>Pelapor / Divisi</th>
            <th>Jenis &amp; Lokasi</th>
            <th>Risiko</th>
            <th>Status</th>
            <th>Deskripsi</th>
            <th>Tindak Lanjut</th>
          </tr>
        </thead>
        <tbody>
          ${
            rowsHtml ||
            '<tr><td colspan="8" style="text-align:center; color:#64748b;">Tidak ada data laporan.</td></tr>'
          }
        </tbody>
      </table>
    `;
    triggerPrintWithLetterhead(area);
  }

  // =========================================================
  // Jam Digital WIB & Logo Fallback
  // =========================================================
  function updateHSEClock() {
    const clockEl = document.getElementById('hseClock');
    const dateEl = document.getElementById('hseDate');
    if (!clockEl || !dateEl) return;

    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour12: false,
    });
    dateEl.textContent = now.toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }

  function setupLogoFallback() {
    // Logo PUTERAKO sekarang tampil langsung dari /assets/logo-puterako.jpg
  }

  // =========================================================
  // Status Login Admin HSE
  // =========================================================
  function applyAdminUI() {
    const banner = document.getElementById('admin-banner');
    const displayName = document.getElementById('admin-display-name');
    const authBtn = document.getElementById('admin-auth-btn');
    const mobileAdminBtn = document.getElementById('mobile-admin-btn');

    if (state.adminUser) {
      document.body.classList.add('is-admin');
      banner.classList.remove('hidden');
      displayName.textContent = state.adminUser.fullName || state.adminUser.username;
      authBtn.innerHTML =
        '<i class="fa-solid fa-gauge-high text-emerald-600"></i><span>Dashboard Admin</span>';
      mobileAdminBtn.innerHTML =
        '<i class="fa-solid fa-gauge-high mr-1.5"></i> Buka Dashboard Admin';
    } else {
      document.body.classList.remove('is-admin');
      banner.classList.add('hidden');
      authBtn.innerHTML = '<i class="fa-solid fa-user-lock"></i><span>Admin HSE</span>';
      mobileAdminBtn.innerHTML =
        '<i class="fa-solid fa-user-lock mr-1.5"></i> Dashboard Admin HSE';
    }

    // Sinkronkan mode Live Chat (User vs Admin Inbox)
    if (typeof syncChatMode === 'function') {
      syncChatMode();
    }
  }

  async function restoreAdminSession() {
    if (!window.HSEApi.getToken()) {
      state.adminUser = null;
      applyAdminUI();
      return;
    }
    try {
      const res = await window.HSEApi.me();
      state.adminUser = res.data;
    } catch (_err) {
      window.HSEApi.setToken('');
      state.adminUser = null;
    }
    applyAdminUI();
  }

  function logoutAdmin() {
    window.HSEApi.setToken('');
    state.adminUser = null;
    applyAdminUI();
    showNotification('Berhasil keluar dari mode Admin HSE.', 'info');
  }

  // =========================================================
  // Render KPI K3
  // =========================================================
  function renderKpi() {
    const kpi = state.kpi;
    if (!kpi) return;

    document.getElementById('kpi-safe-hours').textContent = formatNumberID(
      kpi.safeWorkHours
    );
    document.getElementById('kpi-lti-cases').textContent = `${formatNumberID(
      kpi.ltiCases
    )} Kasus`;
    document.getElementById('kpi-apd').textContent = `${kpi.apdCompliance}%`;
    document.getElementById('kpi-audit').textContent = `${kpi.auditScore}%`;

    const badge = document.getElementById('kpi-status-badge');
    badge.textContent = `Status: ${kpi.statusLabel}`;
    if (kpi.statusLabel === 'Siaga') {
      badge.className =
        'px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold';
    } else if (kpi.statusLabel === 'Waspada') {
      badge.className =
        'px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-semibold';
    } else {
      badge.className =
        'px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold';
    }

    document.getElementById(
      'kpi-updated-at'
    ).textContent = `Pembaruan: ${kpi.updatedAt || '-'} (${kpi.updatedBy || 'Sistem'})`;

    if (kpi.whatsappHotline) {
      state.whatsappHotline = kpi.whatsappHotline;
    }
    if (kpi.alertEmail) {
      state.alertEmail = kpi.alertEmail;
    }

    if (kpi.reportSummary) {
      const s = kpi.reportSummary;
      document.getElementById('summary-open').textContent = s.openCount;
      document.getElementById('summary-progress').textContent = s.inProgressCount;
      document.getElementById('summary-closed').textContent = s.closedCount;

      // Alert banner jika ada temuan Risiko Tinggi yang masih Open / In Progress
      const alertBox = document.getElementById('high-risk-alert');
      const alertText = document.getElementById('high-risk-alert-text');
      if (s.activeHighRisk > 0) {
        alertBox.classList.remove('hidden');
        alertText.textContent = `Terdapat ${s.activeHighRisk} temuan Risiko Tinggi yang belum Closed. Harap segera ditindaklanjuti!`;
      } else {
        alertBox.classList.add('hidden');
      }

      renderAnalyticsCharts(s);
    }
  }

  function renderAnalyticsCharts(summary) {
    const riskEl = document.getElementById('chart-risk-container');
    const deptEl = document.getElementById('chart-dept-container');
    const total = Math.max(1, Number(summary.totalReports || 0));

    const riskItems = [
      { label: 'Risiko Tinggi', value: summary.highRisk || 0, bar: 'bg-rose-500' },
      { label: 'Risiko Sedang', value: summary.mediumRisk || 0, bar: 'bg-amber-400' },
      { label: 'Risiko Rendah', value: summary.lowRisk || 0, bar: 'bg-emerald-500' },
    ];

    riskEl.innerHTML = riskItems
      .map((item) => {
        const pct = Math.round((item.value / total) * 100);
        return `
          <div>
            <div class="flex justify-between mb-1">
              <span class="font-semibold text-slate-700">${escapeHtml(item.label)}</span>
              <span class="text-slate-500">${item.value} (${pct}%)</span>
            </div>
            <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div class="${item.bar} h-full rounded-full transition-all" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    const depts = summary.byDepartment || [];
    if (depts.length === 0) {
      deptEl.innerHTML =
        '<div class="text-slate-400">Belum ada data departemen.</div>';
      return;
    }

    deptEl.innerHTML = depts
      .map((d) => {
        const pct = Math.round((d.total / total) * 100);
        return `
          <div>
            <div class="flex justify-between mb-1 gap-2">
              <span class="font-semibold text-slate-700 truncate">${escapeHtml(d.departemen)}</span>
              <span class="text-slate-500 shrink-0">${d.total} laporan</span>
            </div>
            <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div class="bg-navy-800 h-full rounded-full transition-all" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    const monthEl = document.getElementById('chart-month-container');
    if (monthEl) {
      const months = summary.byMonth || [];
      if (months.length === 0) {
        monthEl.innerHTML =
          '<div class="text-slate-400">Belum ada data bulanan.</div>';
        return;
      }
      const maxMonth = Math.max(1, ...months.map((m) => m.total));
      monthEl.innerHTML = months
        .map((m) => {
          const pct = Math.round((m.total / maxMonth) * 100);
          return `
            <button type="button" data-month-filter="${escapeHtml(
              m.month
            )}" class="w-full text-left group">
              <div class="flex justify-between mb-1">
                <span class="font-semibold text-slate-700 group-hover:text-emerald-700">${escapeHtml(
                  m.month
                )}</span>
                <span class="text-slate-500">${m.total} laporan</span>
              </div>
              <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="bg-gold-500 group-hover:bg-emerald-500 h-full rounded-full transition-all" style="width:${pct}%"></div>
              </div>
            </button>
          `;
        })
        .join('');
    }
  }

  async function loadKpi() {
    try {
      const res = await window.HSEApi.getKpi();
      state.kpi = res.data;
      renderKpi();
    } catch (err) {
      console.error('Gagal memuat KPI:', err);
    }
  }

  // =========================================================
  // Render Kegiatan HSE
  // =========================================================
  function getCategoryBadgeStyle(category) {
    if (category === 'harian') {
      return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    }
    if (category === 'pelatihan') {
      return 'bg-gold-500/20 text-gold-500 border border-gold-500/30';
    }
    return 'bg-white/15 text-white';
  }

  function renderActivities() {
    const grid = document.getElementById('activity-grid');
    if (state.activities.length === 0) {
      grid.innerHTML =
        '<div class="col-span-full py-10 text-center text-slate-400 text-sm">Belum ada kegiatan HSE pada kategori ini.</div>';
      return;
    }

    grid.innerHTML = state.activities
      .map(
        (item) => `
      <div class="activity-card bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col">
        <div class="h-44 bg-gradient-to-r ${escapeHtml(
          item.gradientClass
        )} p-6 flex flex-col justify-between relative">
          <div class="flex justify-between items-start gap-2">
            <span class="px-3 py-1 rounded-lg ${getCategoryBadgeStyle(
              item.category
            )} text-xs font-semibold">${escapeHtml(item.categoryLabel)}</span>
            <i class="${escapeHtml(item.iconClass)} text-2xl ${escapeHtml(
          item.iconColorClass
        )}"></i>
          </div>
          <h3 class="font-display font-bold text-xl text-white">${escapeHtml(
            item.title
          )}</h3>
        </div>
        <div class="p-6 flex-1 flex flex-col justify-between">
          <p class="text-sm text-slate-600 leading-relaxed mb-5">${escapeHtml(
            item.summary
          )}</p>
          <div class="flex items-center justify-between pt-4 border-t border-slate-100 gap-2">
            <span class="text-xs text-slate-500 truncate"><i class="fa-regular fa-clock mr-1"></i> ${escapeHtml(
              item.schedule
            )}</span>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" data-action="edit-activity" data-id="${
                item.id
              }" class="admin-only text-xs font-bold text-amber-700 hover:text-amber-900" title="Edit Kegiatan">
                <i class="fa-solid fa-pen"></i>
              </button>
              <button type="button" data-action="delete-activity" data-id="${
                item.id
              }" class="admin-only text-xs font-bold text-rose-600 hover:text-rose-800" title="Hapus Kegiatan">
                <i class="fa-solid fa-trash"></i>
              </button>
              <button type="button" data-action="view-activity" data-id="${
                item.id
              }" class="text-xs font-bold text-navy-900 hover:text-emerald-700 flex items-center gap-1">
                Detail <i class="fa-solid fa-arrow-right"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    `
      )
      .join('');
  }

  async function loadActivities() {
    try {
      const res = await window.HSEApi.getActivities(state.activityFilter);
      state.activities = res.data;
      renderActivities();
    } catch (err) {
      showNotification(err.message || 'Gagal memuat kegiatan HSE.', 'error');
    }
  }

  // =========================================================
  // Render Direktori Dokumen SMK3
  // =========================================================
  function getDocIcon(fileType) {
    const type = String(fileType || '').toUpperCase();
    if (type === 'XLS' || type === 'XLSX') {
      return {
        wrap: 'bg-emerald-500/20 text-emerald-400',
        icon: 'fa-solid fa-file-excel',
      };
    }
    if (type === 'DOC' || type === 'DOCX') {
      return {
        wrap: 'bg-sky-500/20 text-sky-400',
        icon: 'fa-solid fa-file-word',
      };
    }
    return {
      wrap: 'bg-rose-500/20 text-rose-400',
      icon: 'fa-solid fa-file-pdf',
    };
  }

  function renderDocuments() {
    const grid = document.getElementById('smk3-docs-grid');
    if (state.documents.length === 0) {
      grid.innerHTML =
        '<div class="col-span-full py-6 text-center text-slate-400 text-xs">Belum ada dokumen SMK3.</div>';
      return;
    }

    grid.innerHTML = state.documents
      .map((doc) => {
        const iconStyle = getDocIcon(doc.fileType);
        const downloadAction = doc.hasFile
          ? `<a href="${escapeHtml(
              doc.downloadUrl
            )}" class="px-3 py-2 rounded-lg bg-slate-800 hover:bg-emerald-600 text-xs font-semibold text-white transition-colors inline-flex items-center gap-1">
               <i class="fa-solid fa-download"></i> Unduh
             </a>`
          : `<button type="button" data-action="doc-not-uploaded" data-title="${escapeHtml(
              doc.title
            )}" class="px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-slate-200 transition-colors inline-flex items-center gap-1">
               <i class="fa-solid fa-circle-info"></i> Info
             </button>`;

        return `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-navy-900/90 border border-slate-700/80 hover:border-emerald-500/50 transition-all">
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-10 h-10 shrink-0 rounded-lg ${iconStyle.wrap} flex items-center justify-center">
              <i class="${iconStyle.icon} text-lg"></i>
            </div>
            <div class="min-w-0">
              <h4 class="text-sm font-bold text-white truncate">${escapeHtml(
                doc.title
              )}</h4>
              <p class="text-xs text-slate-400 truncate">
                Kode: ${escapeHtml(doc.docCode)} • ${escapeHtml(
          doc.fileType
        )} (${escapeHtml(doc.fileSizeLabel)})
                ${
                  doc.hasFile
                    ? ''
                    : ' • <span class="text-amber-400">Belum diunggah</span>'
                }
              </p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${downloadAction}
            <button type="button" data-action="replace-doc-file" data-id="${
              doc.id
            }" data-title="${escapeHtml(
          doc.title
        )}" class="admin-only px-2.5 py-2 rounded-lg bg-gold-500/20 hover:bg-gold-500 text-gold-500 hover:text-navy-950 text-xs font-semibold transition-colors" title="Upload / Ganti File">
              <i class="fa-solid fa-upload"></i>
            </button>
            <button type="button" data-action="delete-doc" data-id="${
              doc.id
            }" class="admin-only px-2.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-semibold transition-colors" title="Hapus Dokumen">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </div>
      `;
      })
      .join('');
  }

  async function loadDocuments() {
    try {
      const res = await window.HSEApi.getDocuments();
      state.documents = res.data;
      renderDocuments();
    } catch (err) {
      showNotification(err.message || 'Gagal memuat dokumen SMK3.', 'error');
    }
  }

  // =========================================================
  // Render Arsip Laporan K3
  // =========================================================
  function getRiskBadge(risk) {
    if (risk === 'Tinggi') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">Tinggi</span>';
    }
    if (risk === 'Sedang') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Sedang</span>';
    }
    return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">Rendah</span>';
  }

  function getStatusBadge(status) {
    if (status === 'Closed') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Closed</span>';
    }
    if (status === 'In Progress') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">In Progress</span>';
    }
    return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">Open</span>';
  }

  function renderReportsTable(totalAll) {
    const tbody = document.getElementById('records-table-body');
    const badgeTotal = document.getElementById('total-records-badge');
    const exportBtn = document.getElementById('export-csv-btn');

    badgeTotal.textContent = `Total: ${totalAll} Dokumen`;
    exportBtn.href = window.HSEApi.getExportCsvUrl(state.reportFilters);

    if (state.reports.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="py-8 text-center text-slate-400 text-xs">Tidak ada laporan yang cocok dengan filter saat ini.</td></tr>';
      return;
    }

    tbody.innerHTML = state.reports
      .map((item) => {
        const attachmentHtml = item.hasFile
          ? `<a href="${escapeHtml(
              item.fileUrl
            )}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-medium max-w-[140px] truncate transition-colors" title="Unduh ${escapeHtml(
              item.fileName
            )}">
               <i class="fa-solid fa-download text-emerald-600 shrink-0"></i>
               <span class="truncate">${escapeHtml(item.fileName)}</span>
             </a>`
          : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-medium max-w-[140px] truncate" title="${escapeHtml(
              item.fileName
            )} (data contoh)">
               <i class="fa-solid fa-paperclip text-navy-700 shrink-0"></i>
               <span class="truncate">${escapeHtml(item.fileName)}</span>
             </span>`;

        return `
        <tr class="hover:bg-slate-50/90 transition-colors">
          <td class="py-3.5 px-4 align-top">
            <div class="font-bold text-navy-900 text-xs">${escapeHtml(
              item.pelapor
            )}</div>
            <div class="text-[11px] text-slate-500">${escapeHtml(
              item.departemen
            )}</div>
            <div class="text-[11px] text-emerald-700 font-medium mt-0.5"><i class="fa-regular fa-calendar mr-1"></i>${escapeHtml(
              item.tanggal
            )}</div>
          </td>
          <td class="py-3.5 px-4 align-top">
            <div class="font-semibold text-slate-800 text-xs">${escapeHtml(
              item.jenis
            )}</div>
            <div class="text-[11px] text-slate-500 mt-0.5"><i class="fa-solid fa-location-dot text-gold-600 mr-1"></i>${escapeHtml(
              item.lokasi
            )}</div>
          </td>
          <td class="py-3.5 px-4 align-top">
            <div class="flex flex-col items-start gap-1">
              ${getRiskBadge(item.risiko)}
              ${getStatusBadge(item.status)}
            </div>
          </td>
          <td class="py-3.5 px-4 align-top">
            ${attachmentHtml}
          </td>
          <td class="py-3.5 px-4 align-top text-right whitespace-nowrap space-x-1">
            <button type="button" data-action="view-report" data-id="${
              item.id
            }" class="p-2 rounded-lg bg-navy-900/5 hover:bg-navy-900 text-navy-900 hover:text-white transition-colors" title="Lihat Detail & Preview">
              <i class="fa-solid fa-eye text-xs"></i>
            </button>
            <button type="button" data-action="print-report" data-id="${
              item.id
            }" class="p-2 rounded-lg bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white transition-colors" title="Cetak / PDF">
              <i class="fa-solid fa-print text-xs"></i>
            </button>
            <button type="button" data-action="edit-report" data-id="${
              item.id
            }" class="admin-only p-2 rounded-lg bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white transition-colors" title="Edit / Tindak Lanjut">
              <i class="fa-solid fa-pen text-xs"></i>
            </button>
            <button type="button" data-action="delete-report" data-id="${
              item.id
            }" class="admin-only p-2 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors" title="Hapus Data">
              <i class="fa-solid fa-trash text-xs"></i>
            </button>
          </td>
        </tr>
      `;
      })
      .join('');
  }

  async function loadReports() {
    try {
      const res = await window.HSEApi.getReports(state.reportFilters);
      state.reports = res.data;
      renderReportsTable(res.total);
    } catch (err) {
      showNotification(err.message || 'Gagal memuat arsip laporan.', 'error');
    }
  }

  // =========================================================
  // Upload File Drag & Drop + Form Submit
  // =========================================================
  function setupFileDropZone() {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('fileUpload');
    const filePreview = document.getElementById('file-preview');
    const fileNameDisplay = document.getElementById('file-name');
    const removeFileBtn = document.getElementById('remove-file-btn');

    function handleSelection(file) {
      if (file.size > 10 * 1024 * 1024) {
        showNotification('Ukuran file melebihi batas maksimal 10 MB.', 'error');
        return;
      }
      state.selectedFile = file;
      fileNameDisplay.textContent = file.name;
      filePreview.classList.remove('hidden');
      filePreview.classList.add('flex');

      // Auto-kompres foto kamera HP (> 500 KB) agar hemat kuota & storage
      if (
        /^image\/(jpeg|png)$/i.test(file.type) &&
        file.size > 500 * 1024 &&
        typeof compressImageFile === 'function'
      ) {
        compressImageFile(file).then((compressed) => {
          if (compressed && compressed.size < file.size) {
            state.selectedFile = compressed;
            const savedKb = Math.round((file.size - compressed.size) / 1024);
            fileNameDisplay.textContent = `${compressed.name} (dikompres -${savedKb} KB)`;
          }
        });
      }
    }

    function clearSelection() {
      state.selectedFile = null;
      fileInput.value = '';
      filePreview.classList.add('hidden');
      filePreview.classList.remove('flex');
    }

    dropZone.addEventListener('click', (e) => {
      if (e.target !== removeFileBtn && !removeFileBtn.contains(e.target)) {
        fileInput.click();
      }
    });
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('border-emerald-600', 'bg-emerald-50');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('border-emerald-600', 'bg-emerald-50');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('border-emerald-600', 'bg-emerald-50');
      if (e.dataTransfer.files.length > 0) {
        handleSelection(e.dataTransfer.files[0]);
      }
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files.length > 0) {
        handleSelection(fileInput.files[0]);
      }
    });
    removeFileBtn.addEventListener('click', clearSelection);

    return clearSelection;
  }

  // =========================================================
  // Event Listeners & Binding Form / Modal
  // =========================================================
  function bindEvents() {
    // Mobile menu
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    mobileMenuBtn.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });
    document.querySelectorAll('.mobile-nav-link').forEach((link) => {
      link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    });

    // Tutup modal via tombol [data-close-modal] atau klik backdrop
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('[id$="-modal"]').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    // Tombol Admin HSE di header sekarang langsung membuka halaman terpisah /admin
    document.getElementById('admin-logout-btn').addEventListener('click', logoutAdmin);
    const adminBackupBtn = document.getElementById('admin-backup-btn');
    if (adminBackupBtn) {
      const currentUser = window.HSEApi?.getUser?.();
      const isSuperAdmin =
        currentUser &&
        (currentUser.role === 'super_admin' || currentUser.role === 'admin');
      adminBackupBtn.classList.toggle('hidden', !isSuperAdmin);
      adminBackupBtn.addEventListener('click', async () => {
        try {
          await window.HSEApi.downloadBackup();
          showNotification('Backup database SQLite (.db) berhasil diunduh!');
        } catch (err) {
          showNotification(err.message, 'error');
        }
      });
    }
    document
      .getElementById('open-change-password-btn')
      .addEventListener('click', () => openModal('password-modal'));

    // Submit Login Admin
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;

      try {
        const res = await window.HSEApi.login(username, password);
        window.HSEApi.setToken(res.data.token);
        state.adminUser = res.data.user;
        applyAdminUI();
        closeModal('login-modal');
        e.target.reset();
        showNotification('Login Admin HSE berhasil!');
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Submit Ganti Password
    document.getElementById('password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('old-password').value;
      const newPassword = document.getElementById('new-password').value;
      try {
        const res = await window.HSEApi.changePassword(currentPassword, newPassword);
        closeModal('password-modal');
        e.target.reset();
        showNotification(res.message);
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Edit KPI
    document.getElementById('edit-kpi-btn').addEventListener('click', () => {
      if (!state.kpi) return;
      document.getElementById('kpi-input-status').value = state.kpi.statusLabel;
      document.getElementById('kpi-input-hours').value = state.kpi.safeWorkHours;
      document.getElementById('kpi-input-lti').value = state.kpi.ltiCases;
      document.getElementById('kpi-input-apd').value = state.kpi.apdCompliance;
      document.getElementById('kpi-input-audit').value = state.kpi.auditScore;
      openModal('kpi-modal');
    });
    document.getElementById('kpi-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.HSEApi.updateKpi({
          statusLabel: document.getElementById('kpi-input-status').value,
          safeWorkHours: Number(document.getElementById('kpi-input-hours').value),
          ltiCases: Number(document.getElementById('kpi-input-lti').value),
          apdCompliance: Number(document.getElementById('kpi-input-apd').value),
          auditScore: Number(document.getElementById('kpi-input-audit').value),
        });
        closeModal('kpi-modal');
        await loadKpi();
        showNotification('Indikator Kinerja K3 berhasil diperbarui!');
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Filter Kegiatan
    const filterBtns = document.querySelectorAll('#activity-filters .filter-btn');
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', async () => {
        filterBtns.forEach((b) => {
          b.classList.remove('bg-navy-900', 'text-white', 'active');
          b.classList.add(
            'bg-white',
            'text-slate-600',
            'border',
            'border-slate-200'
          );
        });
        btn.classList.add('bg-navy-900', 'text-white', 'active');
        btn.classList.remove(
          'bg-white',
          'text-slate-600',
          'border',
          'border-slate-200'
        );
        state.activityFilter = btn.dataset.filter;
        await loadActivities();
      });
    });

    // Tambah Kegiatan HSE
    document.getElementById('add-activity-btn').addEventListener('click', () => {
      document.getElementById('activity-modal-title').textContent =
        'Tambah Kegiatan HSE';
      document.getElementById('activity-form').reset();
      document.getElementById('activity-id').value = '';
      openModal('activity-modal');
    });

    // Submit Kegiatan HSE (Tambah / Edit)
    document.getElementById('activity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('activity-id').value;
      const payload = {
        title: document.getElementById('activity-title').value.trim(),
        category: document.getElementById('activity-category').value,
        schedule: document.getElementById('activity-schedule').value.trim(),
        summary: document.getElementById('activity-summary').value.trim(),
        detail: document.getElementById('activity-detail').value.trim(),
      };
      try {
        if (id) {
          await window.HSEApi.updateActivity(id, payload);
          showNotification('Kegiatan HSE berhasil diperbarui!');
        } else {
          await window.HSEApi.createActivity(payload);
          showNotification('Kegiatan HSE berhasil ditambahkan!');
        }
        closeModal('activity-modal');
        await loadActivities();
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Delegasi aksi pada grid kegiatan
    document.getElementById('activity-grid').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const item = state.activities.find((a) => a.id === id);
      if (!item) return;

      if (btn.dataset.action === 'view-activity') {
        openDetailModal(item.title, item.categoryLabel, [
          { label: 'Jadwal', text: item.schedule },
          { text: item.detail },
        ]);
      } else if (btn.dataset.action === 'edit-activity') {
        document.getElementById('activity-modal-title').textContent =
          'Edit Kegiatan HSE';
        document.getElementById('activity-id').value = item.id;
        document.getElementById('activity-title').value = item.title;
        document.getElementById('activity-category').value = item.category;
        document.getElementById('activity-schedule').value = item.schedule;
        document.getElementById('activity-summary').value = item.summary;
        document.getElementById('activity-detail').value = item.detail;
        openModal('activity-modal');
      } else if (btn.dataset.action === 'delete-activity') {
        if (!confirm(`Hapus kegiatan "${item.title}"?`)) return;
        try {
          await window.HSEApi.deleteActivity(id);
          await loadActivities();
          showNotification('Kegiatan HSE berhasil dihapus.');
        } catch (err) {
          showNotification(err.message, 'error');
        }
      }
    });

    // Tambah Dokumen SMK3
    document.getElementById('add-smk3-doc-btn').addEventListener('click', () => {
      document.getElementById('smk3-doc-modal-title').textContent =
        'Upload Dokumen SOP SMK3 Baru';
      document.getElementById('smk3-doc-form').reset();
      document.getElementById('smk3-replace-id').value = '';
      document.getElementById('smk3-meta-fields').classList.remove('hidden');
      document.getElementById('smk3-title').required = true;
      document.getElementById('smk3-code').required = true;
      openModal('smk3-doc-modal');
    });

    // Submit Upload / Ganti File Dokumen SMK3
    document.getElementById('smk3-doc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const replaceId = document.getElementById('smk3-replace-id').value;
      const fileInput = document.getElementById('smk3-file');
      if (!fileInput.files.length) {
        showNotification('Pilih file dokumen terlebih dahulu.', 'error');
        return;
      }

      const formData = new FormData();
      formData.append('file', fileInput.files[0]);

      try {
        if (replaceId) {
          await window.HSEApi.replaceDocumentFile(replaceId, formData);
          showNotification('File dokumen SMK3 berhasil diperbarui!');
        } else {
          formData.append(
            'title',
            document.getElementById('smk3-title').value.trim()
          );
          formData.append(
            'docCode',
            document.getElementById('smk3-code').value.trim()
          );
          await window.HSEApi.uploadDocument(formData);
          showNotification('Dokumen SMK3 baru berhasil diunggah!');
        }
        closeModal('smk3-doc-modal');
        await loadDocuments();
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Delegasi aksi pada grid dokumen SMK3
    document.getElementById('smk3-docs-grid').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'doc-not-uploaded') {
        openDetailModal(btn.dataset.title, 'File Belum Diunggah', [
          {
            text: 'Dokumen ini terdaftar di katalog SMK3, namun file fisiknya belum diunggah ke server. Silakan login sebagai Admin HSE lalu klik tombol Upload di samping dokumen ini.',
          },
        ]);
      } else if (action === 'replace-doc-file') {
        document.getElementById(
          'smk3-doc-modal-title'
        ).textContent = `Upload File: ${btn.dataset.title}`;
        document.getElementById('smk3-doc-form').reset();
        document.getElementById('smk3-replace-id').value = btn.dataset.id;
        document.getElementById('smk3-meta-fields').classList.add('hidden');
        document.getElementById('smk3-title').required = false;
        document.getElementById('smk3-code').required = false;
        openModal('smk3-doc-modal');
      } else if (action === 'delete-doc') {
        const doc = state.documents.find((d) => d.id === Number(btn.dataset.id));
        if (!doc || !confirm(`Hapus dokumen "${doc.title}"?`)) return;
        try {
          await window.HSEApi.deleteDocument(doc.id);
          await loadDocuments();
          showNotification('Dokumen SMK3 berhasil dihapus.');
        } catch (err) {
          showNotification(err.message, 'error');
        }
      }
    });

    // Filter Arsip Laporan
    document.getElementById('filter-search').addEventListener('input', (e) => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        state.reportFilters.search = e.target.value.trim();
        loadReports();
      }, 280);
    });
    document.getElementById('filter-month').addEventListener('change', (e) => {
      state.reportFilters.month = e.target.value;
      loadReports();
    });
    document.getElementById('filter-departemen').addEventListener('change', (e) => {
      state.reportFilters.departemen = e.target.value;
      loadReports();
    });
    document.getElementById('filter-risiko').addEventListener('change', (e) => {
      state.reportFilters.risiko = e.target.value;
      loadReports();
    });
    document.getElementById('filter-status').addEventListener('change', (e) => {
      state.reportFilters.status = e.target.value;
      loadReports();
    });
    document.getElementById('reset-filters-btn').addEventListener('click', () => {
      state.reportFilters = {
        search: '',
        month: '',
        departemen: 'all',
        risiko: 'all',
        status: 'all',
      };
      document.getElementById('filter-search').value = '';
      document.getElementById('filter-month').value = '';
      document.getElementById('filter-departemen').value = 'all';
      document.getElementById('filter-risiko').value = 'all';
      document.getElementById('filter-status').value = 'all';
      loadReports();
    });
    document.getElementById('filter-high-risk-btn').addEventListener('click', () => {
      state.reportFilters.risiko = 'Tinggi';
      state.reportFilters.status = 'all';
      document.getElementById('filter-risiko').value = 'Tinggi';
      document.getElementById('filter-status').value = 'all';
      loadReports();
      document
        .getElementById('records-table-body')
        .scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('export-csv-btn').addEventListener('click', (e) => { if (window.HSEApi.downloadCsv) { e.preventDefault(); window.HSEApi.downloadCsv(state.reportFilters); } });
    document.getElementById('print-recap-btn').addEventListener('click', () => {
      printRecapReports();
    });

    // Delegasi tombol klik bulan di grafik tren bulanan
    document
      .getElementById('chart-month-container')
      .addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-month-filter]');
        if (!btn) return;
        const month = btn.dataset.monthFilter;
        state.reportFilters.month = month;
        document.getElementById('filter-month').value = month;
        loadReports();
        document
          .getElementById('records-table-body')
          .scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

    // Delegasi tombol Cetak / Salin Teks / Salin Tiket di dalam modal detail
    document
      .getElementById('modal-extra-actions')
      .addEventListener('click', async (e) => {
        const ticketBtn = e.target.closest('button[data-action="copy-ticket-code"]');
        if (ticketBtn) {
          try {
            await navigator.clipboard.writeText(ticketBtn.dataset.code || '');
            showNotification(`Kode tiket ${ticketBtn.dataset.code} disalin!`);
          } catch (_err) {
            showNotification('Gagal menyalin kode tiket.', 'error');
          }
          return;
        }
        const printBtn = e.target.closest('button[data-action="print-single-report"]');
        if (printBtn) {
          const record = state.reports.find(
            (r) => r.id === Number(printBtn.dataset.id)
          );
          if (record) printSingleReport(record);
          return;
        }
        const copyBtn = e.target.closest('button[data-action="copy-single-report"]');
        if (copyBtn) {
          const record = state.reports.find(
            (r) => r.id === Number(copyBtn.dataset.id)
          );
          if (!record) return;
          try {
            await navigator.clipboard.writeText(buildReportShareText(record));
            showNotification('Teks laporan disalin! Tinggal paste ke grup WA/Email.');
          } catch (_err) {
            showNotification('Browser memblokir akses clipboard.', 'error');
          }
        }
      });

    // Delegasi aksi pada tabel laporan
    document
      .getElementById('records-table-body')
      .addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const record = state.reports.find((r) => r.id === id);
        if (!record) return;

        if (btn.dataset.action === 'print-report') {
          printSingleReport(record);
        } else if (btn.dataset.action === 'view-report') {
          const rows = [
            { label: 'Kode Tiket', text: record.ticketCode || `HSE-${record.id}` },
            { label: 'Pelapor', text: `${record.pelapor} (${record.departemen})` },
            { label: 'Lokasi', text: record.lokasi },
            { label: 'Tanggal', text: record.tanggal },
            { label: 'Status', text: record.status },
            { label: 'Lampiran', text: record.fileName },
            { label: 'Deskripsi', text: record.deskripsi },
          ];
          if (record.catatanTindakLanjut) {
            rows.push({
              label: 'Catatan Tindak Lanjut',
              text: record.catatanTindakLanjut,
            });
          }
          if (record.closedAt) {
            rows.push({
              label: 'Ditutup (Closed)',
              text: `${record.closedAt}${record.closedBy ? ` oleh ${record.closedBy}` : ''}`,
            });
          }
          let closePreview = '';
          if (record.hasCloseFile && record.closeFileUrl) {
            const lowerC = String(record.closeFileName || '').toLowerCase();
            const inlineClose = record.closeFileUrl.startsWith('data:') ? record.closeFileUrl : `${record.closeFileUrl}?inline=1`;
            if (lowerC.endsWith('.jpg') || lowerC.endsWith('.jpeg') || lowerC.endsWith('.png')) {
              closePreview = `<div class="mb-3"><div class="text-xs font-bold text-emerald-700 mb-1.5"><i class="fa-solid fa-circle-check mr-1"></i>Bukti Penyelesaian (Close-Out)</div><a href="${escapeHtml(inlineClose)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(inlineClose)}" alt="Bukti Close-Out" class="w-full max-h-56 object-contain rounded-xl border border-emerald-200 bg-emerald-50/40"></a></div>`;
            } else {
              closePreview = `<div class="mb-3"><a href="${escapeHtml(record.closeFileUrl)}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"><i class="fa-solid fa-download"></i>Unduh Bukti Penyelesaian: ${escapeHtml(record.closeFileName)}</a></div>`;
            }
          }
          const waUrl = buildWhatsAppUrl(record);
          const emailUrl = buildEmailUrl(record);
          const previewHtml = closePreview + buildAttachmentPreviewHtml(record);
          const extraActions = `
            <button type="button" data-action="print-single-report" data-id="${record.id}" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors">
              <i class="fa-solid fa-print"></i> PDF
            </button>
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors">
              <i class="fa-brands fa-whatsapp"></i> WA
            </a>
            <a href="${escapeHtml(emailUrl)}" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors">
              <i class="fa-solid fa-envelope"></i> Email
            </a>
            <button type="button" data-action="copy-single-report" data-id="${record.id}" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-navy-900/10 hover:bg-navy-900/20 text-navy-900 text-xs font-semibold transition-colors">
              <i class="fa-regular fa-copy"></i> Salin
            </button>
          `;
          openDetailModal(
            record.jenis,
            `Risiko: ${record.risiko}`,
            rows,
            extraActions,
            previewHtml
          );
        } else if (btn.dataset.action === 'edit-report') {
          document.getElementById('edit-report-id').value = record.id;
          document.getElementById('edit-report-status').value = record.status;
          document.getElementById('edit-report-risiko').value = record.risiko;
          document.getElementById('edit-report-lokasi').value = record.lokasi;
          document.getElementById('edit-report-deskripsi').value = record.deskripsi;
          document.getElementById('edit-report-catatan').value =
            record.catatanTindakLanjut || '';
          openModal('edit-report-modal');
        } else if (btn.dataset.action === 'delete-report') {
          if (
            !confirm(
              `Yakin hapus laporan dari "${record.pelapor}" di "${record.lokasi}"?`
            )
          ) {
            return;
          }
          try {
            await window.HSEApi.deleteReport(id);
            await Promise.all([loadReports(), loadKpi()]);
            showNotification('Data laporan berhasil dihapus dari arsip.');
          } catch (err) {
            showNotification(err.message, 'error');
          }
        }
      });

    // Submit Edit Laporan
    document
      .getElementById('edit-report-form')
      .addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-report-id').value;
        try {
          await window.HSEApi.updateReport(id, {
            status: document.getElementById('edit-report-status').value,
            risiko: document.getElementById('edit-report-risiko').value,
            lokasi: document.getElementById('edit-report-lokasi').value.trim(),
            deskripsi: document
              .getElementById('edit-report-deskripsi')
              .value.trim(),
            catatanTindakLanjut: document
              .getElementById('edit-report-catatan')
              .value.trim(),
          });
          closeModal('edit-report-modal');
          await Promise.all([loadReports(), loadKpi()]);
          showNotification('Laporan K3 berhasil diperbarui!');
        } catch (err) {
          showNotification(err.message, 'error');
        }
      });

    // Submit Form Input Laporan Baru
    const clearSelectedFile = setupFileDropZone();
    document.getElementById('hse-form').addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!state.selectedFile) {
        showNotification(
          'Harap unggah dokumen atau foto bukti terlebih dahulu.',
          'error'
        );
        return;
      }

      const submitBtn = document.getElementById('submit-report-btn');
      const originalHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin"></i><span>Mengunggah...</span>';

      const formData = new FormData();
      formData.append(
        'jenis',
        document.getElementById('jenisLaporan').value
      );
      formData.append(
        'pelapor',
        document.getElementById('namaPelapor').value.trim()
      );
      formData.append(
        'departemen',
        document.getElementById('departemen').value
      );
      formData.append(
        'tanggal',
        document.getElementById('tanggalKegiatan').value
      );
      formData.append(
        'risiko',
        document.getElementById('tingkatRisiko').value
      );
      formData.append(
        'lokasi',
        document.getElementById('lokasiArea').value.trim()
      );
      formData.append(
        'deskripsi',
        document.getElementById('deskripsi').value.trim()
      );
      formData.append('file', state.selectedFile);

      try {
        const res = await window.HSEApi.createReport(formData);
        e.target.reset();
        document.getElementById('tanggalKegiatan').valueAsDate = new Date();
        clearSelectedFile();
        await Promise.all([loadReports(), loadKpi()]);
        const ticket = res.data && res.data.ticketCode ? res.data.ticketCode : '';
        if (ticket) {
          openDetailModal(
            'Laporan Berhasil Terkirim!',
            `Tiket: ${ticket}`,
            [
              {
                label: 'Kode Tiket Anda',
                text: `${ticket} — simpan kode ini untuk cek progres laporan kapan saja di kolom "Cek Status Laporan / PTW".`,
              },
              {
                label: 'Status Saat Ini',
                text: res.data.status || 'Open',
              },
            ],
            `<button type="button" data-action="copy-ticket-code" data-code="${escapeHtml(
              ticket
            )}" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"><i class="fa-regular fa-copy mr-1"></i>Salin Kode Tiket</button>`
          );
        }
        if (res.data && res.data.risiko === 'Tinggi') {
          showNotification(
            `Laporan RISIKO TINGGI (${ticket}) terkirim! Segera teruskan via WhatsApp.`,
            'info'
          );
        } else {
          showNotification(res.message);
        }
      } catch (err) {
        showNotification(err.message, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
      }
    });
  }

  // =========================================================
  // Live Chat HSE Real-Time (Server-Sent Events)
  // =========================================================
  const CHAT_PROFILE_KEY = 'hse_chat_profile';

  function generateRoomId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `room_${window.crypto.randomUUID().replace(/-/g, '')}`;
    }
    return `room_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }

  function loadUserChatProfile() {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_PROFILE_KEY) || 'null');
      if (saved && saved.roomId && saved.userName) {
        state.chat.roomId = saved.roomId;
        state.chat.userName = saved.userName;
        state.chat.department = saved.department || 'Operasional & Produksi';
      }
    } catch (_err) {
      // Abaikan jika localStorage rusak
    }
  }

  function saveUserChatProfile() {
    localStorage.setItem(
      CHAT_PROFILE_KEY,
      JSON.stringify({
        roomId: state.chat.roomId,
        userName: state.chat.userName,
        department: state.chat.department,
      })
    );
  }

  function closeChatStream() {
    if (state.chat.eventSource) {
      state.chat.eventSource.close();
      state.chat.eventSource = null;
    }
  }

  function updateChatUnreadBadge(count) {
    state.chat.unreadCount = Math.max(0, Number(count) || 0);
    const badge = document.getElementById('chat-unread-badge');
    if (!badge) return;
    if (state.chat.unreadCount > 0) {
      badge.textContent = state.chat.unreadCount > 99 ? '99+' : state.chat.unreadCount;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function setChatView(viewName) {
    const intro = document.getElementById('chat-intro-view');
    const inbox = document.getElementById('chat-admin-inbox');
    const msgs = document.getElementById('chat-messages-view');
    const backBtn = document.getElementById('chat-back-btn');
    const delBtn = document.getElementById('chat-delete-room-btn');

    intro.classList.add('hidden');
    inbox.classList.add('hidden');
    msgs.classList.add('hidden');
    backBtn.classList.add('hidden');
    backBtn.classList.remove('flex');
    delBtn.classList.add('hidden');
    delBtn.classList.remove('flex');

    if (viewName === 'intro') {
      intro.classList.remove('hidden');
      document.getElementById('chat-header-title').textContent = 'Live Chat HSE';
      document.getElementById('chat-header-status').innerHTML =
        '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>Siap melayani pertanyaan K3</span>';
    } else if (viewName === 'inbox') {
      inbox.classList.remove('hidden');
      document.getElementById('chat-header-title').textContent = 'Inbox Live Chat Admin';
      document.getElementById('chat-header-status').innerHTML =
        '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>Terhubung real-time</span>';
    } else if (viewName === 'messages') {
      msgs.classList.remove('hidden');
      if (state.adminUser) {
        backBtn.classList.remove('hidden');
        backBtn.classList.add('flex');
        delBtn.classList.remove('hidden');
        delBtn.classList.add('flex');
        document.getElementById('chat-header-title').textContent =
          state.chat.activeAdminRoomUser || 'Percakapan Karyawan';
        document.getElementById('chat-header-status').innerHTML =
          '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>Membalas sebagai Admin HSE</span>';
      } else {
        document.getElementById('chat-header-title').textContent = 'Live Chat Tim HSE';
        document.getElementById('chat-header-status').innerHTML =
          '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>Real-time • ' +
          escapeHtml(state.chat.userName) +
          '</span>';
      }
    }
  }

  function renderChatModeBar() {
    const bar = document.getElementById('chat-mode-bar');
    const label = document.getElementById('chat-mode-label');
    const btn = document.getElementById('chat-handoff-btn');
    if (!bar || !label || !btn) return;

    const mode = state.adminUser
      ? state.chat.activeAdminRoomMode
      : state.chat.roomMode;

    if (state.adminUser) {
      if (mode === 'human') {
        bar.className =
          'px-3.5 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2 shrink-0 text-[11px]';
        label.innerHTML =
          '<i class="fa-solid fa-user-shield text-emerald-700"></i><span class="text-emerald-900 font-semibold">Mode Admin (AI nonaktif)</span>';
        btn.textContent = 'Kembalikan ke AI';
        btn.className =
          'shrink-0 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-navy-900 text-white font-bold text-[10px] transition-colors';
        btn.classList.remove('hidden');
      } else {
        bar.className =
          'px-3.5 py-2 bg-sky-50 border-b border-sky-200 flex items-center justify-between gap-2 shrink-0 text-[11px]';
        label.innerHTML =
          '<i class="fa-solid fa-robot text-sky-600"></i><span class="text-sky-900 font-semibold">Ditangani Asisten AI</span>';
        btn.textContent = 'Ambil Alih';
        btn.className =
          'shrink-0 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition-colors';
        btn.classList.remove('hidden');
      }
      return;
    }

    // Mode Karyawan / Pengunjung
    if (mode === 'human') {
      bar.className =
        'px-3.5 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 shrink-0 text-[11px]';
      label.innerHTML =
        '<i class="fa-solid fa-headset text-amber-600"></i><span class="text-amber-900 font-semibold">Terhubung ke Admin HSE — mohon tunggu balasan</span>';
      btn.classList.add('hidden');
    } else {
      bar.className =
        'px-3.5 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2 shrink-0 text-[11px]';
      label.innerHTML =
        '<i class="fa-solid fa-robot text-emerald-600"></i><span class="text-emerald-900 font-semibold">Dijawab otomatis oleh Asisten AI</span>';
      btn.textContent = 'Hubungi Admin';
      btn.className =
        'shrink-0 px-2.5 py-1 rounded-lg bg-navy-900 hover:bg-emerald-700 text-white font-bold text-[10px] transition-colors';
      btn.classList.remove('hidden');
    }
  }

  function formatChatTime(ts) {
    if (!ts) return '';
    const parts = String(ts).split(' ');
    return parts.length > 1 ? parts[1].slice(0, 5) : ts;
  }

  function renderChatMessages() {
    const list = document.getElementById('chat-messages-list');
    renderChatModeBar();

    if (state.chat.messages.length === 0) {
      if (state.adminUser) {
        list.innerHTML =
          '<div class="h-full flex flex-col items-center justify-center text-center text-slate-400 text-xs px-4"><i class="fa-regular fa-comment-dots text-3xl mb-2 text-slate-300"></i>Belum ada pesan pada ruang chat ini.</div>';
        return;
      }
      list.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center px-3 space-y-3">
          <div class="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <i class="fa-solid fa-robot text-xl"></i>
          </div>
          <div>
            <div class="font-bold text-xs text-navy-900">Halo, ${escapeHtml(
              state.chat.userName
            )}!</div>
            <p class="text-[11px] text-slate-500 mt-0.5">Tanya apa saja soal K3 kepada Asisten AI. Butuh petugas asli? Klik <strong>Hubungi Admin</strong>.</p>
          </div>
          <div class="flex flex-wrap justify-center gap-1.5">
            <button type="button" data-quick-chat="Bagaimana cara lapor bahaya?" class="px-2.5 py-1.5 rounded-full bg-white border border-slate-300 hover:border-emerald-600 text-[11px] text-slate-700 font-medium transition-colors">Cara lapor K3</button>
            <button type="button" data-quick-chat="Dokumen SOP apa saja yang tersedia?" class="px-2.5 py-1.5 rounded-full bg-white border border-slate-300 hover:border-emerald-600 text-[11px] text-slate-700 font-medium transition-colors">Dokumen SOP</button>
            <button type="button" data-quick-chat="Berapa KPI K3 terkini?" class="px-2.5 py-1.5 rounded-full bg-white border border-slate-300 hover:border-emerald-600 text-[11px] text-slate-700 font-medium transition-colors">KPI K3</button>
            <button type="button" data-quick-chat="Hubungi admin" class="px-2.5 py-1.5 rounded-full bg-navy-900 hover:bg-emerald-700 text-[11px] text-white font-semibold transition-colors">Hubungi Admin</button>
          </div>
        </div>
      `;
      return;
    }

    const viewerIsAdmin = Boolean(state.adminUser);
    list.innerHTML = state.chat.messages
      .map((msg) => {
        const isMine = viewerIsAdmin
          ? msg.senderRole === 'admin'
          : msg.senderRole === 'user';
        const alignClass = isMine ? 'items-end' : 'items-start';

        let bubbleClass =
          'bg-white text-slate-800 border border-slate-200 rounded-bl-sm';
        if (isMine) {
          bubbleClass = 'bg-navy-900 text-white rounded-br-sm';
        } else if (msg.senderRole === 'ai') {
          bubbleClass =
            'bg-emerald-50 text-slate-800 border border-emerald-200 rounded-bl-sm';
        }

        let roleTag = '';
        if (msg.senderRole === 'admin') {
          roleTag =
            '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase ml-1">Admin</span>';
        } else if (msg.senderRole === 'ai') {
          roleTag =
            '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[9px] font-bold uppercase ml-1"><i class="fa-solid fa-robot mr-0.5"></i>AI</span>';
        }

        return `
          <div class="flex flex-col ${alignClass}">
            <div class="text-[10px] text-slate-400 mb-0.5 px-1">
              ${escapeHtml(msg.senderName)}${roleTag} • ${escapeHtml(
          formatChatTime(msg.createdAt)
        )}
            </div>
            <div class="max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed shadow-sm whitespace-pre-wrap break-words ${bubbleClass}">${escapeHtml(
          msg.message
        )}</div>
          </div>
        `;
      })
      .join('');

    list.scrollTop = list.scrollHeight;
  }

  function renderAdminInbox() {
    const container = document.getElementById('chat-admin-inbox');
    if (!state.chat.rooms.length) {
      container.innerHTML =
        '<div class="p-8 text-center text-xs text-slate-400"><i class="fa-regular fa-inbox text-3xl text-slate-300 mb-2 block"></i>Belum ada chat masuk dari karyawan.</div>';
      return;
    }

    container.innerHTML = state.chat.rooms
      .map((r) => {
        const badge =
          r.unreadCount > 0
            ? `<span class="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">${r.unreadCount}</span>`
            : '';
        const modePill =
          r.mode === 'human'
            ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold uppercase">Admin</span>'
            : '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[9px] font-bold uppercase">AI</span>';
        const previewPrefix =
          r.lastSenderRole === 'admin'
            ? 'Anda: '
            : r.lastSenderRole === 'ai'
            ? 'AI: '
            : '';
        return `
          <button type="button" data-chat-room="${escapeHtml(
            r.roomId
          )}" data-chat-user="${escapeHtml(
          r.userName
        )}" data-chat-mode="${escapeHtml(
          r.mode || 'ai'
        )}" class="w-full text-left px-4 py-3 hover:bg-emerald-50/60 transition-colors flex items-start justify-between gap-2 bg-white">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-bold text-xs text-navy-900 truncate">${escapeHtml(
                  r.userName
                )}</span>
                ${modePill}
              </div>
              <p class="text-[11px] text-slate-500 truncate mt-0.5">${escapeHtml(
                previewPrefix + (r.lastMessage || '')
              )}</p>
              <span class="text-[10px] text-slate-400">${escapeHtml(
                r.department
              )}</span>
            </div>
            <div class="flex flex-col items-end gap-1 shrink-0">
              <span class="text-[10px] text-slate-400">${escapeHtml(
                formatChatTime(r.lastAt)
              )}</span>
              ${badge}
            </div>
          </button>
        `;
      })
      .join('');
  }

  async function loadAdminRooms() {
    if (!state.adminUser) return;
    try {
      const res = await window.HSEApi.getChatRooms();
      state.chat.rooms = res.data || [];
      updateChatUnreadBadge(res.totalUnread || 0);
      renderAdminInbox();
    } catch (err) {
      console.error('Gagal memuat inbox chat:', err);
    }
  }

  async function openRoomConversation(roomId, userName = '') {
    try {
      const res = await window.HSEApi.getChatMessages(roomId);
      state.chat.messages = res.data || [];

      if (state.adminUser) {
        state.chat.activeAdminRoomId = roomId;
        state.chat.activeAdminRoomUser = userName || 'Karyawan';
        state.chat.activeAdminRoomMode = res.mode || 'ai';
        await window.HSEApi.markChatRead(roomId);
        await loadAdminRooms();
      } else {
        state.chat.roomMode = res.mode || 'ai';
        updateChatUnreadBadge(0);
      }

      setChatView('messages');
      renderChatMessages();
    } catch (err) {
      showNotification(err.message || 'Gagal membuka percakapan.', 'error');
    }
  }

  function connectChatStream() {
    closeChatStream();
    if (typeof EventSource === 'undefined') return;

    if (state.adminUser) {
      const _admUrl = window.HSEApi.getAdminChatStreamUrl(); if (!_admUrl) return; const es = new EventSource(_admUrl);
      es.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        loadAdminRooms();

        if (
          state.chat.isOpen &&
          state.chat.activeAdminRoomId === msg.roomId
        ) {
          if (!state.chat.messages.some((m) => m.id === msg.id)) {
            state.chat.messages.push(msg);
            renderChatMessages();
          }
          if (msg.senderRole === 'user') {
            window.HSEApi.markChatRead(msg.roomId).then(loadAdminRooms).catch(() => {});
          }
        } else if (msg.senderRole === 'user' && msg.roomMode === 'human') {
          showNotification(`Chat butuh Admin dari ${msg.senderName}: ${msg.message}`, 'info');
        }
      });
      es.addEventListener('handoff', (e) => {
        const data = JSON.parse(e.data);
        loadAdminRooms();
        const label = data.isEmergency
          ? `DARURAT! ${data.userName} butuh Admin HSE sekarang!`
          : `${data.userName} (${data.department}) meminta tersambung ke Admin HSE.`;
        showNotification(label, data.isEmergency ? 'error' : 'info');
      });
      es.addEventListener('room_deleted', (e) => {
        const data = JSON.parse(e.data);
        if (state.chat.activeAdminRoomId === data.roomId) {
          state.chat.activeAdminRoomId = '';
          state.chat.messages = [];
          setChatView('inbox');
        }
        loadAdminRooms();
      });
      state.chat.eventSource = es;
    } else if (state.chat.roomId) {
      const _usrUrl = window.HSEApi.getChatStreamUrl(state.chat.roomId); if (!_usrUrl) return; const es = new EventSource(_usrUrl);
      es.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (!state.chat.messages.some((m) => m.id === msg.id)) {
          state.chat.messages.push(msg);
          renderChatMessages();
        }
        if (msg.senderRole === 'admin' && !state.chat.isOpen) {
          updateChatUnreadBadge(state.chat.unreadCount + 1);
          showNotification(`Balasan Admin HSE: ${msg.message}`, 'info');
        }
      });
      es.addEventListener('room_mode', (e) => {
        const data = JSON.parse(e.data);
        state.chat.roomMode = data.mode || 'ai';
        renderChatModeBar();
      });
      es.addEventListener('room_deleted', () => {
        state.chat.messages = [];
        renderChatMessages();
        showNotification('Riwayat percakapan ini telah dibersihkan oleh Admin HSE.', 'info');
      });
      state.chat.eventSource = es;
    }
  }

  function syncChatMode() {
    state.chat.activeAdminRoomId = '';
    state.chat.messages = [];

    if (state.adminUser) {
      loadAdminRooms();
      connectChatStream();
      if (state.chat.isOpen) setChatView('inbox');
    } else {
      updateChatUnreadBadge(0);
      loadUserChatProfile();
      if (state.chat.roomId) {
        connectChatStream();
        if (state.chat.isOpen) openRoomConversation(state.chat.roomId);
      } else {
        closeChatStream();
        if (state.chat.isOpen) setChatView('intro');
      }
    }
  }

  function bindChatEvents() {
    const panel = document.getElementById('chat-panel');
    const toggleBtn = document.getElementById('chat-toggle-btn');
    const closeBtn = document.getElementById('chat-close-btn');
    const backBtn = document.getElementById('chat-back-btn');
    const delBtn = document.getElementById('chat-delete-room-btn');

    toggleBtn.addEventListener('click', () => {
      state.chat.isOpen = !state.chat.isOpen;
      if (state.chat.isOpen) {
        panel.classList.remove('hidden');
        if (state.adminUser) {
          if (state.chat.activeAdminRoomId) {
            openRoomConversation(
              state.chat.activeAdminRoomId,
              state.chat.activeAdminRoomUser
            );
          } else {
            setChatView('inbox');
            loadAdminRooms();
          }
        } else if (state.chat.roomId) {
          openRoomConversation(state.chat.roomId);
        } else {
          setChatView('intro');
        }
      } else {
        panel.classList.add('hidden');
      }
    });

    closeBtn.addEventListener('click', () => {
      state.chat.isOpen = false;
      panel.classList.add('hidden');
    });

    backBtn.addEventListener('click', () => {
      state.chat.activeAdminRoomId = '';
      setChatView('inbox');
      loadAdminRooms();
    });

    delBtn.addEventListener('click', async () => {
      if (!state.adminUser || !state.chat.activeAdminRoomId) return;
      if (!confirm(`Hapus seluruh riwayat chat dengan "${state.chat.activeAdminRoomUser}"?`)) {
        return;
      }
      try {
        await window.HSEApi.deleteChatRoom(state.chat.activeAdminRoomId);
        state.chat.activeAdminRoomId = '';
        state.chat.messages = [];
        setChatView('inbox');
        await loadAdminRooms();
        showNotification('Riwayat chat berhasil dihapus.');
      } catch (err) {
        showNotification(err.message, 'error');
      }
    });

    // Submit intro karyawan
    document.getElementById('chat-intro-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('chat-user-name').value.trim();
      const dept = document.getElementById('chat-user-dept').value;
      if (name.length < 2) return;

      state.chat.roomId = generateRoomId();
      state.chat.userName = name;
      state.chat.department = dept;
      saveUserChatProfile();
      connectChatStream();
      await openRoomConversation(state.chat.roomId);
    });

    // Tombol Hubungi Admin (untuk user) / Kembalikan ke AI atau Ambil Alih (untuk Admin)
    document
      .getElementById('chat-handoff-btn')
      .addEventListener('click', async () => {
        try {
          if (state.adminUser) {
            if (!state.chat.activeAdminRoomId) return;
            const targetMode =
              state.chat.activeAdminRoomMode === 'human' ? 'ai' : 'human';
            await window.HSEApi.setChatRoomMode(
              state.chat.activeAdminRoomId,
              targetMode
            );
            state.chat.activeAdminRoomMode = targetMode;
            renderChatModeBar();
            await loadAdminRooms();
            showNotification(
              targetMode === 'ai'
                ? 'Percakapan dikembalikan ke Asisten AI.'
                : 'Percakapan diambil alih oleh Admin HSE.'
            );
          } else {
            const res = await window.HSEApi.requestChatHandoff({
              roomId: state.chat.roomId,
              senderName: state.chat.userName,
              department: state.chat.department,
            });
            state.chat.roomMode = 'human';
            if (
              res &&
              res.aiReply &&
              !state.chat.messages.some((m) => m.id === res.aiReply.id)
            ) {
              state.chat.messages.push(res.aiReply);
            }
            renderChatMessages();
            showNotification('Sudah disambungkan ke Admin HSE!', 'info');
          }
        } catch (err) {
          showNotification(err.message || 'Gagal mengubah mode chat.', 'error');
        }
      });

    // Quick-reply chips saat chat masih kosong
    document
      .getElementById('chat-messages-list')
      .addEventListener('click', (e) => {
        const chip = e.target.closest('button[data-quick-chat]');
        if (!chip) return;
        const input = document.getElementById('chat-message-input');
        input.value = chip.dataset.quickChat;
        document.getElementById('chat-send-form').requestSubmit();
      });

    // Pilih percakapan dari Inbox Admin
    document.getElementById('chat-admin-inbox').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-chat-room]');
      if (!btn) return;
      openRoomConversation(btn.dataset.chatRoom, btn.dataset.chatUser);
    });

    // Kirim pesan (User atau Admin)
    document.getElementById('chat-send-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('chat-message-input');
      const text = input.value.trim();
      if (!text) return;

      input.value = '';
      try {
        let res;
        if (state.adminUser) {
          if (!state.chat.activeAdminRoomId) return;
          res = await window.HSEApi.replyChatRoom(
            state.chat.activeAdminRoomId,
            text
          );
          state.chat.activeAdminRoomMode = 'human';
        } else {
          res = await window.HSEApi.sendChatMessage({
            roomId: state.chat.roomId,
            senderName: state.chat.userName,
            department: state.chat.department,
            message: text,
          });
          if (res && res.mode) state.chat.roomMode = res.mode;
        }
        if (res && res.data && !state.chat.messages.some((m) => m.id === res.data.id)) {
          state.chat.messages.push(res.data);
        }
        if (
          res &&
          res.aiReply &&
          !state.chat.messages.some((m) => m.id === res.aiReply.id)
        ) {
          state.chat.messages.push(res.aiReply);
        }
        renderChatMessages();
      } catch (err) {
        input.value = text;
        showNotification(err.message || 'Gagal mengirim pesan.', 'error');
      }
    });
  }

  // =========================================================
  // Auto-Kompres Foto Upload (HTML5 Canvas)
  // =========================================================
  function compressImageFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const MAX_W = 1600;
          let { width, height } = img;
          if (width > MAX_W) {
            height = Math.round((height * MAX_W) / width);
            width = MAX_W;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) return resolve(file);
              const safeName = file.name.replace(/\.png$/i, '.jpg');
              resolve(
                new File([blob], safeName, {
                  type: 'image/jpeg',
                  lastModified: Date.now(),
                })
              );
            },
            'image/jpeg',
            0.78
          );
        };
        img.onerror = () => resolve(file);
        img.src = String(reader.result || '');
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  // =========================================================
  // Tracking Tiket, Permit to Work (PTW), & Absensi P5M + TTD
  // =========================================================
  function setupEnhancedPublicFeatures() {
    // 1. Cek Status Tiket Laporan / PTW
    const trackForm = document.getElementById('track-ticket-form');
    if (trackForm) {
      trackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = document.getElementById('track-ticket-input').value.trim().toUpperCase();
        if (!code) return;
        try {
          if (code.startsWith('PTW-')) {
            const res = await window.HSEApi.trackPermit(code);
            const p = res.data;
            const rows = [
              { label: 'Kode PTW', text: p.permitCode },
              { label: 'Status', text: p.status },
              { label: 'Jenis Pekerjaan', text: p.workType },
              { label: 'Pemohon', text: `${p.applicantName} (${p.department})` },
              { label: 'Lokasi', text: p.location },
              { label: 'Jadwal', text: `${p.startDatetime.replace('T', ' ')} s/d ${p.endDatetime.replace('T', ' ')}` },
              { label: 'Uraian', text: p.workDescription },
            ];
            if (p.reviewedBy) {
              rows.push({
                label: 'Direview Oleh',
                text: `${p.reviewedBy}${p.reviewedAt ? ` (${p.reviewedAt})` : ''}`,
              });
            }
            if (p.reviewNote) {
              rows.push({ label: 'Catatan HSE', text: p.reviewNote });
            }
            const isApproved =
              String(p.status || '').toLowerCase() === 'approved' ||
              String(p.status || '').toLowerCase() === 'disetujui';
            let extraActions = '';
            if (isApproved) {
              const waLines = [
                '*IZIN KERJA (PTW) DISETUJUI - PT PUTERAKO INTI BUANA*',
                `Kode PTW: *${p.permitCode}*`,
                `Status: *${p.status}*`,
                `Jenis Pekerjaan: ${p.workType}`,
                `Pemohon/Kontraktor: ${p.applicantName} (${p.department})`,
                `Lokasi: ${p.location}`,
                `Jadwal: ${p.startDatetime.replace('T', ' ')} s/d ${p.endDatetime.replace('T', ' ')}`,
                `Uraian: ${p.workDescription}`,
              ];
              if (p.reviewedBy) waLines.push(`Disetujui Oleh: ${p.reviewedBy}`);
              if (p.reviewNote) waLines.push(`Catatan HSE: ${p.reviewNote}`);
              const waUrl = `https://wa.me/?text=${encodeURIComponent(waLines.join('\n'))}`;
              extraActions = `<a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"><i class="fa-brands fa-whatsapp text-base"></i> Kirim Hasil ke WhatsApp</a>`;
            }
            openDetailModal(p.workType, `PTW: ${p.status}`, rows, extraActions);
          } else {
            const res = await window.HSEApi.trackReport(code);
            const r = res.data;
            const rows = [
              { label: 'Kode Tiket', text: r.ticketCode || `HSE-${r.id}` },
              { label: 'Status', text: r.status },
              { label: 'Risiko', text: r.risiko },
              { label: 'Tanggal', text: r.tanggal },
              { label: 'Lokasi', text: r.lokasi },
              { label: 'Deskripsi', text: r.deskripsi },
            ];
            if (r.catatanTindakLanjut) {
              rows.push({ label: 'Catatan HSE', text: r.catatanTindakLanjut });
            }
            if (r.closedAt) {
              rows.push({
                label: 'Ditutup (Closed)',
                text: `${r.closedAt}${r.closedBy ? ` oleh ${r.closedBy}` : ''}`,
              });
            }
            let closePreview = '';
            if (r.hasCloseFile && r.closeFileUrl) {
              const lowerC = String(r.closeFileName || '').toLowerCase();
              const inlineClose = r.closeFileUrl.startsWith('data:')
                ? r.closeFileUrl
                : `${r.closeFileUrl}?inline=1`;
              if (lowerC.endsWith('.jpg') || lowerC.endsWith('.jpeg') || lowerC.endsWith('.png')) {
                closePreview = `<div class="text-xs font-bold text-emerald-700 mb-1.5"><i class="fa-solid fa-circle-check mr-1"></i>Bukti Penyelesaian</div><img src="${escapeHtml(inlineClose)}" alt="Bukti Close-Out" class="w-full max-h-56 object-contain rounded-xl border border-emerald-200">`;
              } else {
                closePreview = `<a href="${escapeHtml(r.closeFileUrl)}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"><i class="fa-solid fa-download"></i>Unduh Bukti Penyelesaian</a>`;
              }
            }
            openDetailModal(r.jenis, `Status: ${r.status}`, rows, '', closePreview);
          }
        } catch (err) {
          showNotification(err.message || 'Kode tiket tidak ditemukan.', 'error');
        }
      });
    }

    // 2. Permit to Work (PTW) Modal
    const openPtwBtn = document.getElementById('open-ptw-modal-btn');
    if (openPtwBtn) {
      openPtwBtn.addEventListener('click', () => {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        document.getElementById('ptw-start').value = `${datePart}T08:00`;
        document.getElementById('ptw-end').value = `${datePart}T17:00`;
        openModal('ptw-modal');
      });
    }
    const ptwForm = document.getElementById('ptw-form');
    if (ptwForm) {
      ptwForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const checked = Array.from(
          ptwForm.querySelectorAll('input[name="ptw-check"]:checked')
        ).map((el) => el.value);
        try {
          const res = await window.HSEApi.createPermit({
            workType: document.getElementById('ptw-work-type').value,
            applicantName: document.getElementById('ptw-applicant').value.trim(),
            department: document.getElementById('ptw-dept').value,
            location: document.getElementById('ptw-location').value.trim(),
            startDatetime: document.getElementById('ptw-start').value,
            endDatetime: document.getElementById('ptw-end').value,
            workDescription: document.getElementById('ptw-desc').value.trim(),
            checklist: checked,
          });
          ptwForm.reset();
          closeModal('ptw-modal');
          const code = res.data?.permitCode || '';
          openDetailModal(
            'Pengajuan PTW Terkirim!',
            `Kode: ${code}`,
            [
              {
                label: 'Kode Izin Kerja',
                text: `${code} — status saat ini Pending menunggu persetujuan Admin HSE.`,
              },
              {
                text: 'Simpan kode ini untuk cek status persetujuan di kolom "Cek Status Laporan / PTW".',
              },
            ],
            `<button type="button" data-action="copy-ticket-code" data-code="${escapeHtml(
              code
            )}" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"><i class="fa-regular fa-copy mr-1"></i>Salin Kode PTW</button>`
          );
        } catch (err) {
          showNotification(err.message || 'Gagal mengajukan PTW.', 'error');
        }
      });
    }

    // 3. Absensi Toolbox Meeting (P5M) + Canvas Tanda Tangan
    const canvas = document.getElementById('tbm-sig-canvas');
    let hasSignature = false;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#0B192C';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      let drawing = false;

      const getPos = (evt) => {
        const rect = canvas.getBoundingClientRect();
        const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
        const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
        return {
          x: ((clientX - rect.left) / rect.width) * canvas.width,
          y: ((clientY - rect.top) / rect.height) * canvas.height,
        };
      };
      const start = (evt) => {
        evt.preventDefault();
        drawing = true;
        hasSignature = true;
        const p = getPos(evt);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
      };
      const move = (evt) => {
        if (!drawing) return;
        evt.preventDefault();
        const p = getPos(evt);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      };
      const end = () => {
        drawing = false;
      };

      canvas.addEventListener('mousedown', start);
      canvas.addEventListener('mousemove', move);
      window.addEventListener('mouseup', end);
      canvas.addEventListener('touchstart', start, { passive: false });
      canvas.addEventListener('touchmove', move, { passive: false });
      canvas.addEventListener('touchend', end);

      document.getElementById('tbm-clear-sig').addEventListener('click', () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasSignature = false;
      });
    }

    const openTbmBtn = document.getElementById('open-tbm-modal-btn');
    if (openTbmBtn) {
      openTbmBtn.addEventListener('click', () => {
        document.getElementById('tbm-date').valueAsDate = new Date();
        openModal('tbm-modal');
      });
    }

    const tbmForm = document.getElementById('tbm-form');
    if (tbmForm) {
      tbmForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!hasSignature) {
          showNotification('Harap bubuhkan tanda tangan digital terlebih dahulu.', 'error');
          return;
        }
        try {
          const sigData = canvas ? canvas.toDataURL('image/png') : '';
          const res = await window.HSEApi.submitTbm({
            meetingDate: document.getElementById('tbm-date').value,
            department: document.getElementById('tbm-dept').value,
            participantName: document.getElementById('tbm-name').value.trim(),
            location: document.getElementById('tbm-location').value.trim(),
            topic: document.getElementById('tbm-topic').value.trim(),
            signatureData: sigData,
          });
          tbmForm.reset();
          if (canvas) {
            canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
          }
          hasSignature = false;
          closeModal('tbm-modal');
          showNotification(res.message);
        } catch (err) {
          showNotification(err.message || 'Gagal menyimpan absensi P5M.', 'error');
        }
      });
    }

    // 4. Auto-fill form dari QR Code (?lokasi=...&risiko=...&mode=tbm|ptw)
    const params = new URLSearchParams(window.location.search);
    const qrLokasi = params.get('lokasi');
    const qrRisiko = params.get('risiko');
    const qrMode = params.get('mode');
    if (qrLokasi) {
      document.getElementById('lokasiArea').value = qrLokasi;
      document.getElementById('ptw-location').value = qrLokasi;
      document.getElementById('tbm-location').value = qrLokasi;
      showNotification(`Lokasi "${qrLokasi}" otomatis terisi dari QR Code!`, 'info');
      const targetEl = document.getElementById('portal-input');
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
    }
    if (qrRisiko && ['Rendah', 'Sedang', 'Tinggi'].includes(qrRisiko)) {
      document.getElementById('tingkatRisiko').value = qrRisiko;
    }
    if (qrMode === 'tbm') {
      document.getElementById('tbm-date').valueAsDate = new Date();
      openModal('tbm-modal');
    } else if (qrMode === 'ptw') {
      openModal('ptw-modal');
    }

    // 5. Register Service Worker (PWA) hanya di HTTP/HTTPS root (bukan file://)
    if (
      'serviceWorker' in navigator &&
      window.location.protocol.startsWith('http') &&
      !window.HSEApi.isStaticPages
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }

  // =========================================================
  // Inisialisasi Aplikasi
  // =========================================================
  async function init() {
    updateHSEClock();
    setInterval(updateHSEClock, 1000);
    setupLogoFallback();

    const dateInput = document.getElementById('tanggalKegiatan');
    if (dateInput) dateInput.valueAsDate = new Date();

    bindEvents();
    bindChatEvents();
    setupEnhancedPublicFeatures();
    await restoreAdminSession();
    await Promise.all([loadKpi(), loadActivities(), loadDocuments(), loadReports()]);
  }

  init();
})();
