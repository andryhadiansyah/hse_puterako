/**
 * Modul Lanjutan Dashboard Admin HSE (/admin):
 * 1. Permit to Work (PTW) + Approval + Cetak PDF ber-kop PUTERAKO
 * 2. Monitoring Sertifikat, SIO, MCU & APAR (Alert H-30)
 * 3. Rekap Absensi Toolbox Meeting (P5M) + Tanda Tangan Digital + Cetak PDF
 * 4. Generator QR Code Lokasi / APAR + Cetak Stiker
 * 5. Manajemen Multi-User & Role (khusus Super Admin)
 */
(() => {
  const shared = () => window.HSEAdminShared;
  const modState = {
    permits: [],
    compliance: [],
    tbm: [],
    users: [],
    currentUser: null,
  };

  function isSuper(user) {
    return user && (user.role === 'super_admin' || user.role === 'admin');
  }

  function isOperator(user) {
    return user && ['super_admin', 'admin', 'hse_officer'].includes(user.role);
  }

  // =========================================================
  // 1. PERMIT TO WORK (PTW)
  // =========================================================
  function getPtwBadge(status) {
    const s = shared();
    if (status === 'Approved') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">Approved</span>';
    }
    if (status === 'Rejected') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">Rejected</span>';
    }
    if (status === 'Closed') {
      return '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">Closed</span>';
    }
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">${s.escapeHtml(status)}</span>`;
  }

  function printPermitPdf(p) {
    const esc = shared().escapeHtml;
    const area = document.getElementById('print-area');
    const checks = (p.checklist || [])
      .map((c) => `<li>✓ ${esc(c)}</li>`)
      .join('');
    area.innerHTML = `
      <img src="./assets/kop-puterako.png" alt="Kop Surat PUTERAKO" class="print-letterhead">
      <div style="border-bottom:2px solid #0f766e; padding-bottom:8px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:flex-end;">
        <div>
          <div style="font-size:15px; font-weight:800; color:#0B192C;">SURAT IZIN KERJA BERBAHAYA (PERMIT TO WORK)</div>
          <div style="font-size:11px; color:#047857; font-weight:700;">Kode: ${esc(p.permitCode)}</div>
        </div>
        <div style="text-align:right; font-size:11px; font-weight:800; color:${p.status === 'Approved' ? '#047857' : '#b45309'};">STATUS: ${esc(p.status.toUpperCase())}</div>
      </div>
      <table style="margin-bottom:14px;">
        <tbody>
          <tr><th style="width:180px;">Jenis Pekerjaan</th><td><strong>${esc(p.workType)}</strong></td></tr>
          <tr><th>Nama Pemohon</th><td>${esc(p.applicantName)} (${esc(p.department)})</td></tr>
          <tr><th>Lokasi</th><td>${esc(p.location)}</td></tr>
          <tr><th>Waktu Pelaksanaan</th><td>${esc(p.startDatetime.replace('T', ' '))} s/d ${esc(p.endDatetime.replace('T', ' '))}</td></tr>
          <tr><th>Uraian Pekerjaan</th><td style="white-space:pre-wrap;">${esc(p.workDescription)}</td></tr>
          <tr><th>Checklist K3 Terpenuhi</th><td><ul style="margin:0; padding-left:16px;">${checks || '<li>-</li>'}</ul></td></tr>
          <tr><th>Catatan Reviewer HSE</th><td>${esc(p.reviewNote || '-')}</td></tr>
          <tr><th>Direview Oleh</th><td>${esc(p.reviewedBy || '-')} ${p.reviewedAt ? `(${esc(p.reviewedAt)})` : ''}</td></tr>
        </tbody>
      </table>
      <div style="margin-top:36px; display:flex; justify-content:space-between; text-align:center; font-size:11px;">
        <div style="width:200px;"><div>Pemohon Izin,</div><div style="height:54px;"></div><div style="border-top:1px solid #334155; padding-top:4px; font-weight:700;">${esc(p.applicantName)}</div></div>
        <div style="width:200px;"><div>Pejabat / Admin HSE,</div><div style="height:54px;"></div><div style="border-top:1px solid #334155; padding-top:4px; font-weight:700;">${esc(p.reviewedBy || 'HSE Officer')}</div></div>
      </div>
    `;
    shared().triggerPrintWithLetterhead(area);
  }

  async function loadPermits() {
    const esc = shared().escapeHtml;
    const status = document.getElementById('ptw-filter-status')?.value || 'all';
    try {
      const res = await window.HSEApi.getPermits(status);
      modState.permits = res.data || [];
      const tbody = document.getElementById('ptw-table-body');
      if (!modState.permits.length) {
        tbody.innerHTML =
          '<tr><td colspan="5" class="py-8 text-center text-slate-400">Belum ada pengajuan Permit to Work.</td></tr>';
        return;
      }
      tbody.innerHTML = modState.permits
        .map(
          (p) => `
        <tr class="hover:bg-slate-50">
          <td class="py-3 px-4 align-top">
            <div class="text-[10px] font-bold text-slate-400">${esc(p.permitCode)}</div>
            <div class="font-bold text-navy-900">${esc(p.workType)}</div>
          </td>
          <td class="py-3 px-4 align-top">
            <div class="font-semibold">${esc(p.applicantName)}</div>
            <div class="text-[11px] text-slate-500">${esc(p.location)}</div>
          </td>
          <td class="py-3 px-4 align-top text-[11px] text-slate-600">
            <div>${esc(p.startDatetime.replace('T', ' '))}</div>
            <div>s/d ${esc(p.endDatetime.replace('T', ' '))}</div>
          </td>
          <td class="py-3 px-4 align-top">${getPtwBadge(p.status)}</td>
          <td class="py-3 px-4 align-top text-right whitespace-nowrap space-x-1">
            <button type="button" data-ptw-action="print" data-id="${p.id}" class="p-2 rounded-lg bg-slate-100 hover:bg-slate-700 hover:text-white" title="Cetak PDF PTW"><i class="fa-solid fa-print"></i></button>
            ${
              isOperator(modState.currentUser)
                ? `<button type="button" data-ptw-action="review" data-id="${p.id}" class="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white" title="Review / Approve"><i class="fa-solid fa-check-double"></i></button>`
                : ''
            }
            ${
              isSuper(modState.currentUser)
                ? `<button type="button" data-ptw-action="delete" data-id="${p.id}" class="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white" title="Hapus"><i class="fa-solid fa-trash"></i></button>`
                : ''
            }
          </td>
        </tr>
      `
        )
        .join('');
    } catch (err) {
      shared().showToast(err.message, 'error');
    }
  }

  // =========================================================
  // 2. MONITORING SERTIFIKAT, SIO, MCU & APAR
  // =========================================================
  async function loadCompliance() {
    const esc = shared().escapeHtml;
    try {
      const res = await window.HSEApi.getCompliance();
      modState.compliance = res.data || [];
      const sum = res.summary || { expiredCount: 0, expiringSoonCount: 0, safeCount: 0 };
      document.getElementById(
        'comp-summary-text'
      ).textContent = `Expired: ${sum.expiredCount} • Segera Habis (H-30): ${sum.expiringSoonCount} • Aman: ${sum.safeCount}`;

      const tbody = document.getElementById('comp-table-body');
      if (!modState.compliance.length) {
        tbody.innerHTML =
          '<tr><td colspan="5" class="py-8 text-center text-slate-400">Belum ada data sertifikat / APAR.</td></tr>';
        return;
      }
      tbody.innerHTML = modState.compliance
        .map((c) => {
          let badge =
            '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Aman</span>';
          if (c.expiryStatus === 'Expired') {
            badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">Expired (${Math.abs(c.daysLeft)} hr)</span>`;
          } else if (c.expiryStatus === 'Segera Habis') {
            badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">H-${c.daysLeft} hari</span>`;
          }
          return `
            <tr class="hover:bg-slate-50">
              <td class="py-3 px-4 align-top">
                <div class="text-[10px] font-bold uppercase text-emerald-700">${esc(c.category)} ${c.codeRef ? `• ${esc(c.codeRef)}` : ''}</div>
                <div class="font-bold text-navy-900">${esc(c.name)}</div>
              </td>
              <td class="py-3 px-4 align-top text-slate-600">${esc(c.ownerOrLocation)}</td>
              <td class="py-3 px-4 align-top font-semibold text-navy-900">${esc(c.expiryDate)}</td>
              <td class="py-3 px-4 align-top">${badge}</td>
              <td class="py-3 px-4 align-top text-right whitespace-nowrap space-x-1">
                ${
                  isOperator(modState.currentUser)
                    ? `<button type="button" data-comp-action="edit" data-id="${c.id}" class="p-2 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white"><i class="fa-solid fa-pen"></i></button>
                       <button type="button" data-comp-action="delete" data-id="${c.id}" class="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white"><i class="fa-solid fa-trash"></i></button>`
                    : '<span class="text-[10px] text-slate-400">View only</span>'
                }
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      shared().showToast(err.message, 'error');
    }
  }

  // =========================================================
  // 3. ABSENSI TOOLBOX MEETING (P5M) + TTD DIGITAL
  // =========================================================
  async function loadTbm() {
    const esc = shared().escapeHtml;
    const dateVal = document.getElementById('tbm-filter-date')?.value || '';
    try {
      const res = await window.HSEApi.getTbm(dateVal);
      modState.tbm = res.data || [];
      const tbody = document.getElementById('tbm-table-body');
      if (!modState.tbm.length) {
        tbody.innerHTML =
          '<tr><td colspan="5" class="py-8 text-center text-slate-400">Belum ada absensi Toolbox Meeting.</td></tr>';
        return;
      }
      tbody.innerHTML = modState.tbm
        .map(
          (t) => `
        <tr class="hover:bg-slate-50">
          <td class="py-3 px-4 align-top">
            <div class="text-[11px] font-bold text-emerald-700">${esc(t.meetingDate)}</div>
            <div class="font-semibold text-navy-900">${esc(t.topic)}</div>
          </td>
          <td class="py-3 px-4 align-top">
            <div class="font-bold text-navy-900">${esc(t.participantName)}</div>
            <div class="text-[11px] text-slate-500">${esc(t.department)}</div>
          </td>
          <td class="py-3 px-4 align-top text-slate-600">${esc(t.location)}</td>
          <td class="py-3 px-4 align-top">
            ${
              t.signatureData
                ? `<img src="${esc(t.signatureData)}" alt="TTD ${esc(t.participantName)}" class="h-10 w-24 object-contain border border-slate-200 rounded bg-white">`
                : '-'
            }
          </td>
          <td class="py-3 px-4 align-top text-right">
            ${
              isOperator(modState.currentUser)
                ? `<button type="button" data-tbm-delete="${t.id}" class="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white"><i class="fa-solid fa-trash"></i></button>`
                : ''
            }
          </td>
        </tr>
      `
        )
        .join('');
    } catch (err) {
      shared().showToast(err.message, 'error');
    }
  }

  function printTbmPdf() {
    const esc = shared().escapeHtml;
    const area = document.getElementById('print-area');
    const dateVal = document.getElementById('tbm-filter-date')?.value || 'Semua Tanggal';
    const rows = modState.tbm
      .map(
        (t, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${esc(t.meetingDate)}</td>
        <td><strong>${esc(t.participantName)}</strong><br><span style="color:#64748b;">${esc(t.department)}</span></td>
        <td>${esc(t.location)}</td>
        <td>${esc(t.topic)}</td>
        <td style="text-align:center;">${
          t.signatureData
            ? `<img src="${esc(t.signatureData)}" style="height:32px; max-width:90px; object-fit:contain;">`
            : '-'
        }</td>
      </tr>
    `
      )
      .join('');
    area.innerHTML = `
      <img src="./assets/kop-puterako.png" alt="Kop Surat PUTERAKO" class="print-letterhead">
      <div style="border-bottom:2px solid #0f766e; padding-bottom:8px; margin-bottom:12px;">
        <div style="font-size:14px; font-weight:800; color:#0B192C;">DAFTAR HADIR TOOLBOX MEETING (P5M)</div>
        <div style="font-size:10px; color:#64748b;">Tanggal: ${esc(dateVal)} • Total Peserta: ${modState.tbm.length}</div>
      </div>
      <table>
        <thead><tr><th>No</th><th>Tanggal</th><th>Nama / Divisi</th><th>Lokasi</th><th>Topik</th><th>Tanda Tangan</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="6" style="text-align:center;">Tidak ada data.</td></tr>'}</tbody>
      </table>
    `;
    shared().triggerPrintWithLetterhead(area);
  }

  // =========================================================
  // 4. QR CODE GENERATOR LOKASI / APAR
  // =========================================================
  function updateQrPreview() {
    const lokasi = document.getElementById('qr-lokasi').value.trim() || 'Area Kerja';
    const mode = document.getElementById('qr-mode').value;
    const risiko = document.getElementById('qr-risiko').value;

    const base = window.location.origin + (window.HSEApi.isStaticPages ? window.location.pathname.replace(/admin\.html$/i, 'index.html') : '/');
    const qs = new URLSearchParams({ lokasi });
    if (mode !== 'report') qs.set('mode', mode);
    if (risiko) qs.set('risiko', risiko);
    const fullUrl = `${base}?${qs.toString()}`;

    const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(fullUrl)}`;
    document.getElementById('qr-preview-img').src = qrImgUrl;
    document.getElementById('qr-preview-label').textContent = lokasi;
    document.getElementById('qr-preview-url').textContent = fullUrl;
  }

  function printQrSticker() {
    const esc = shared().escapeHtml;
    const lokasi = document.getElementById('qr-lokasi').value.trim() || 'Area Kerja';
    const imgUrl = document.getElementById('qr-preview-img').src;
    const area = document.getElementById('print-area');
    area.innerHTML = `
      <div style="max-width:340px; margin:20px auto; border:3px solid #0B192C; border-radius:20px; padding:24px; text-align:center;">
        <img src="./assets/logo-puterako.jpg" alt="PUTERAKO" style="height:40px; margin:0 auto 10px auto; display:block; object-fit:contain;">
        <div style="font-size:12px; font-weight:800; color:#047857; text-transform:uppercase; letter-spacing:1px;">SCAN QR CODE K3</div>
        <img src="${esc(imgUrl)}" alt="QR" style="width:220px; height:220px; margin:16px auto; display:block; border:1px solid #cbd5e1; border-radius:10px;">
        <div style="font-size:18px; font-weight:800; color:#0B192C;">${esc(lokasi)}</div>
        <div style="font-size:11px; color:#64748b; margin-top:6px;">Hotline Darurat K3: (031) 3761298 / 0895-3267-68577</div>
      </div>
    `;
    shared().triggerPrintWithLetterhead(area);
  }

  // =========================================================
  // 5. MULTI-USER & ROLE (SUPER ADMIN)
  // =========================================================
  async function loadUsers() {
    const card = document.getElementById('users-management-card');
    if (!isSuper(modState.currentUser)) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    const esc = shared().escapeHtml;
    try {
      const res = await window.HSEApi.getUsers();
      modState.users = res.data || [];
      const tbody = document.getElementById('users-table-body');
      const roleLabels = {
        super_admin: '<span class="px-2 py-0.5 rounded bg-navy-900 text-gold-500 text-[10px] font-bold">Super Admin</span>',
        hse_officer: '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Petugas HSE</span>',
        viewer: '<span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">Viewer</span>',
      };
      tbody.innerHTML = modState.users
        .map((u) => {
          const isSelf = Number(u.id) === Number(modState.currentUser.id);
          const roleControl = isSelf
            ? roleLabels[u.role] || esc(u.role)
            : `<select data-user-role="${u.id}" class="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-gold-500">
                <option value="super_admin" ${u.role === 'super_admin' ? 'selected' : ''}>Super Admin</option>
                <option value="hse_officer" ${u.role === 'hse_officer' ? 'selected' : ''}>Petugas HSE</option>
                <option value="viewer" ${u.role === 'viewer' ? 'selected' : ''}>Viewer / Direksi</option>
              </select>`;
          return `
        <tr>
          <td class="py-2.5 px-3 font-bold text-navy-900">${esc(u.username)}</td>
          <td class="py-2.5 px-3">${esc(u.fullName)}</td>
          <td class="py-2.5 px-3">${roleControl}</td>
          <td class="py-2.5 px-3 text-right">
            ${
              !isSelf
                ? `<button type="button" data-user-delete="${u.id}" class="px-2.5 py-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-[11px] font-semibold">Hapus</button>`
                : '<span class="text-[10px] text-slate-400">Sedang aktif</span>'
            }
          </td>
        </tr>
      `;
        })
        .join('');
    } catch (_err) {
      // Viewer / hse_officer diabaikan
    }
  }

  // =========================================================
  // Binding Events
  // =========================================================
  let bound = false;
  function bindEventsOnce() {
    if (bound) return;
    bound = true;

    // PTW
    document.getElementById('ptw-filter-status')?.addEventListener('change', loadPermits);
    document.getElementById('ptw-table-body')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-ptw-action]');
      if (!btn) return;
      const p = modState.permits.find((x) => x.id === Number(btn.dataset.id));
      if (!p) return;
      if (btn.dataset.ptwAction === 'print') printPermitPdf(p);
      else if (btn.dataset.ptwAction === 'review') {
        document.getElementById('ptw-review-id').value = p.id;
        document.getElementById('ptw-review-subtitle').textContent = `${p.permitCode} • ${p.workType}`;
        document.getElementById('ptw-review-status').value = p.status === 'Pending' ? 'Approved' : p.status;
        document.getElementById('ptw-review-note').value = p.reviewNote || '';
        shared().openModal('ptw-review-modal');
      } else if (btn.dataset.ptwAction === 'delete') {
        if (!confirm(`Hapus PTW ${p.permitCode}?`)) return;
        try {
          await window.HSEApi.deletePermit(p.id);
          await Promise.all([loadPermits(), shared().refreshKpi()]);
          shared().showToast('Data PTW dihapus.');
        } catch (err) {
          shared().showToast(err.message, 'error');
        }
      }
    });
    document.getElementById('ptw-review-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await window.HSEApi.reviewPermit(
          document.getElementById('ptw-review-id').value,
          {
            status: document.getElementById('ptw-review-status').value,
            reviewNote: document.getElementById('ptw-review-note').value.trim(),
          }
        );
        shared().closeModal('ptw-review-modal');
        await Promise.all([loadPermits(), shared().refreshKpi()]);
        shared().showToast(res.message);
      } catch (err) {
        shared().showToast(err.message, 'error');
      }
    });

    // Compliance
    document.getElementById('comp-add-btn')?.addEventListener('click', () => {
      document.getElementById('comp-modal-title').textContent = 'Tambah Data Sertifikat / APAR';
      document.getElementById('comp-form').reset();
      document.getElementById('comp-id').value = '';
      shared().openModal('comp-modal');
    });
    document.getElementById('comp-table-body')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-comp-action]');
      if (!btn) return;
      const c = modState.compliance.find((x) => x.id === Number(btn.dataset.id));
      if (!c) return;
      if (btn.dataset.compAction === 'edit') {
        document.getElementById('comp-modal-title').textContent = 'Edit Data Sertifikat / APAR';
        document.getElementById('comp-id').value = c.id;
        document.getElementById('comp-category').value = c.category;
        document.getElementById('comp-code').value = c.codeRef || '';
        document.getElementById('comp-name').value = c.name;
        document.getElementById('comp-owner').value = c.ownerOrLocation;
        document.getElementById('comp-issued').value = c.issuedDate || '';
        document.getElementById('comp-expiry').value = c.expiryDate;
        document.getElementById('comp-notes').value = c.notes || '';
        shared().openModal('comp-modal');
      } else if (btn.dataset.compAction === 'delete') {
        if (!confirm(`Hapus "${c.name}"?`)) return;
        try {
          await window.HSEApi.deleteCompliance(c.id);
          await Promise.all([loadCompliance(), shared().refreshKpi()]);
          shared().showToast('Data dihapus.');
        } catch (err) {
          shared().showToast(err.message, 'error');
        }
      }
    });
    document.getElementById('comp-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('comp-id').value;
      const payload = {
        category: document.getElementById('comp-category').value,
        codeRef: document.getElementById('comp-code').value.trim(),
        name: document.getElementById('comp-name').value.trim(),
        ownerOrLocation: document.getElementById('comp-owner').value.trim(),
        issuedDate: document.getElementById('comp-issued').value,
        expiryDate: document.getElementById('comp-expiry').value,
        notes: document.getElementById('comp-notes').value.trim(),
      };
      try {
        if (id) await window.HSEApi.updateCompliance(id, payload);
        else await window.HSEApi.createCompliance(payload);
        shared().closeModal('comp-modal');
        await Promise.all([loadCompliance(), shared().refreshKpi()]);
        shared().showToast('Data sertifikat/aset disimpan!');
      } catch (err) {
        shared().showToast(err.message, 'error');
      }
    });

    // TBM
    document.getElementById('tbm-filter-date')?.addEventListener('change', loadTbm);
    document.getElementById('tbm-print-btn')?.addEventListener('click', printTbmPdf);
    document.getElementById('tbm-table-body')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-tbm-delete]');
      if (!btn) return;
      if (!confirm('Hapus data absensi P5M ini?')) return;
      try {
        await window.HSEApi.deleteTbm(btn.dataset.tbmDelete);
        await Promise.all([loadTbm(), shared().refreshKpi()]);
        shared().showToast('Absensi dihapus.');
      } catch (err) {
        shared().showToast(err.message, 'error');
      }
    });

    // QR Code
    document.getElementById('qr-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      updateQrPreview();
    });
    document.getElementById('qr-copy-url-btn')?.addEventListener('click', async () => {
      const url = document.getElementById('qr-preview-url').textContent;
      try {
        await navigator.clipboard.writeText(url);
        shared().showToast('Link QR disalin!');
      } catch (_err) {
        shared().showToast('Gagal menyalin link.', 'error');
      }
    });
    document.getElementById('qr-print-btn')?.addEventListener('click', printQrSticker);

    // Users
    document.getElementById('user-add-btn')?.addEventListener('click', () => {
      document.getElementById('user-form').reset();
      shared().openModal('user-modal');
    });
    document.getElementById('user-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.HSEApi.createUser({
          username: document.getElementById('u-username').value.trim(),
          fullName: document.getElementById('u-fullname').value.trim(),
          role: document.getElementById('u-role').value,
          password: document.getElementById('u-password').value,
        });
        shared().closeModal('user-modal');
        await loadUsers();
        shared().showToast('Akun pengguna baru berhasil dibuat!');
      } catch (err) {
        shared().showToast(err.message, 'error');
      }
    });
    document.getElementById('users-table-body')?.addEventListener('change', async (e) => {
      const sel = e.target.closest('[data-user-role]');
      if (!sel) return;
      const id = sel.getAttribute('data-user-role');
      const role = sel.value;
      try {
        await window.HSEApi.updateUser(id, { role });
        shared().showToast('Role akun berhasil diperbarui.');
        await loadUsers();
      } catch (err) {
        shared().showToast(err.message || 'Gagal mengubah role akun.', 'error');
        await loadUsers();
      }
    });

    document.getElementById('users-table-body')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-user-delete]');
      if (!btn) return;
      if (!confirm('Hapus akun pengguna ini?')) return;
      try {
        await window.HSEApi.deleteUser(btn.dataset.userDelete);
        await loadUsers();
        shared().showToast('Akun berhasil dihapus.');
      } catch (err) {
        shared().showToast(err.message, 'error');
      }
    });
  }

  window.HSEAdminModules = {
    init: async (user) => {
      modState.currentUser = user;
      bindEventsOnce();
      updateQrPreview();
      await Promise.all([loadPermits(), loadCompliance(), loadTbm(), loadUsers()]);
    },
    onTab: (tabName) => {
      if (tabName === 'permits') loadPermits();
      else if (tabName === 'compliance') loadCompliance();
      else if (tabName === 'tbm') loadTbm();
      else if (tabName === 'qrcode') updateQrPreview();
      else if (tabName === 'settings') loadUsers();
    },
  };
})();
