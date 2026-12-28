/**
 * Logika Dashboard Admin HSE Terpisah (/admin) - PT PUTERAKO INTI BUANA.
 * Mengelola seluruh data lewat window.HSEApi (public/js/api.js).
 */
(() => {
  const TAB_TITLES = {
    overview: 'Ringkasan K3',
    reports: 'Kelola Laporan & Tindak Lanjut',
    permits: 'Persetujuan Permit to Work (PTW)',
    compliance: 'Monitoring Sertifikat, SIO, MCU & APAR',
    tbm: 'Rekap Absensi Toolbox Meeting (P5M)',
    qrcode: 'Generator QR Code Lokasi / APAR',
    kpi: 'Update Indikator Kinerja K3',
    documents: 'Dokumen Induk & SOP SMK3',
    activities: 'Manajemen Kegiatan HSE',
    chat: 'Inbox Live Chat HSE',
    settings: 'Pengaturan, Role & Backup Database',
  };

  const state = {
    user: null,
    activeTab: 'overview',
    kpi: null,
    reports: [],
    allReportsCache: [],
    reportFilters: {
      search: '',
      month: '',
      departemen: 'all',
      risiko: 'all',
      status: 'all',
    },
    documents: [],
    activities: [],
    chat: {
      rooms: [],
      activeRoomId: '',
      activeRoomUser: '',
      activeRoomDept: '',
      activeRoomMode: 'ai',
      messages: [],
      eventSource: null,
    },
    whatsappHotline: '62895326768577',
    alertEmail: 'hse.department@puterako.co.id',
  };

  let toastTimer = null;
  let searchTimer = null;

  // =========================================================
  // Utilitas & Keamanan
  // =========================================================
  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumberID(num) {
    return Number(num || 0).toLocaleString('id-ID');
  }

  function formatChatTime(ts) {
    if (!ts) return '';
    const parts = String(ts).split(' ');
    return parts.length > 1 ? parts[1].slice(0, 5) : ts;
  }

  function showToast(message, type = 'success') {
    const toast = document.getElementById('toast-notification');
    const box = document.getElementById('toast-box');
    const icon = document.getElementById('toast-icon');
    document.getElementById('toast-message').textContent = message;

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

    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 3800);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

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

  function updateClock() {
    const el = document.getElementById('top-clock');
    if (!el) return;
    const now = new Date();
    el.textContent =
      now.toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour12: false,
      }) + ' WIB';
  }

  // =========================================================
  // Print / Save as PDF (Kop Surat PUTERAKO)
  // =========================================================
  function triggerPrintWithLetterhead(area) {
    const img = area.querySelector('img.print-letterhead');
    if (img && !img.complete) {
      let doneFlag = false;
      const done = () => {
        if (doneFlag) return;
        doneFlag = true;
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
      <div style="border-bottom:2px solid #0f766e; padding-bottom:8px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:flex-end;">
        <div>
          <div style="font-size:14px; font-weight:800; color:#0B192C;">LAPORAN RESMI HSE / K3</div>
          <div style="font-size:11px; color:#047857; font-weight:700;">Departemen Health, Safety &amp; Environment (HSE)</div>
          <div style="font-size:10px; color:#64748b;">Kode Referensi: HSE-${escapeHtml(record.id)}</div>
        </div>
        <div style="text-align:right; font-size:10px; color:#475569;">
          <div>Dicetak: ${escapeHtml(nowLabel)} WIB</div>
          <div>Standar: SMK3 PP No. 50/2012</div>
        </div>
      </div>
      <h2 style="font-size:14px; margin:0 0 10px 0; color:#0B192C;">${escapeHtml(record.jenis)}</h2>
      <table style="margin-bottom:16px;">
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
    const info = [];
    if (state.reportFilters.month) info.push(`Bulan: ${state.reportFilters.month}`);
    if (state.reportFilters.departemen !== 'all') info.push(`Divisi: ${state.reportFilters.departemen}`);
    if (state.reportFilters.risiko !== 'all') info.push(`Risiko: ${state.reportFilters.risiko}`);
    if (state.reportFilters.status !== 'all') info.push(`Status: ${state.reportFilters.status}`);
    if (state.reportFilters.search) info.push(`Cari: "${state.reportFilters.search}"`);

    const rowsHtml = state.reports
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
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
      <div style="border-bottom:2px solid #0f766e; padding-bottom:8px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:flex-end;">
        <div>
          <div style="font-size:14px; font-weight:800; color:#0B192C;">REKAPITULASI ARSIP LAPORAN HSE / K3</div>
          <div style="font-size:10px; color:#64748b;">${escapeHtml(info.length ? info.join(' • ') : 'Semua Data Laporan')}</div>
        </div>
        <div style="text-align:right; font-size:10px; color:#475569;">
          <div>Dicetak: ${escapeHtml(nowLabel)} WIB</div>
          <div>Total Baris: ${state.reports.length}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr><th>No</th><th>Tanggal</th><th>Pelapor / Divisi</th><th>Jenis &amp; Lokasi</th><th>Risiko</th><th>Status</th><th>Deskripsi</th><th>Tindak Lanjut</th></tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="8" style="text-align:center;">Tidak ada data.</td></tr>'}</tbody>
      </table>
    `;
    triggerPrintWithLetterhead(area);
  }

  function buildShareText(r) {
    const lines = [
      'LAPORAN K3 - PT PUTERAKO INTI BUANA',
      `ID: HSE-${r.id}`,
      `Jenis: ${r.jenis}`,
      `Risiko: ${r.risiko} | Status: ${r.status}`,
      `Tanggal: ${r.tanggal}`,
      `Pelapor: ${r.pelapor} (${r.departemen})`,
      `Lokasi: ${r.lokasi}`,
      `Deskripsi: ${r.deskripsi}`,
      `Lampiran: ${r.fileName}`,
    ];
    if (r.catatanTindakLanjut) lines.push(`Tindak Lanjut: ${r.catatanTindakLanjut}`);
    return lines.join('\n');
  }

  // =========================================================
  // Navigasi Tab Dashboard
  // =========================================================
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-panel').forEach((el) => el.classList.add('hidden'));
    const target = document.getElementById(`tab-${tabName}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      if (btn.dataset.tab === tabName) {
        btn.className =
          btn.dataset.tab === 'chat'
            ? 'nav-tab w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white transition-colors'
            : 'nav-tab w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white transition-colors';
      } else {
        btn.className =
          btn.dataset.tab === 'chat'
            ? 'nav-tab w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:bg-navy-800 hover:text-white transition-colors'
            : 'nav-tab w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:bg-navy-800 hover:text-white transition-colors';
      }
    });

    document.getElementById('page-title').textContent =
      TAB_TITLES[tabName] || 'Dashboard Admin HSE';

    // Tutup sidebar mobile
    document.getElementById('admin-sidebar').classList.add('-translate-x-full');
    document.getElementById('sidebar-backdrop').classList.add('hidden');

    if (tabName === 'chat') {
      loadChatRooms();
    } else if (window.HSEAdminModules && typeof window.HSEAdminModules.onTab === 'function') {
      window.HSEAdminModules.onTab(tabName);
    }
  }

  // =========================================================
  // Auth Admin
  // =========================================================
  function showLoginScreen() {
    closeChatStream();
    state.user = null;
    document.getElementById('admin-app').classList.add('hidden');
    document.getElementById('admin-login-screen').classList.remove('hidden');
  }

  function isSuper() {
    return Boolean(state.user && (state.user.role === 'super_admin' || state.user.role === 'admin'));
  }

  function isOperator() {
    return Boolean(
      state.user && ['super_admin', 'admin', 'hse_officer'].includes(state.user.role)
    );
  }

  function applyRolePermissions() {
    const canOperate = isOperator();
    const canSuper = isSuper();

    // Banner read-only khusus Viewer / Direksi
    const viewerBanner = document.getElementById('viewer-readonly-banner');
    if (viewerBanner) viewerBanner.classList.toggle('hidden', canOperate);

    // Sembunyikan / tampilkan tombol aksi sesuai role
    const kpiSaveBtn = document.getElementById('kpi-save-btn');
    if (kpiSaveBtn) kpiSaveBtn.classList.toggle('hidden', !canOperate);

    const kpiInputs = ['kpi-status', 'kpi-hours', 'kpi-lti', 'kpi-apd', 'kpi-audit'];
    kpiInputs.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = !canOperate;
    });

    const docAddBtn = document.getElementById('doc-add-btn');
    if (docAddBtn) docAddBtn.classList.toggle('hidden', !canOperate);

    const actAddBtn = document.getElementById('act-add-btn');
    if (actAddBtn) actAddBtn.classList.toggle('hidden', !canOperate);

    const compAddBtn = document.getElementById('comp-add-btn');
    if (compAddBtn) compAddBtn.classList.toggle('hidden', !canOperate);

    // Tab Live Chat disembunyikan untuk Viewer (Direksi hanya lihat dashboard/laporan/PDF)
    const chatNavBtn = document.querySelector('.nav-tab[data-tab="chat"]');
    if (chatNavBtn) chatNavBtn.classList.toggle('hidden', !canOperate);

    // Backup DB & Manajemen Akun khusus Super Admin
    const backupCard = document.getElementById('settings-backup-card');
    if (backupCard) backupCard.classList.toggle('hidden', !canSuper);
    const usersCard = document.getElementById('users-management-card');
    if (usersCard) usersCard.classList.toggle('hidden', !canSuper);
  }

  async function showDashboard(user) {
    state.user = user;
    document.getElementById('admin-user-label').textContent =
      user.fullName || user.username;
    const rolePill = document.getElementById('admin-role-pill');
    if (rolePill) {
      const labels = {
        super_admin: 'Super Admin',
        admin: 'Super Admin',
        hse_officer: 'Petugas HSE',
        viewer: 'Viewer / Direksi',
      };
      const styles = {
        super_admin: 'bg-navy-900 text-gold-500 border-navy-800',
        admin: 'bg-navy-900 text-gold-500 border-navy-800',
        hse_officer: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        viewer: 'bg-sky-50 text-sky-700 border-sky-200',
      };
      rolePill.textContent = labels[user.role] || user.role;
      rolePill.className = `hidden sm:inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
        styles[user.role] || styles.viewer
      }`;
    }
    document.getElementById('admin-login-screen').classList.add('hidden');
    document.getElementById('admin-app').classList.remove('hidden');

    applyRolePermissions();

    const tasks = [loadKpi(), loadReports(), loadDocuments(), loadActivities()];
    if (isOperator()) {
      tasks.push(loadChatRooms());
    }
    await Promise.all(tasks);

    if (isOperator()) {
      connectAdminChatStream();
    }
    if (window.HSEAdminModules && typeof window.HSEAdminModules.init === 'function') {
      window.HSEAdminModules.init(user);
    }
  }

  // =========================================================
  // KPI & Overview
  // =========================================================
  async function loadKpi() {
    const res = await window.HSEApi.getKpi();
    const kpi = res.data;
    state.kpi = kpi;
    if (kpi.whatsappHotline) state.whatsappHotline = kpi.whatsappHotline;
    if (kpi.alertEmail) state.alertEmail = kpi.alertEmail;

    // Overview cards
    document.getElementById('ov-safe-hours').textContent = formatNumberID(kpi.safeWorkHours);
    document.getElementById('ov-lti').textContent = `${formatNumberID(kpi.ltiCases)} Kasus`;
    document.getElementById('ov-apd').textContent = `${kpi.apdCompliance}%`;
    document.getElementById('ov-audit').textContent = `${kpi.auditScore}%`;

    const pill = document.getElementById('ov-status-pill');
    pill.textContent = `Status: ${kpi.statusLabel}`;
    pill.className =
      kpi.statusLabel === 'Siaga'
        ? 'inline-block mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700'
        : kpi.statusLabel === 'Waspada'
        ? 'inline-block mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800'
        : 'inline-block mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700';

    // KPI Form values
    document.getElementById('kpi-status').value = kpi.statusLabel;
    document.getElementById('kpi-hours').value = kpi.safeWorkHours;
    document.getElementById('kpi-lti').value = kpi.ltiCases;
    document.getElementById('kpi-apd').value = kpi.apdCompliance;
    document.getElementById('kpi-audit').value = kpi.auditScore;
    document.getElementById(
      'kpi-last-info'
    ).textContent = `Update terakhir: ${kpi.updatedAt || '-'} (${kpi.updatedBy || '-'})`;

    // Settings info
    document.getElementById('info-wa').textContent = state.whatsappHotline;
    document.getElementById('info-email').textContent = state.alertEmail;

    if (kpi.alerts) {
      const pendingPtw = Number(kpi.alerts.pendingPermits || 0);
      const compAlert =
        Number(kpi.alerts.expiredCompliance || 0) +
        Number(kpi.alerts.expiringSoonCompliance || 0);
      const tbmToday = Number(kpi.alerts.tbmTodayCount || 0);

      document.getElementById('ov-ptw-pending').textContent = pendingPtw;
      document.getElementById('ov-comp-alert').textContent = compAlert;
      document.getElementById('ov-tbm-today').textContent = tbmToday;

      const ptwBadge = document.getElementById('sidebar-ptw-badge');
      if (ptwBadge) {
        ptwBadge.textContent = pendingPtw;
        ptwBadge.classList.toggle('hidden', pendingPtw === 0);
      }
      const compBadge = document.getElementById('sidebar-comp-badge');
      if (compBadge) {
        compBadge.textContent = compAlert;
        compBadge.classList.toggle('hidden', compAlert === 0);
      }
    }

    if (kpi.reportSummary) {
      const s = kpi.reportSummary;
      document.getElementById('ov-total-reports').textContent = s.totalReports;
      document.getElementById('ov-open').textContent = s.openCount;
      document.getElementById('ov-progress').textContent = s.inProgressCount;
      document.getElementById('ov-closed').textContent = s.closedCount;

      const alertBox = document.getElementById('admin-high-risk-alert');
      if (s.activeHighRisk > 0) {
        alertBox.classList.remove('hidden');
        document.getElementById(
          'admin-high-risk-text'
        ).textContent = `Terdapat ${s.activeHighRisk} temuan Risiko Tinggi yang belum berstatus Closed.`;
      } else {
        alertBox.classList.add('hidden');
      }

      renderOverviewCharts(s);
    }
  }

  function renderOverviewCharts(s) {
    const total = Math.max(1, Number(s.totalReports || 0));

    document.getElementById('ov-chart-risk').innerHTML = [
      { label: 'Tinggi', value: s.highRisk || 0, color: 'bg-rose-500' },
      { label: 'Sedang', value: s.mediumRisk || 0, color: 'bg-amber-400' },
      { label: 'Rendah', value: s.lowRisk || 0, color: 'bg-emerald-500' },
    ]
      .map((i) => {
        const pct = Math.round((i.value / total) * 100);
        return `<div><div class="flex justify-between mb-1"><span class="font-semibold">${i.label}</span><span class="text-slate-500">${i.value} (${pct}%)</span></div><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="${i.color} h-full rounded-full" style="width:${pct}%"></div></div></div>`;
      })
      .join('');

    const depts = s.byDepartment || [];
    document.getElementById('ov-chart-dept').innerHTML = depts.length
      ? depts
          .map((d) => {
            const pct = Math.round((d.total / total) * 100);
            return `<div><div class="flex justify-between mb-1 gap-2"><span class="font-semibold truncate">${escapeHtml(
              d.departemen
            )}</span><span class="text-slate-500 shrink-0">${d.total}</span></div><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="bg-navy-800 h-full rounded-full" style="width:${pct}%"></div></div></div>`;
          })
          .join('')
      : '<div class="text-slate-400">Belum ada data.</div>';

    const months = s.byMonth || [];
    const maxM = Math.max(1, ...months.map((m) => m.total));
    document.getElementById('ov-chart-month').innerHTML = months.length
      ? months
          .map((m) => {
            const pct = Math.round((m.total / maxM) * 100);
            return `<button type="button" data-month-jump="${escapeHtml(
              m.month
            )}" class="w-full text-left group"><div class="flex justify-between mb-1"><span class="font-semibold group-hover:text-emerald-700">${escapeHtml(
              m.month
            )}</span><span class="text-slate-500">${m.total}</span></div><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="bg-gold-500 group-hover:bg-emerald-500 h-full rounded-full" style="width:${pct}%"></div></div></button>`;
          })
          .join('')
      : '<div class="text-slate-400">Belum ada data.</div>';
  }

  // =========================================================
  // Kelola Laporan
  // =========================================================
  async function loadReports() {
    const res = await window.HSEApi.getReports(state.reportFilters);
    state.reports = res.data || [];

    document.getElementById('rep-total-badge').textContent = `Total: ${res.total}`;
    document.getElementById('rep-export-csv-btn').href =
      window.HSEApi.getExportCsvUrl(state.reportFilters);

    const tbody = document.getElementById('rep-table-body');
    if (state.reports.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="py-8 text-center text-slate-400">Tidak ada laporan ditemukan.</td></tr>';
    } else {
      tbody.innerHTML = state.reports
        .map((r) => {
          const att = r.hasFile
            ? `<a href="${escapeHtml(
                r.fileUrl
              )}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 max-w-[140px] truncate"><i class="fa-solid fa-download shrink-0"></i><span class="truncate">${escapeHtml(
                r.fileName
              )}</span></a>`
            : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 max-w-[140px] truncate"><i class="fa-solid fa-paperclip shrink-0"></i><span class="truncate">${escapeHtml(
                r.fileName
              )}</span></span>`;

          return `
            <tr class="hover:bg-slate-50">
              <td class="py-3.5 px-4 align-top">
                <div class="text-[10px] font-bold text-slate-400">${escapeHtml(r.ticketCode || `HSE-${r.id}`)}</div>
                <div class="font-bold text-navy-900">${escapeHtml(r.pelapor)}</div>
                <div class="text-[11px] text-slate-500">${escapeHtml(r.departemen)}</div>
                <div class="text-[11px] text-emerald-700 font-medium">${escapeHtml(r.tanggal)}</div>
              </td>
              <td class="py-3.5 px-4 align-top">
                <div class="font-semibold text-slate-800">${escapeHtml(r.jenis)}</div>
                <div class="text-[11px] text-slate-500"><i class="fa-solid fa-location-dot text-gold-600 mr-1"></i>${escapeHtml(r.lokasi)}</div>
              </td>
              <td class="py-3.5 px-4 align-top">
                <div class="flex flex-col items-start gap-1">
                  ${getRiskBadge(r.risiko)}
                  ${getStatusBadge(r.status)}
                  ${
                    r.status === 'Closed' && r.closedAt
                      ? `<span class="text-[9px] text-emerald-700 font-medium">${escapeHtml(r.closedAt.slice(0, 10))}</span>`
                      : ''
                  }
                </div>
              </td>
              <td class="py-3.5 px-4 align-top">${att}</td>
              <td class="py-3.5 px-4 align-top text-right whitespace-nowrap space-x-1">
                ${
                  isOperator() && r.status !== 'Closed'
                    ? `<button type="button" data-rep-action="close" data-id="${r.id}" class="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white" title="Tandai Closed"><i class="fa-solid fa-check"></i></button>`
                    : ''
                }
                <button type="button" data-rep-action="view" data-id="${r.id}" class="p-2 rounded-lg bg-slate-100 hover:bg-navy-900 hover:text-white" title="Detail & Preview"><i class="fa-solid fa-eye"></i></button>
                <button type="button" data-rep-action="print" data-id="${r.id}" class="p-2 rounded-lg bg-slate-100 hover:bg-slate-700 hover:text-white" title="Cetak PDF"><i class="fa-solid fa-print"></i></button>
                ${
                  isOperator()
                    ? `<button type="button" data-rep-action="edit" data-id="${r.id}" class="p-2 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white" title="Edit / Tindak Lanjut"><i class="fa-solid fa-pen"></i></button>
                       <button type="button" data-rep-action="delete" data-id="${r.id}" class="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white" title="Hapus"><i class="fa-solid fa-trash"></i></button>`
                    : ''
                }
              </td>
            </tr>
          `;
        })
        .join('');
    }

    // Update 5 laporan terbaru di Overview jika tidak sedang difilter
    const isUnfiltered =
      !state.reportFilters.search &&
      !state.reportFilters.month &&
      state.reportFilters.departemen === 'all' &&
      state.reportFilters.risiko === 'all' &&
      state.reportFilters.status === 'all';
    if (isUnfiltered) {
      state.allReportsCache = state.reports.slice(0, 5);
      renderRecentOverviewReports();
    }
  }

  function renderRecentOverviewReports() {
    const tb = document.getElementById('ov-recent-reports');
    if (!state.allReportsCache.length) {
      tb.innerHTML =
        '<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada laporan.</td></tr>';
      return;
    }
    tb.innerHTML = state.allReportsCache
      .map(
        (r) => `
      <tr class="hover:bg-slate-50">
        <td class="py-3 px-4 text-emerald-700 font-medium">${escapeHtml(r.tanggal)}</td>
        <td class="py-3 px-4 font-bold text-navy-900">${escapeHtml(r.pelapor)}</td>
        <td class="py-3 px-4">${escapeHtml(r.jenis)}<div class="text-[11px] text-slate-500">${escapeHtml(r.lokasi)}</div></td>
        <td class="py-3 px-4">${getRiskBadge(r.risiko)}</td>
        <td class="py-3 px-4">${getStatusBadge(r.status)}</td>
      </tr>
    `
      )
      .join('');
  }

  function openReportDetail(record) {
    document.getElementById('modal-title').textContent = record.jenis;
    document.getElementById('modal-badge').textContent = `Risiko: ${record.risiko}`;
    const body = document.getElementById('modal-body');
    body.innerHTML = '';

    const items = [
      { label: 'Pelapor', text: `${record.pelapor} (${record.departemen})` },
      { label: 'Tanggal', text: record.tanggal },
      { label: 'Lokasi', text: record.lokasi },
      { label: 'Status', text: record.status },
      { label: 'Lampiran', text: record.fileName },
      { label: 'Deskripsi', text: record.deskripsi },
    ];
    if (record.catatanTindakLanjut) {
      items.push({ label: 'Catatan HSE', text: record.catatanTindakLanjut });
    }
    if (record.closedAt) {
      items.push({
        label: 'Ditutup (Closed)',
        text: `${record.closedAt}${record.closedBy ? ` oleh ${record.closedBy}` : ''}`,
      });
    }
    items.forEach((it) => {
      const p = document.createElement('p');
      p.innerHTML = `<strong class="text-navy-900">${escapeHtml(it.label)}:</strong> ${escapeHtml(it.text)}`;
      body.appendChild(p);
    });

    if (record.hasCloseFile && record.closeFileUrl) {
      const lowerC = String(record.closeFileName || '').toLowerCase();
      const inlineClose = record.closeFileUrl.startsWith('data:') ? record.closeFileUrl : `${record.closeFileUrl}?inline=1`;
      const div = document.createElement('div');
      div.className = 'pt-3 border-t border-emerald-100';
      if (lowerC.endsWith('.jpg') || lowerC.endsWith('.jpeg') || lowerC.endsWith('.png')) {
        div.innerHTML = `<div class="text-xs font-bold text-emerald-700 mb-1.5"><i class="fa-solid fa-circle-check mr-1"></i>Bukti Penyelesaian (${escapeHtml(record.closeFileName)})</div><a href="${escapeHtml(inlineClose)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(inlineClose)}" alt="Bukti Close-Out" class="w-full max-h-56 object-contain rounded-xl border border-emerald-200 bg-emerald-50/40"></a>`;
      } else {
        div.innerHTML = `<a href="${escapeHtml(record.closeFileUrl)}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"><i class="fa-solid fa-download"></i>Unduh Bukti Penyelesaian: ${escapeHtml(record.closeFileName)}</a>`;
      }
      body.appendChild(div);
    }

    if (record.hasFile && record.fileUrl) {
      const lower = record.fileName.toLowerCase();
      const inlineUrl = record.fileUrl.startsWith('data:') ? record.fileUrl : `${record.fileUrl}?inline=1`;
      if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png')) {
        const div = document.createElement('div');
        div.className = 'pt-3 border-t border-slate-100';
        div.innerHTML = `<div class="text-xs font-bold text-slate-600 mb-1.5">Lampiran Temuan Awal</div><img src="${escapeHtml(inlineUrl)}" alt="Lampiran" class="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-slate-50">`;
        body.appendChild(div);
      } else if (lower.endsWith('.pdf')) {
        const div = document.createElement('div');
        div.className = 'pt-3 border-t border-slate-100';
        div.innerHTML = `<iframe src="${escapeHtml(inlineUrl)}" title="Preview PDF" class="w-full h-64 rounded-xl border border-slate-200"></iframe>`;
        body.appendChild(div);
      }
    }

    const shareText = buildShareText(record);
    const waUrl = `https://wa.me/${state.whatsappHotline.replace(/\D/g, '')}?text=${encodeURIComponent(shareText)}`;
    const mailUrl = `mailto:${encodeURIComponent(state.alertEmail)}?subject=${encodeURIComponent(
      `[HSE ${record.risiko.toUpperCase()}] ${record.jenis} - ${record.lokasi}`
    )}&body=${encodeURIComponent(shareText)}`;

    const closeToggleBtn = !isOperator()
      ? ''
      : record.status !== 'Closed'
      ? `<button type="button" data-modal-close-report="${record.id}" class="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold"><i class="fa-solid fa-check mr-1"></i>Tandai Closed</button>`
      : `<button type="button" data-modal-reopen-report="${record.id}" class="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold"><i class="fa-solid fa-rotate-left mr-1"></i>Buka Lagi</button>`;

    document.getElementById('modal-extra-actions').innerHTML = `
      ${closeToggleBtn}
      <button type="button" data-modal-print="${record.id}" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold"><i class="fa-solid fa-print mr-1"></i>PDF</button>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"><i class="fa-brands fa-whatsapp mr-1"></i>WA</a>
      <a href="${escapeHtml(mailUrl)}" class="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"><i class="fa-solid fa-envelope mr-1"></i>Email</a>
      <button type="button" data-modal-copy="${record.id}" class="px-3 py-2 rounded-xl bg-navy-900/10 hover:bg-navy-900/20 text-navy-900 text-xs font-semibold"><i class="fa-regular fa-copy mr-1"></i>Salin</button>
    `;
    openModal('detail-modal');
  }

  // =========================================================
  // Dokumen SMK3
  // =========================================================
  async function loadDocuments() {
    const res = await window.HSEApi.getDocuments();
    state.documents = res.data || [];
    const grid = document.getElementById('doc-grid');
    if (!state.documents.length) {
      grid.innerHTML =
        '<div class="col-span-full py-6 text-center text-slate-400 text-xs">Belum ada dokumen SMK3.</div>';
      return;
    }

    grid.innerHTML = state.documents
      .map(
        (d) => `
      <div class="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="font-bold text-sm text-navy-900 truncate">${escapeHtml(d.title)}</div>
          <div class="text-xs text-slate-500">${escapeHtml(d.docCode)} • ${escapeHtml(d.fileType)} (${escapeHtml(d.fileSizeLabel)}) ${
          d.hasFile
            ? '<span class="text-emerald-700 font-semibold">• Terunggah</span>'
            : '<span class="text-amber-600 font-semibold">• Belum ada file</span>'
        }</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${
            d.hasFile
              ? `<a href="${escapeHtml(d.downloadUrl)}" class="px-2.5 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold"><i class="fa-solid fa-download"></i></a>`
              : ''
          }
          ${
            isOperator()
              ? `<button type="button" data-doc-action="replace" data-id="${d.id}" data-title="${escapeHtml(d.title)}" class="px-2.5 py-1.5 rounded-lg bg-gold-500 text-navy-950 text-xs font-bold" title="Upload / Ganti File"><i class="fa-solid fa-upload"></i></button>
                 <button type="button" data-doc-action="delete" data-id="${d.id}" class="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-xs font-bold" title="Hapus"><i class="fa-solid fa-trash"></i></button>`
              : '<span class="text-[10px] text-slate-400">View only</span>'
          }
        </div>
      </div>
    `
      )
      .join('');
  }

  // =========================================================
  // Kegiatan HSE
  // =========================================================
  async function loadActivities() {
    const res = await window.HSEApi.getActivities();
    state.activities = res.data || [];
    const grid = document.getElementById('act-grid');
    if (!state.activities.length) {
      grid.innerHTML =
        '<div class="col-span-full py-6 text-center text-slate-400 text-xs">Belum ada kegiatan HSE.</div>';
      return;
    }

    grid.innerHTML = state.activities
      .map(
        (a) => `
      <div class="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
        <div class="bg-gradient-to-r ${escapeHtml(a.gradientClass)} p-4 text-white">
          <div class="text-[10px] uppercase font-bold text-gold-500">${escapeHtml(a.categoryLabel)}</div>
          <div class="font-display font-bold text-base mt-0.5">${escapeHtml(a.title)}</div>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <p class="text-xs text-slate-600">${escapeHtml(a.summary)}</p>
          <div class="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
            <span class="text-slate-500 truncate">${escapeHtml(a.schedule)}</span>
            <div class="flex gap-1.5 shrink-0">
              ${
                isOperator()
                  ? `<button type="button" data-act-action="edit" data-id="${a.id}" class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white"><i class="fa-solid fa-pen"></i></button>
                     <button type="button" data-act-action="delete" data-id="${a.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white"><i class="fa-solid fa-trash"></i></button>`
                  : '<span class="text-[10px] text-slate-400">View only</span>'
              }
            </div>
          </div>
        </div>
      </div>
    `
      )
      .join('');
  }

  // =========================================================
  // Inbox Live Chat (Real-Time SSE + AI/Admin Toggle)
  // =========================================================
  function closeChatStream() {
    if (state.chat.eventSource) {
      state.chat.eventSource.close();
      state.chat.eventSource = null;
    }
  }

  function updateChatBadge(count) {
    const badge = document.getElementById('sidebar-chat-badge');
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : count;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function renderChatRooms() {
    const list = document.getElementById('chat-rooms-list');
    if (!state.chat.rooms.length) {
      list.innerHTML =
        '<div class="p-6 text-center text-xs text-slate-400">Belum ada percakapan masuk.</div>';
      return;
    }
    list.innerHTML = state.chat.rooms
      .map((r) => {
        const active = r.roomId === state.chat.activeRoomId;
        const modePill =
          r.mode === 'human'
            ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold uppercase">Admin</span>'
            : '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[9px] font-bold uppercase">AI</span>';
        const unread =
          r.unreadCount > 0
            ? `<span class="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">${r.unreadCount}</span>`
            : '';
        const prefix =
          r.lastSenderRole === 'admin'
            ? 'Anda: '
            : r.lastSenderRole === 'ai'
            ? 'AI: '
            : '';
        return `
          <button type="button" data-room-id="${escapeHtml(r.roomId)}" data-room-user="${escapeHtml(r.userName)}" data-room-dept="${escapeHtml(r.department)}" data-room-mode="${escapeHtml(r.mode)}" class="w-full text-left p-3.5 transition-colors flex items-start justify-between gap-2 ${
          active ? 'bg-emerald-50 border-l-4 border-emerald-600' : 'hover:bg-slate-50'
        }">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-bold text-xs text-navy-900 truncate">${escapeHtml(r.userName)}</span>
                ${modePill}
              </div>
              <p class="text-[11px] text-slate-500 truncate mt-0.5">${escapeHtml(prefix + (r.lastMessage || ''))}</p>
              <span class="text-[10px] text-slate-400">${escapeHtml(r.department)}</span>
            </div>
            <div class="flex flex-col items-end gap-1 shrink-0">
              <span class="text-[10px] text-slate-400">${escapeHtml(formatChatTime(r.lastAt))}</span>
              ${unread}
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderChatModeButton() {
    const btn = document.getElementById('chat-toggle-mode-btn');
    if (state.chat.activeRoomMode === 'human') {
      btn.textContent = 'Kembalikan ke AI';
      btn.className =
        'px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-navy-900 text-white text-xs font-semibold';
    } else {
      btn.textContent = 'Ambil Alih Chat';
      btn.className =
        'px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold';
    }
  }

  function renderChatThread() {
    const el = document.getElementById('chat-thread-messages');
    renderChatModeButton();
    if (!state.chat.messages.length) {
      el.innerHTML =
        '<div class="text-center text-xs text-slate-400 py-8">Belum ada pesan.</div>';
      return;
    }
    el.innerHTML = state.chat.messages
      .map((m) => {
        const isMine = m.senderRole === 'admin';
        const bubble = isMine
          ? 'bg-navy-900 text-white rounded-br-sm'
          : m.senderRole === 'ai'
          ? 'bg-emerald-50 text-slate-800 border border-emerald-200 rounded-bl-sm'
          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm';
        const tag =
          m.senderRole === 'admin'
            ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase ml-1">Admin</span>'
            : m.senderRole === 'ai'
            ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[9px] font-bold uppercase ml-1">AI</span>'
            : '';
        return `
          <div class="flex flex-col ${isMine ? 'items-end' : 'items-start'}">
            <div class="text-[10px] text-slate-400 mb-0.5 px-1">${escapeHtml(m.senderName)}${tag} • ${escapeHtml(formatChatTime(m.createdAt))}</div>
            <div class="max-w-[78%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed shadow-sm whitespace-pre-wrap break-words ${bubble}">${escapeHtml(m.message)}</div>
          </div>
        `;
      })
      .join('');
    el.scrollTop = el.scrollHeight;
  }

  async function loadChatRooms() {
    try {
      const res = await window.HSEApi.getChatRooms();
      state.chat.rooms = res.data || [];
      updateChatBadge(res.totalUnread || 0);
      renderChatRooms();
    } catch (err) {
      console.error(err);
    }
  }

  async function openChatRoom(roomId, userName, dept, mode) {
    const res = await window.HSEApi.getChatMessages(roomId);
    state.chat.activeRoomId = roomId;
    state.chat.activeRoomUser = userName;
    state.chat.activeRoomDept = dept;
    state.chat.activeRoomMode = res.mode || mode || 'ai';
    state.chat.messages = res.data || [];

    document.getElementById('chat-thread-empty').classList.add('hidden');
    document.getElementById('chat-thread-active').classList.remove('hidden');
    document.getElementById('chat-active-name').textContent = userName;
    document.getElementById('chat-active-dept').textContent = dept;

    await window.HSEApi.markChatRead(roomId);
    await loadChatRooms();
    renderChatThread();
  }

  function connectAdminChatStream() {
    closeChatStream();
    if (typeof EventSource === 'undefined') return;
    const _admUrl = window.HSEApi.getAdminChatStreamUrl(); if (!_admUrl) return; const es = new EventSource(_admUrl);

    es.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      loadChatRooms();
      if (state.chat.activeRoomId === msg.roomId) {
        if (!state.chat.messages.some((m) => m.id === msg.id)) {
          state.chat.messages.push(msg);
          renderChatThread();
        }
        if (msg.senderRole === 'user') {
          window.HSEApi.markChatRead(msg.roomId).then(loadChatRooms).catch(() => {});
        }
      } else if (msg.senderRole === 'user' && msg.roomMode === 'human') {
        showToast(`Pesan baru butuh Admin dari ${msg.senderName}`, 'info');
      }
    });

    es.addEventListener('handoff', (e) => {
      const data = JSON.parse(e.data);
      loadChatRooms();
      showToast(
        data.isEmergency
          ? `DARURAT! ${data.userName} butuh Admin HSE sekarang!`
          : `${data.userName} meminta tersambung ke Admin HSE.`,
        data.isEmergency ? 'error' : 'info'
      );
    });

    es.addEventListener('room_deleted', (e) => {
      const data = JSON.parse(e.data);
      if (state.chat.activeRoomId === data.roomId) {
        state.chat.activeRoomId = '';
        document.getElementById('chat-thread-active').classList.add('hidden');
        document.getElementById('chat-thread-empty').classList.remove('hidden');
      }
      loadChatRooms();
    });

    state.chat.eventSource = es;
  }

  // =========================================================
  // Binding Events
  // =========================================================
  function bindEvents() {
    // Login
    document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      try {
        const res = await window.HSEApi.login(username, password);
        window.HSEApi.setToken(res.data.token);
        e.target.reset();
        await showDashboard(res.data.user);
        showToast('Login berhasil! Selamat datang di Dashboard Admin HSE.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Logout
    document.getElementById('admin-logout-btn').addEventListener('click', () => {
      window.HSEApi.setToken('');
      showLoginScreen();
    });

    // Sidebar navigasi & mobile drawer
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
    });
    document.getElementById('sidebar-open-btn').addEventListener('click', () => {
      document.getElementById('admin-sidebar').classList.remove('-translate-x-full');
      document.getElementById('sidebar-backdrop').classList.remove('hidden');
    });
    document.getElementById('sidebar-backdrop').addEventListener('click', () => {
      document.getElementById('admin-sidebar').classList.add('-translate-x-full');
      document.getElementById('sidebar-backdrop').classList.add('hidden');
    });

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('[id$="-modal"]').forEach((bg) => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) closeModal(bg.id);
      });
    });

    // Overview alert & month chart click
    document.getElementById('overview-filter-high-btn').addEventListener('click', () => {
      state.reportFilters.risiko = 'Tinggi';
      state.reportFilters.status = 'all';
      document.getElementById('rep-risk').value = 'Tinggi';
      document.getElementById('rep-status').value = 'all';
      switchTab('reports');
      loadReports();
    });
    document.getElementById('ov-chart-month').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-month-jump]');
      if (!btn) return;
      state.reportFilters.month = btn.dataset.monthJump;
      document.getElementById('rep-month').value = btn.dataset.monthJump;
      switchTab('reports');
      loadReports();
    });

    // Report Filters
    document.getElementById('rep-search').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.reportFilters.search = e.target.value.trim();
        loadReports();
      }, 280);
    });
    document.getElementById('rep-month').addEventListener('change', (e) => {
      state.reportFilters.month = e.target.value;
      loadReports();
    });
    document.getElementById('rep-dept').addEventListener('change', (e) => {
      state.reportFilters.departemen = e.target.value;
      loadReports();
    });
    document.getElementById('rep-risk').addEventListener('change', (e) => {
      state.reportFilters.risiko = e.target.value;
      loadReports();
    });
    document.getElementById('rep-status').addEventListener('change', (e) => {
      state.reportFilters.status = e.target.value;
      loadReports();
    });
    document.getElementById('rep-reset-btn').addEventListener('click', () => {
      state.reportFilters = {
        search: '',
        month: '',
        departemen: 'all',
        risiko: 'all',
        status: 'all',
      };
      document.getElementById('rep-search').value = '';
      document.getElementById('rep-month').value = '';
      document.getElementById('rep-dept').value = 'all';
      document.getElementById('rep-risk').value = 'all';
      document.getElementById('rep-status').value = 'all';
      loadReports();
    });
    document.getElementById('rep-export-csv-btn').addEventListener('click', (e) => { if (window.HSEApi.downloadCsv) { e.preventDefault(); window.HSEApi.downloadCsv(state.reportFilters); } });
    document.getElementById('rep-print-recap-btn').addEventListener('click', printRecapReports);

    // Report Table actions
    document.getElementById('rep-table-body').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-rep-action]');
      if (!btn) return;
      const r = state.reports.find((x) => x.id === Number(btn.dataset.id));
      if (!r) return;

      if (btn.dataset.repAction === 'close') {
        document.getElementById('close-report-form').reset();
        document.getElementById('close-report-id').value = r.id;
        document.getElementById('close-report-subtitle').textContent = `HSE-${r.id} • ${r.jenis}`;
        document.getElementById('close-report-note').value = r.catatanTindakLanjut || '';
        openModal('close-report-modal');
      } else if (btn.dataset.repAction === 'view') {
        openReportDetail(r);
      } else if (btn.dataset.repAction === 'print') {
        printSingleReport(r);
      } else if (btn.dataset.repAction === 'edit') {
        document.getElementById('edit-report-id').value = r.id;
        document.getElementById('edit-report-status').value = r.status;
        document.getElementById('edit-report-risiko').value = r.risiko;
        document.getElementById('edit-report-lokasi').value = r.lokasi;
        document.getElementById('edit-report-deskripsi').value = r.deskripsi;
        document.getElementById('edit-report-catatan').value = r.catatanTindakLanjut || '';
        openModal('edit-report-modal');
      } else if (btn.dataset.repAction === 'delete') {
        if (!confirm(`Yakin hapus laporan dari "${r.pelapor}"?`)) return;
        try {
          await window.HSEApi.deleteReport(r.id);
          await Promise.all([loadReports(), loadKpi()]);
          showToast('Laporan berhasil dihapus.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });

    // Modal extra actions (Close / Reopen / PDF / Salin)
    document.getElementById('modal-extra-actions').addEventListener('click', async (e) => {
      const closeBtn = e.target.closest('button[data-modal-close-report]');
      if (closeBtn) {
        const r = state.reports.find((x) => x.id === Number(closeBtn.dataset.modalCloseReport));
        if (!r) return;
        closeModal('detail-modal');
        document.getElementById('close-report-form').reset();
        document.getElementById('close-report-id').value = r.id;
        document.getElementById('close-report-subtitle').textContent = `HSE-${r.id} • ${r.jenis}`;
        document.getElementById('close-report-note').value = r.catatanTindakLanjut || '';
        openModal('close-report-modal');
        return;
      }
      const reopenBtn = e.target.closest('button[data-modal-reopen-report]');
      if (reopenBtn) {
        const id = Number(reopenBtn.dataset.modalReopenReport);
        if (!confirm(`Buka kembali laporan HSE-${id} menjadi status Open?`)) return;
        try {
          const res = await window.HSEApi.reopenReport(id);
          closeModal('detail-modal');
          await Promise.all([loadReports(), loadKpi()]);
          showToast(res.message);
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }
      const pBtn = e.target.closest('button[data-modal-print]');
      if (pBtn) {
        const r = state.reports.find((x) => x.id === Number(pBtn.dataset.modalPrint));
        if (r) printSingleReport(r);
        return;
      }
      const cBtn = e.target.closest('button[data-modal-copy]');
      if (cBtn) {
        const r = state.reports.find((x) => x.id === Number(cBtn.dataset.modalCopy));
        if (!r) return;
        try {
          await navigator.clipboard.writeText(buildShareText(r));
          showToast('Teks laporan disalin!');
        } catch (_err) {
          showToast('Gagal menyalin ke clipboard.', 'error');
        }
      }
    });

    // Submit Close Report (Close-Out + Bukti Perbaikan)
    document.getElementById('close-report-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('close-report-id').value;
      const fd = new FormData();
      fd.append('catatanTindakLanjut', document.getElementById('close-report-note').value.trim());
      const fileInput = document.getElementById('close-report-file');
      if (fileInput.files.length > 0) {
        fd.append('closeFile', fileInput.files[0]);
      }
      try {
        const res = await window.HSEApi.closeReport(id, fd);
        closeModal('close-report-modal');
        await Promise.all([loadReports(), loadKpi()]);
        showToast(res.message);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Submit Edit Laporan
    document.getElementById('edit-report-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-report-id').value;
      try {
        await window.HSEApi.updateReport(id, {
          status: document.getElementById('edit-report-status').value,
          risiko: document.getElementById('edit-report-risiko').value,
          lokasi: document.getElementById('edit-report-lokasi').value.trim(),
          deskripsi: document.getElementById('edit-report-deskripsi').value.trim(),
          catatanTindakLanjut: document.getElementById('edit-report-catatan').value.trim(),
        });
        closeModal('edit-report-modal');
        await Promise.all([loadReports(), loadKpi()]);
        showToast('Laporan berhasil diperbarui!');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // KPI Form
    document.getElementById('kpi-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.HSEApi.updateKpi({
          statusLabel: document.getElementById('kpi-status').value,
          safeWorkHours: Number(document.getElementById('kpi-hours').value),
          ltiCases: Number(document.getElementById('kpi-lti').value),
          apdCompliance: Number(document.getElementById('kpi-apd').value),
          auditScore: Number(document.getElementById('kpi-audit').value),
        });
        await loadKpi();
        showToast('KPI K3 berhasil diperbarui!');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Documents CRUD
    document.getElementById('doc-add-btn').addEventListener('click', () => {
      document.getElementById('doc-modal-title').textContent = 'Upload Dokumen SOP Baru';
      document.getElementById('doc-form').reset();
      document.getElementById('doc-replace-id').value = '';
      document.getElementById('doc-meta-fields').classList.remove('hidden');
      document.getElementById('doc-title').required = true;
      document.getElementById('doc-code').required = true;
      openModal('doc-modal');
    });
    document.getElementById('doc-grid').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-doc-action]');
      if (!btn) return;
      if (btn.dataset.docAction === 'replace') {
        document.getElementById('doc-modal-title').textContent = `Upload File: ${btn.dataset.title}`;
        document.getElementById('doc-form').reset();
        document.getElementById('doc-replace-id').value = btn.dataset.id;
        document.getElementById('doc-meta-fields').classList.add('hidden');
        document.getElementById('doc-title').required = false;
        document.getElementById('doc-code').required = false;
        openModal('doc-modal');
      } else if (btn.dataset.docAction === 'delete') {
        if (!confirm('Hapus dokumen SMK3 ini?')) return;
        try {
          await window.HSEApi.deleteDocument(btn.dataset.id);
          await loadDocuments();
          showToast('Dokumen SMK3 dihapus.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
    document.getElementById('doc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const replaceId = document.getElementById('doc-replace-id').value;
      const fileInput = document.getElementById('doc-file');
      if (!fileInput.files.length) return;
      const fd = new FormData();
      fd.append('file', fileInput.files[0]);
      try {
        if (replaceId) {
          await window.HSEApi.replaceDocumentFile(replaceId, fd);
          showToast('File SOP berhasil diperbarui!');
        } else {
          fd.append('title', document.getElementById('doc-title').value.trim());
          fd.append('docCode', document.getElementById('doc-code').value.trim());
          await window.HSEApi.uploadDocument(fd);
          showToast('Dokumen SOP baru berhasil diunggah!');
        }
        closeModal('doc-modal');
        await loadDocuments();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Activities CRUD
    document.getElementById('act-add-btn').addEventListener('click', () => {
      document.getElementById('act-modal-title').textContent = 'Tambah Kegiatan HSE';
      document.getElementById('act-form').reset();
      document.getElementById('act-id').value = '';
      openModal('act-modal');
    });
    document.getElementById('act-grid').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-act-action]');
      if (!btn) return;
      const a = state.activities.find((x) => x.id === Number(btn.dataset.id));
      if (!a) return;
      if (btn.dataset.actAction === 'edit') {
        document.getElementById('act-modal-title').textContent = 'Edit Kegiatan HSE';
        document.getElementById('act-id').value = a.id;
        document.getElementById('act-title').value = a.title;
        document.getElementById('act-category').value = a.category;
        document.getElementById('act-schedule').value = a.schedule;
        document.getElementById('act-summary').value = a.summary;
        document.getElementById('act-detail').value = a.detail;
        openModal('act-modal');
      } else if (btn.dataset.actAction === 'delete') {
        if (!confirm(`Hapus kegiatan "${a.title}"?`)) return;
        try {
          await window.HSEApi.deleteActivity(a.id);
          await loadActivities();
          showToast('Kegiatan dihapus.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
    document.getElementById('act-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('act-id').value;
      const payload = {
        title: document.getElementById('act-title').value.trim(),
        category: document.getElementById('act-category').value,
        schedule: document.getElementById('act-schedule').value.trim(),
        summary: document.getElementById('act-summary').value.trim(),
        detail: document.getElementById('act-detail').value.trim(),
      };
      try {
        if (id) {
          await window.HSEApi.updateActivity(id, payload);
          showToast('Kegiatan diperbarui!');
        } else {
          await window.HSEApi.createActivity(payload);
          showToast('Kegiatan ditambahkan!');
        }
        closeModal('act-modal');
        await loadActivities();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Chat Inbox Events
    document.getElementById('chat-refresh-btn').addEventListener('click', loadChatRooms);
    document.getElementById('chat-rooms-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-room-id]');
      if (!btn) return;
      openChatRoom(
        btn.dataset.roomId,
        btn.dataset.roomUser,
        btn.dataset.roomDept,
        btn.dataset.roomMode
      );
    });
    document.getElementById('chat-toggle-mode-btn').addEventListener('click', async () => {
      if (!state.chat.activeRoomId) return;
      const target = state.chat.activeRoomMode === 'human' ? 'ai' : 'human';
      try {
        await window.HSEApi.setChatRoomMode(state.chat.activeRoomId, target);
        state.chat.activeRoomMode = target;
        renderChatModeButton();
        await loadChatRooms();
        showToast(
          target === 'ai'
            ? 'Percakapan dikembalikan ke Asisten AI.'
            : 'Percakapan diambil alih oleh Admin.'
        );
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('chat-delete-btn').addEventListener('click', async () => {
      if (!state.chat.activeRoomId) return;
      if (!confirm(`Hapus riwayat chat "${state.chat.activeRoomUser}"?`)) return;
      try {
        await window.HSEApi.deleteChatRoom(state.chat.activeRoomId);
        state.chat.activeRoomId = '';
        state.chat.messages = [];
        document.getElementById('chat-thread-active').classList.add('hidden');
        document.getElementById('chat-thread-empty').classList.remove('hidden');
        await loadChatRooms();
        showToast('Riwayat chat dihapus.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('chat-reply-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.chat.activeRoomId) return;
      const input = document.getElementById('chat-reply-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      try {
        const res = await window.HSEApi.replyChatRoom(state.chat.activeRoomId, text);
        state.chat.activeRoomMode = 'human';
        if (res.data && !state.chat.messages.some((m) => m.id === res.data.id)) {
          state.chat.messages.push(res.data);
        }
        renderChatThread();
      } catch (err) {
        input.value = text;
        showToast(err.message, 'error');
      }
    });

    // Settings
    document.getElementById('pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await window.HSEApi.changePassword(
          document.getElementById('pw-old').value,
          document.getElementById('pw-new').value
        );
        e.target.reset();
        showToast(res.message);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('settings-backup-btn').addEventListener('click', async () => {
      try {
        await window.HSEApi.downloadBackup();
        showToast('Backup database berhasil diunduh!');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // =========================================================
  // Inisialisasi
  // =========================================================
  async function init() {
    updateClock();
    setInterval(updateClock, 1000);
    bindEvents();

    if (!window.HSEApi.getToken()) {
      showLoginScreen();
      return;
    }

    try {
      const res = await window.HSEApi.me();
      await showDashboard(res.data);
    } catch (_err) {
      window.HSEApi.setToken('');
      showLoginScreen();
    }
  }

  // Ekspos helper untuk admin-modules.js (PTW, Sertifikat/APAR, P5M, QR, Users)
  window.HSEAdminShared = {
    escapeHtml,
    showToast,
    openModal,
    closeModal,
    triggerPrintWithLetterhead,
    refreshKpi: loadKpi,
    getCurrentUser: () => state.user,
  };

  init();
})();
