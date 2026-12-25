/**
 * Mode Statis GitHub Pages untuk Portal HSE PT PUTERAKO INTI BUANA.
 * Mengimplementasikan seluruh API window.HSEApi menggunakan localStorage + Asisten AI lokal
 * agar web tampil 100% interaktif di https://andryhadiansyah.github.io/hse_puterako/
 * tanpa memerlukan server Node.js.
 *
 * Catatan: Untuk penyimpanan bersama antar perangkat & upload file server sungguhan,
 * jalankan backend Node.js lokal (npm.cmd start) atau deploy ke VPS / Railway / Render.
 */
window.HSEApi = (() => {
  const STORE_KEY = 'hse_puterako_pages_db_v1';
  const TOKEN_KEY = 'hse_pages_admin_token';
  const WHATSAPP_HOTLINE = '62895326768577';
  const ALERT_EMAIL = 'hse.department@puterako.co.id';

  const CATEGORY_LABELS = {
    harian: 'Rutin Harian',
    inspeksi: 'Inspeksi & Audit',
    pelatihan: 'Pelatihan & Simulasi',
  };

  const CATEGORY_DEFAULTS = {
    harian: {
      iconClass: 'fa-solid fa-users-gear',
      iconColorClass: 'text-gold-500',
      gradientClass: 'from-navy-900 to-navy-700',
    },
    inspeksi: {
      iconClass: 'fa-solid fa-magnifying-glass-chart',
      iconColorClass: 'text-gold-500',
      gradientClass: 'from-emerald-900 to-emerald-700',
    },
    pelatihan: {
      iconClass: 'fa-solid fa-shield-halved',
      iconColorClass: 'text-emerald-400',
      gradientClass: 'from-slate-900 to-navy-800',
    },
  };

  function nowStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function formatSize(bytes) {
    const num = Number(bytes) || 0;
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
    return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  }

  function defaultSeed() {
    return {
      isStaticPages: true,
      nextIds: { report: 4, doc: 5, activity: 7, chat: 1, permit: 2, comp: 5, tbm: 1, user: 2 },
      admin: {
        username: 'admin',
        password: 'AdminHSE2026!',
        fullName: 'Administrator HSE (Mode GitHub Pages)',
      },
      users: [
        {
          id: 1,
          username: 'admin',
          password: 'AdminHSE2026!',
          fullName: 'Administrator HSE (Mode GitHub Pages)',
          role: 'super_admin',
        },
        {
          id: 2,
          username: 'petugas_hse',
          password: 'PetugasHSE2026!',
          fullName: 'Petugas HSE Lapangan',
          role: 'hse_officer',
        },
        {
          id: 3,
          username: 'direksi',
          password: 'DireksiHSE2026!',
          fullName: 'Direksi / Manajemen',
          role: 'viewer',
        },
      ],
      permits: [
        {
          id: 1,
          permitCode: 'PTW-2026-0001',
          workType: 'Bekerja di Ketinggian',
          applicantName: 'Budi Santoso',
          department: 'Engineering & Maintenance',
          location: 'Atap Gudang Logistik Barat',
          workDescription: 'Pemasangan lampu penerangan area gudang pada ketinggian 6 meter.',
          startDatetime: '2026-12-26T08:00',
          endDatetime: '2026-12-26T16:00',
          checklist: ['Full Body Harness layak pakai', 'Area bawah dibarikade'],
          status: 'Pending',
          reviewedBy: null,
          reviewedAt: null,
          reviewNote: '',
        },
      ],
      compliance: [
        {
          id: 1,
          category: 'Sertifikat K3',
          name: 'Sertifikat K3 Bekerja di Ketinggian (TKBT 2)',
          codeRef: 'SRT-TKBT-014',
          ownerOrLocation: 'Budi Santoso (Engineering)',
          issuedDate: '2024-01-15',
          expiryDate: '2027-01-15',
          notes: 'Segera jadwalkan perpanjangan H-30.',
        },
        {
          id: 2,
          category: 'APAR',
          name: 'APAR Powder 6 Kg #04',
          codeRef: 'APAR-GA-004',
          ownerOrLocation: 'Gardu Panel Listrik Utama',
          issuedDate: '2025-12-20',
          expiryDate: '2026-12-20',
          notes: 'Perlu refill & uji tekanan ulang.',
        },
      ],
      tbm: [],
      kpi: {
        statusLabel: 'Aman',
        safeWorkHours: 1482500,
        ltiCases: 0,
        apdCompliance: 99.4,
        auditScore: 94.8,
        updatedBy: 'Data Awal Sistem',
        updatedAt: nowStamp(),
      },
      activities: [
        {
          id: 1,
          title: 'Toolbox Meeting (P5M)',
          category: 'harian',
          categoryLabel: 'Rutin Harian',
          schedule: 'Setiap Pagi (07.30 WIB)',
          summary:
            'Pembicaraan 5 Menit sebelum memulai pekerjaan untuk membahas potensi bahaya harian, pemeriksaan kelengkapan APD, serta kondisi kesehatan fisik pekerja.',
          detail:
            'Dilaksanakan setiap hari sebelum shift dimulai di seluruh titik area kerja. Wajib diikuti oleh pengawas lapangan, tim HSE, dan seluruh pekerja teknis untuk memastikan pemahaman Job Safety Analysis (JSA).',
          iconClass: 'fa-solid fa-users-gear',
          iconColorClass: 'text-gold-500',
          gradientClass: 'from-navy-900 to-navy-700',
        },
        {
          id: 2,
          title: 'Inspeksi K3 & Patroli Lapangan',
          category: 'inspeksi',
          categoryLabel: 'Inspeksi & Audit',
          schedule: 'Mingguan & Bulanan',
          summary:
            'Pemeriksaan berkala terhadap kelayakan peralatan kerja, kelistrikan, APAR, rambu K3, serta identifikasi kondisi tidak aman (Unsafe Condition).',
          detail:
            'Tim HSE bersama perwakilan P2K3 melakukan inspeksi menyeluruh menggunakan daftar periksa (checklist) standar untuk memastikan seluruh sarana kerja dalam kondisi laik operasi dan bebas bahaya.',
          iconClass: 'fa-solid fa-magnifying-glass-chart',
          iconColorClass: 'text-gold-500',
          gradientClass: 'from-emerald-900 to-emerald-700',
        },
        {
          id: 3,
          title: 'Simulasi Tanggap Darurat (Fire Drill)',
          category: 'pelatihan',
          categoryLabel: 'Pelatihan & Simulasi',
          schedule: 'Per Semester',
          summary:
            'Latihan evakuasi keadaan darurat kebakaran, gempa bumi, dan penanganan P3K guna menguji kecepatan respons tim tanggap darurat perusahaan.',
          detail:
            'Melibatkan seluruh penghuni gedung dan area operasional untuk melatih jalur evakuasi menuju titik kumpul (Assembly Point), penggunaan APAR/Hydrant, serta pertolongan pertama gawat darurat.',
          iconClass: 'fa-solid fa-fire-extinguisher',
          iconColorClass: 'text-rose-400',
          gradientClass: 'from-slate-900 to-navy-800',
        },
        {
          id: 4,
          title: 'Safety Induction Karyawan Baru',
          category: 'pelatihan',
          categoryLabel: 'Pelatihan & Simulasi',
          schedule: 'Sesudah Diterima Kerja',
          summary:
            'Pengarahan wajib mengenai peraturan keselamatan, potensi bahaya area, serta prosedur darurat bagi karyawan baru.',
          detail:
            'Setiap personel baru yang memasuki kawasan operasional PT PUTERAKO INTI BUANA wajib mengikuti sesi Safety Induction dan menandatangani surat pernyataan kepatuhan K3.',
          iconClass: 'fa-solid fa-id-card-clip',
          iconColorClass: 'text-emerald-400',
          gradientClass: 'from-navy-800 to-slate-800',
        },
        {
          id: 5,
          title: 'Pemantauan Lingkungan & Limbah B3',
          category: 'inspeksi',
          categoryLabel: 'Inspeksi & Audit',
          schedule: 'Berkala Triwulan',
          summary:
            'Pengukuran kualitas udara ambien, kebisingan area kerja, serta pengelolaan penyimpanan sementara limbah B3 sesuai baku mutu lingkungan.',
          detail:
            'Bekerja sama dengan laboratorium lingkungan terakreditasi untuk memantau tingkat kebisingan, pencahayaan, kualitas air, dan pencatatan neraca limbah B3 secara tertib.',
          iconClass: 'fa-solid fa-leaf',
          iconColorClass: 'text-emerald-400',
          gradientClass: 'from-teal-900 to-navy-900',
        },
        {
          id: 6,
          title: 'Pemeriksaan Kesehatan & Fit to Work',
          category: 'harian',
          categoryLabel: 'Rutin Harian',
          schedule: 'Harian & Tahunan',
          summary:
            'Pengecekan tekanan darah harian bagi pekerja berisiko tinggi (ketinggian/ruang terbatas) serta Medical Check-Up (MCU) berkala tahunan.',
          detail:
            'Memastikan setiap pekerja dalam kondisi prima secara fisik dan mental sebelum menjalankan pekerjaan kritis melalui pemeriksaan kesehatan harian di klinik yang bekerja sama dengan perusahaan.',
          iconClass: 'fa-solid fa-heart-pulse',
          iconColorClass: 'text-rose-400',
          gradientClass: 'from-navy-900 to-emerald-900',
        },
      ],
      documents: [
        {
          id: 1,
          title: 'Manual Sistem Manajemen K3 (SMK3)',
          docCode: 'DOC-HSE-001',
          fileType: 'PDF',
          fileSizeLabel: '2.4 MB',
          originalFilename: 'Manual_SMK3_PUTERAKO.pdf',
          hasFile: false,
          downloadUrl: null,
        },
        {
          id: 2,
          title: 'Formulir HIRADC & Job Safety Analysis (JSA)',
          docCode: 'FRM-HSE-012',
          fileType: 'XLSX',
          fileSizeLabel: '840 KB',
          originalFilename: 'HIRADC_JSA_PT_Puterako_Inti_Buana.xlsx',
          hasFile: false,
          downloadUrl: null,
        },
        {
          id: 3,
          title: 'SOP Izin Kerja Berbahaya (Permit to Work)',
          docCode: 'SOP-HSE-008',
          fileType: 'PDF',
          fileSizeLabel: '1.1 MB',
          originalFilename: 'SOP_Permit_To_Work.pdf',
          hasFile: false,
          downloadUrl: null,
        },
        {
          id: 4,
          title: 'Prosedur Tanggap Darurat & Evakuasi',
          docCode: 'SOP-HSE-015',
          fileType: 'PDF',
          fileSizeLabel: '1.8 MB',
          originalFilename: '11. Rencana tanggap darurat dan pertolongan pertama (1).pdf',
          hasFile: false,
          downloadUrl: null,
        },
      ],
      reports: [
        {
          id: 1,
          tanggal: '2026-12-12',
          pelapor: 'Ir. Hendra Wijaya',
          departemen: 'HSE & K3',
          jenis: 'Laporan Inspeksi K3',
          lokasi: 'Area Produksi Line A',
          risiko: 'Rendah',
          status: 'Closed',
          deskripsi:
            'Inspeksi rutin kelayakan APAR dan jalur evakuasi. Seluruh unit dalam kondisi siap pakai dan tersegel baik.',
          catatanTindakLanjut:
            'Tidak ada temuan kritis. Dijadwalkan inspeksi ulang bulan depan.',
          fileName: 'Checklist_Inspeksi_LineA.pdf',
          hasFile: false,
          fileUrl: null,
          closedAt: '2026-12-12 16:00:00',
          closedBy: 'Administrator HSE',
          closeFileName: null,
          hasCloseFile: false,
          closeFileUrl: null,
          createdAt: '2026-12-12 09:00:00',
        },
        {
          id: 2,
          tanggal: '2026-12-13',
          pelapor: 'Rina Kusuma',
          departemen: 'Engineering & Maintenance',
          jenis: 'Laporan Hazard (Unsafe Act/Condition)',
          lokasi: 'Gardu Panel Listrik Utama',
          risiko: 'Tinggi',
          status: 'In Progress',
          deskripsi:
            'Ditemukan penutup kabel panel yang sedikit terbuka. Telah dipasang barikade sementara dan dijadwalkan perbaikan segera.',
          catatanTindakLanjut:
            'Tim teknisi listrik sedang proses penggantian penutup panel.',
          fileName: 'Foto_Temuan_Panel_Listrik.jpg',
          hasFile: false,
          fileUrl: null,
          closedAt: null,
          closedBy: null,
          closeFileName: null,
          hasCloseFile: false,
          closeFileUrl: null,
          createdAt: '2026-12-13 10:15:00',
        },
        {
          id: 3,
          tanggal: '2026-12-14',
          pelapor: 'Ahmad Fauzi',
          departemen: 'Operasional & Produksi',
          jenis: 'Daftar Hadir Toolbox Meeting',
          lokasi: 'Gudang Logistik Timur',
          risiko: 'Sedang',
          status: 'Open',
          deskripsi:
            'P5M pagi membahas prosedur pengoperasian forklift dan kewajiban rompi reflektif bagi seluruh operator.',
          catatanTindakLanjut: '',
          fileName: 'Absensi_TBM_14Des2026.xlsx',
          hasFile: false,
          fileUrl: null,
          closedAt: null,
          closedBy: null,
          closeFileName: null,
          hasCloseFile: false,
          closeFileUrl: null,
          createdAt: '2026-12-14 07:45:00',
        },
      ],
      chatRooms: {},
      chatMessages: [],
    };
  }

  function loadDb() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.nextIds) parsed.nextIds = {};
        if (!parsed.nextIds.permit) parsed.nextIds.permit = 2;
        if (!parsed.nextIds.comp) parsed.nextIds.comp = 5;
        if (!parsed.nextIds.tbm) parsed.nextIds.tbm = 1;
        if (!parsed.nextIds.user) parsed.nextIds.user = 2;
        if (!Array.isArray(parsed.permits)) parsed.permits = [];
        if (!Array.isArray(parsed.compliance)) parsed.compliance = [];
        if (!Array.isArray(parsed.tbm)) parsed.tbm = [];
        if (!Array.isArray(parsed.users)) {
          parsed.users = [
            {
              id: 1,
              username: parsed.admin?.username || 'admin',
              password: parsed.admin?.password || 'AdminHSE2026!',
              fullName: parsed.admin?.fullName || 'Administrator HSE',
              role: 'super_admin',
            },
          ];
        }
        // Pastikan akun demo petugas_hse & direksi selalu ada di mode GitHub Pages
        if (!parsed.users.some((u) => u.username === 'petugas_hse')) {
          parsed.users.push({
            id: 2,
            username: 'petugas_hse',
            password: 'PetugasHSE2026!',
            fullName: 'Petugas HSE Lapangan',
            role: 'hse_officer',
          });
        }
        if (!parsed.users.some((u) => u.username === 'direksi')) {
          parsed.users.push({
            id: 3,
            username: 'direksi',
            password: 'DireksiHSE2026!',
            fullName: 'Direksi / Manajemen',
            role: 'viewer',
          });
        }
        return parsed;
      }
    } catch (_err) {
      // Abaikan JSON rusak
    }
    const seeded = defaultSeed();
    saveDb(seeded);
    return seeded;
  }

  function saveDb(db) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(db));
    } catch (_err) {
      // Jika localStorage penuh (misal file foto terlalu besar)
      throw new Error(
        'Penyimpanan browser penuh. Coba hapus laporan lama atau unggah gambar lebih kecil.'
      );
    }
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      if (!file || file.size > 1.5 * 1024 * 1024) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  function computeSummary(reports) {
    const summary = {
      totalReports: reports.length,
      highRisk: 0,
      mediumRisk: 0,
      lowRisk: 0,
      openCount: 0,
      inProgressCount: 0,
      closedCount: 0,
      activeHighRisk: 0,
      byDepartment: [],
      byMonth: [],
    };
    const deptMap = {};
    const monthMap = {};

    for (const r of reports) {
      if (r.risiko === 'Tinggi') summary.highRisk++;
      else if (r.risiko === 'Sedang') summary.mediumRisk++;
      else summary.lowRisk++;

      if (r.status === 'Closed') summary.closedCount++;
      else if (r.status === 'In Progress') summary.inProgressCount++;
      else summary.openCount++;

      if (r.risiko === 'Tinggi' && r.status !== 'Closed') summary.activeHighRisk++;

      deptMap[r.departemen] = (deptMap[r.departemen] || 0) + 1;
      const m = String(r.tanggal || '').slice(0, 7);
      if (m.length === 7) monthMap[m] = (monthMap[m] || 0) + 1;
    }

    summary.byDepartment = Object.entries(deptMap)
      .map(([departemen, total]) => ({ departemen, total }))
      .sort((a, b) => b.total - a.total);
    summary.byMonth = Object.entries(monthMap)
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);

    return summary;
  }

  function filterReports(reports, filters = {}) {
    return reports
      .filter((r) => {
        if (filters.risiko && filters.risiko !== 'all' && r.risiko !== filters.risiko)
          return false;
        if (filters.status && filters.status !== 'all' && r.status !== filters.status)
          return false;
        if (
          filters.departemen &&
          filters.departemen !== 'all' &&
          r.departemen !== filters.departemen
        )
          return false;
        if (filters.month && String(r.tanggal || '').slice(0, 7) !== filters.month)
          return false;
        if (filters.search && filters.search.trim()) {
          const kw = filters.search.trim().toLowerCase();
          const hay = `${r.pelapor} ${r.lokasi} ${r.jenis} ${r.deskripsi} ${r.fileName}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);
  }

  function escapeCsv(v) {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function buildCsvBlob(rows) {
    const cols = [
      ['id', 'ID'],
      ['tanggal', 'Tanggal'],
      ['pelapor', 'Pelapor'],
      ['departemen', 'Departemen'],
      ['jenis', 'Jenis Laporan'],
      ['lokasi', 'Lokasi'],
      ['risiko', 'Tingkat Risiko'],
      ['status', 'Status'],
      ['deskripsi', 'Deskripsi'],
      ['catatanTindakLanjut', 'Catatan Tindak Lanjut'],
      ['closedAt', 'Waktu Ditutup'],
      ['closedBy', 'Ditutup Oleh'],
      ['fileName', 'Nama Lampiran'],
    ];
    const header = cols.map((c) => escapeCsv(c[1])).join(',');
    const lines = rows.map((r) => cols.map((c) => escapeCsv(r[c[0]])).join(','));
    const csv = '\uFEFF' + [header, ...lines].join('\r\n');
    return new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  }

  // Asisten AI Lokal (versi browser untuk GitHub Pages)
  function generateLocalAi(db, text) {
    const clean = ` ${String(text || '').toLowerCase().trim()} `;
    const kpi = db.kpi;

    if (
      clean.trim() === 'admin' ||
      clean.trim() === 'cs' ||
      /hubungi admin|bicara admin|chat admin|panggil admin|tim hse|petugas|operator|human|manusia/.test(
        clean
      )
    ) {
      return {
        handoff: true,
        text:
          'Siap! Karena ini berjalan di mode GitHub Pages (tanpa server), silakan langsung hubungi Admin HSE PT PUTERAKO INTI BUANA melalui:\n' +
          '📞 Hotline / WA: (031) 3761298 / 0895-3267-68577\n' +
          `✉️ Email: ${ALERT_EMAIL}\n\n` +
          'Pesan Anda juga tercatat di Inbox Admin lokal browser ini.',
      };
    }
    if (/darurat|kecelakaan|kebakaran|pingsan|kesetrum|tersengat|ambulans|evakuasi/.test(clean)) {
      return {
        handoff: true,
        text:
          '⚠️ Deteksi kondisi darurat!\nUntuk penanganan SEGERA, silakan telepon Hotline Darurat K3:\n' +
          '📞 (031) 3761298 / 0895-3267-68577',
      };
    }
    if (/(^|\s)(halo|hai|hello|hi|assalamualaikum|selamat pagi|selamat siang|selamat sore|selamat malam|permisi)\b/.test(clean)) {
      return {
        handoff: false,
        text:
          'Halo! Saya Asisten AI HSE PT PUTERAKO INTI BUANA.\n' +
          'Saya bisa bantu info soal cara lapor K3, dokumen SOP, KPI terkini, jadwal kegiatan, dan kontak kantor.\n\n' +
          'Butuh petugas asli? Klik tombol "Hubungi Admin" di atas ya!',
      };
    }
    if (/lapor|upload|unggah|form|hazard|inspeksi|bukti|foto/.test(clean)) {
      return {
        handoff: false,
        text:
          'Cara melapor temuan K3:\n1. Buka bagian "Portal Input Data & Upload Dokumen HSE".\n2. Lengkapi jenis laporan, pelapor, departemen, tanggal, risiko, lokasi & deskripsi.\n3. Pilih file bukti lalu klik "Kirim Data & Simpan Dokumen".',
      };
    }
    if (/kpi|jam kerja|lti|statistik|apd|audit/.test(clean)) {
      return {
        handoff: false,
        text:
          `KPI K3 terkini:\n• Status: ${kpi.statusLabel}\n• Jam Kerja Aman: ${Number(
            kpi.safeWorkHours
          ).toLocaleString('id-ID')} jam\n• Kasus LTI: ${kpi.ltiCases} kasus\n• Kepatuhan APD: ${
            kpi.apdCompliance
          }%\n• Skor Audit SMK3: ${kpi.auditScore}%`,
      };
    }
    if (/sop|dokumen|hiradc|jsa|permit|ptw|smk3|manual/.test(clean)) {
      const list = db.documents.map((d) => `• ${d.title} (${d.docCode})`).join('\n');
      return {
        handoff: false,
        text: `Dokumen SMK3 terdaftar:\n${list}`,
      };
    }
    if (/kegiatan|jadwal|toolbox|p5m|fire drill|induction|mcu|limbah/.test(clean)) {
      return {
        handoff: false,
        text:
          'Program rutin HSE:\n• Toolbox Meeting (P5M): Setiap pagi 07.30 WIB\n• Inspeksi K3: Mingguan & Bulanan\n• Fire Drill: Per Semester\n• Safety Induction: Karyawan baru\n• Pemantauan Lingkungan: Triwulan\n• Fit to Work & MCU: Harian & Tahunan',
      };
    }
    if (/kontak|nomor|telepon|wa|whatsapp|email|alamat|kantor|surabaya/.test(clean)) {
      return {
        handoff: false,
        text:
          'Kontak PT PUTERAKO INTI BUANA:\n• Alamat: Komplek Ruko Atom Megah, Jl. Gembong 32 H, Surabaya 60141\n• Hotline K3: (031) 3761298 / 0895-3267-68577\n' +
          `• Email: ${ALERT_EMAIL}\n• Web: www.puterako.com`,
      };
    }
    return {
      handoff: false,
      text:
        'Terima kasih pertanyaannya! Untuk informasi lebih lanjut, klik tombol "Hubungi Admin" atau ketik "hubungi admin".',
    };
  }

  return {
    isStaticPages: true,
    getToken,
    setToken,

    login: async (username, password) => {
      const db = loadDb();
      const matched =
        db.users.find((u) => u.username === username && (u.password || (u.username === db.admin.username ? db.admin.password : '')) === password) ||
        (username === db.admin.username && password === db.admin.password ? db.users[0] : null);
      if (matched) {
        const token = `pages-demo-${matched.id}-${Date.now()}`;
        setToken(token);
        return {
          success: true,
          data: {
            token,
            user: {
              id: matched.id,
              username: matched.username,
              fullName: matched.fullName,
              role: matched.role,
            },
          },
        };
      }
      throw new Error('Username atau password salah. (Demo: admin / petugas_hse / direksi)');
    },
    me: async () => {
      const tok = getToken();
      if (!tok) throw new Error('Belum login.');
      const db = loadDb();
      const idMatch = tok.match(/^pages-demo-(\d+)-/);
      const found = idMatch ? db.users.find((u) => Number(u.id) === Number(idMatch[1])) : db.users[0];
      const u = found || db.users[0];
      return {
        success: true,
        data: {
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          role: u.role,
        },
      };
    },
    changePassword: async (currentPassword, newPassword) => {
      const db = loadDb();
      if (currentPassword !== db.admin.password) {
        throw new Error('Password lama tidak sesuai.');
      }
      db.admin.password = newPassword;
      saveDb(db);
      return { success: true, message: 'Password lokal berhasil diperbarui.' };
    },

    getKpi: async () => {
      const db = loadDb();
      const today0 = new Date();
      today0.setHours(0, 0, 0, 0);
      let expired = 0;
      let soon = 0;
      for (const c of db.compliance) {
        const days = Math.ceil(
          (new Date(`${c.expiryDate}T00:00:00`).getTime() - today0.getTime()) /
            (1000 * 60 * 60 * 24)
        );
        if (days < 0) expired++;
        else if (days <= 30) soon++;
      }
      const todayStr = new Date().toISOString().slice(0, 10);
      return {
        success: true,
        data: {
          ...db.kpi,
          whatsappHotline: WHATSAPP_HOTLINE,
          alertEmail: ALERT_EMAIL,
          alerts: {
            pendingPermits: db.permits.filter((p) => p.status === 'Pending').length,
            expiredCompliance: expired,
            expiringSoonCompliance: soon,
            tbmTodayCount: db.tbm.filter((t) => t.meetingDate === todayStr).length,
          },
          reportSummary: computeSummary(db.reports),
        },
      };
    },
    updateKpi: async (data) => {
      const db = loadDb();
      db.kpi = {
        ...db.kpi,
        ...data,
        updatedBy: db.admin.fullName,
        updatedAt: nowStamp(),
      };
      saveDb(db);
      return { success: true, data: db.kpi };
    },

    getActivities: async (category = '') => {
      const db = loadDb();
      const rows =
        category && category !== 'all'
          ? db.activities.filter((a) => a.category === category)
          : db.activities;
      return { success: true, data: rows };
    },
    createActivity: async (data) => {
      const db = loadDb();
      const defaults = CATEGORY_DEFAULTS[data.category] || CATEGORY_DEFAULTS.harian;
      const item = {
        id: db.nextIds.activity++,
        ...data,
        categoryLabel: CATEGORY_LABELS[data.category] || 'Kegiatan',
        ...defaults,
      };
      db.activities.push(item);
      saveDb(db);
      return { success: true, data: item };
    },
    updateActivity: async (id, data) => {
      const db = loadDb();
      const idx = db.activities.findIndex((a) => a.id === Number(id));
      if (idx === -1) throw new Error('Kegiatan tidak ditemukan.');
      db.activities[idx] = {
        ...db.activities[idx],
        ...data,
        categoryLabel: CATEGORY_LABELS[data.category] || db.activities[idx].categoryLabel,
      };
      saveDb(db);
      return { success: true, data: db.activities[idx] };
    },
    deleteActivity: async (id) => {
      const db = loadDb();
      db.activities = db.activities.filter((a) => a.id !== Number(id));
      saveDb(db);
      return { success: true };
    },

    getDocuments: async () => {
      const db = loadDb();
      return { success: true, data: db.documents };
    },
    uploadDocument: async (formData) => {
      const db = loadDb();
      const file = formData.get('file');
      const ext = file ? (file.name.split('.').pop() || 'FILE').toUpperCase() : 'FILE';
      const item = {
        id: db.nextIds.doc++,
        title: String(formData.get('title') || 'Dokumen Baru'),
        docCode: String(formData.get('docCode') || `DOC-${Date.now()}`),
        fileType: ext,
        fileSizeLabel: file ? formatSize(file.size) : '-',
        originalFilename: file ? file.name : 'dokumen',
        hasFile: false,
        downloadUrl: null,
      };
      db.documents.push(item);
      saveDb(db);
      return { success: true, data: item };
    },
    replaceDocumentFile: async (id, formData) => {
      const db = loadDb();
      const doc = db.documents.find((d) => d.id === Number(id));
      if (!doc) throw new Error('Dokumen tidak ditemukan.');
      const file = formData.get('file');
      if (file) {
        doc.originalFilename = file.name;
        doc.fileType = (file.name.split('.').pop() || 'FILE').toUpperCase();
        doc.fileSizeLabel = formatSize(file.size);
      }
      saveDb(db);
      return { success: true, data: doc };
    },
    deleteDocument: async (id) => {
      const db = loadDb();
      db.documents = db.documents.filter((d) => d.id !== Number(id));
      saveDb(db);
      return { success: true };
    },

    getReports: async (filters = {}) => {
      const db = loadDb();
      const filtered = filterReports(db.reports, filters);
      return {
        success: true,
        total: db.reports.length,
        count: filtered.length,
        data: filtered,
      };
    },
    createReport: async (formData) => {
      const db = loadDb();
      const file = formData.get('file');
      const dataUrl = file ? await readFileAsDataUrl(file) : null;
      const item = {
        id: db.nextIds.report++,
        ticketCode: `HSE-${String(formData.get('tanggal') || new Date().getFullYear()).slice(0, 4)}-${String(db.nextIds.report - 1).padStart(4, '0')}`,
        tanggal: String(formData.get('tanggal') || ''),
        pelapor: String(formData.get('pelapor') || ''),
        departemen: String(formData.get('departemen') || ''),
        jenis: String(formData.get('jenis') || ''),
        lokasi: String(formData.get('lokasi') || ''),
        risiko: String(formData.get('risiko') || 'Rendah'),
        status: 'Open',
        deskripsi: String(formData.get('deskripsi') || ''),
        catatanTindakLanjut: '',
        fileName: file ? file.name : 'lampiran',
        hasFile: Boolean(dataUrl),
        fileUrl: dataUrl,
        closedAt: null,
        closedBy: null,
        closeFileName: null,
        hasCloseFile: false,
        closeFileUrl: null,
        createdAt: nowStamp(),
      };
      db.reports.unshift(item);
      saveDb(db);
      return {
        success: true,
        message: 'Laporan disimpan lokal di browser (mode GitHub Pages).',
        data: item,
      };
    },
    updateReport: async (id, data) => {
      const db = loadDb();
      const r = db.reports.find((x) => x.id === Number(id));
      if (!r) throw new Error('Laporan tidak ditemukan.');
      const prevStatus = r.status;
      Object.assign(r, data);
      if (r.status === 'Closed' && prevStatus !== 'Closed') {
        r.closedAt = nowStamp();
        r.closedBy = db.admin.fullName;
      } else if (r.status !== 'Closed') {
        r.closedAt = null;
        r.closedBy = null;
      }
      saveDb(db);
      return { success: true, data: r };
    },
    closeReport: async (id, formData) => {
      const db = loadDb();
      const r = db.reports.find((x) => x.id === Number(id));
      if (!r) throw new Error('Laporan tidak ditemukan.');
      const closeFile = formData.get('closeFile');
      const dataUrl = closeFile ? await readFileAsDataUrl(closeFile) : null;
      r.status = 'Closed';
      r.catatanTindakLanjut = String(formData.get('catatanTindakLanjut') || '');
      r.closedAt = nowStamp();
      r.closedBy = db.admin.fullName;
      if (closeFile) {
        r.closeFileName = closeFile.name;
        r.hasCloseFile = Boolean(dataUrl);
        r.closeFileUrl = dataUrl;
      }
      saveDb(db);
      return {
        success: true,
        message: `Laporan HSE-${id} berhasil ditutup (Closed)!`,
        data: r,
      };
    },
    reopenReport: async (id) => {
      const db = loadDb();
      const r = db.reports.find((x) => x.id === Number(id));
      if (!r) throw new Error('Laporan tidak ditemukan.');
      r.status = 'Open';
      r.closedAt = null;
      r.closedBy = null;
      saveDb(db);
      return { success: true, message: `Laporan HSE-${id} dibuka kembali.`, data: r };
    },
    deleteReport: async (id) => {
      const db = loadDb();
      db.reports = db.reports.filter((x) => x.id !== Number(id));
      saveDb(db);
      return { success: true };
    },
    getExportCsvUrl: () => '#export-csv-local',
    downloadCsv: (filters = {}) => {
      const db = loadDb();
      const rows = filterReports(db.reports, filters);
      const blob = buildCsvBlob(rows);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Laporan_HSE_PUTERAKO_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    downloadBackup: async () => {
      const db = loadDb();
      const blob = new Blob([JSON.stringify(db, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Backup_HSE_PUTERAKO_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },

    getChatMessages: async (roomId) => {
      const db = loadDb();
      const room = db.chatRooms[roomId];
      const msgs = db.chatMessages.filter((m) => m.roomId === roomId);
      return { success: true, mode: room ? room.mode : 'ai', data: msgs };
    },
    sendChatMessage: async (payload) => {
      const db = loadDb();
      if (!db.chatRooms[payload.roomId]) {
        db.chatRooms[payload.roomId] = {
          roomId: payload.roomId,
          userName: payload.senderName,
          department: payload.department,
          mode: 'ai',
        };
      }
      const room = db.chatRooms[payload.roomId];
      const userMsg = {
        id: db.nextIds.chat++,
        roomId: payload.roomId,
        senderName: payload.senderName,
        department: payload.department,
        senderRole: 'user',
        message: payload.message,
        isReadByAdmin: room.mode === 'ai',
        createdAt: nowStamp(),
      };
      db.chatMessages.push(userMsg);

      let aiReply = null;
      if (room.mode === 'ai') {
        const res = generateLocalAi(db, payload.message);
        if (res.handoff) {
          room.mode = 'human';
          userMsg.isReadByAdmin = false;
        }
        aiReply = {
          id: db.nextIds.chat++,
          roomId: payload.roomId,
          senderName: 'Asisten AI HSE',
          department: 'Asisten AI',
          senderRole: 'ai',
          message: res.text,
          isReadByAdmin: true,
          createdAt: nowStamp(),
        };
        db.chatMessages.push(aiReply);
      }
      saveDb(db);
      return { success: true, mode: room.mode, data: userMsg, aiReply };
    },
    requestChatHandoff: async (payload) => {
      const db = loadDb();
      if (!db.chatRooms[payload.roomId]) {
        db.chatRooms[payload.roomId] = {
          roomId: payload.roomId,
          userName: payload.senderName,
          department: payload.department,
          mode: 'human',
        };
      } else {
        db.chatRooms[payload.roomId].mode = 'human';
      }
      const aiReply = {
        id: db.nextIds.chat++,
        roomId: payload.roomId,
        senderName: 'Asisten AI HSE',
        department: 'Asisten AI',
        senderRole: 'ai',
        message:
          'Siap! Pesan Anda tercatat untuk Admin HSE lokal.\nUntuk respon langsung lintas perangkat, hubungi Hotline/WA K3: (031) 3761298 / 0895-3267-68577.',
        isReadByAdmin: true,
        createdAt: nowStamp(),
      };
      db.chatMessages.push(aiReply);
      saveDb(db);
      return { success: true, mode: 'human', aiReply };
    },
    getChatRooms: async () => {
      const db = loadDb();
      const rooms = Object.values(db.chatRooms).map((r) => {
        const msgs = db.chatMessages.filter((m) => m.roomId === r.roomId);
        const last = msgs[msgs.length - 1];
        const unread = msgs.filter(
          (m) => m.senderRole === 'user' && !m.isReadByAdmin && r.mode === 'human'
        ).length;
        return {
          roomId: r.roomId,
          mode: r.mode,
          userName: r.userName,
          department: r.department,
          lastMessage: last ? last.message : '',
          lastSenderRole: last ? last.senderRole : 'user',
          lastAt: last ? last.createdAt : '',
          unreadCount: unread,
          totalMessages: msgs.length,
        };
      });
      return {
        success: true,
        totalUnread: rooms.reduce((s, r) => s + r.unreadCount, 0),
        data: rooms,
      };
    },
    markChatRead: async (roomId) => {
      const db = loadDb();
      db.chatMessages.forEach((m) => {
        if (m.roomId === roomId && m.senderRole === 'user') m.isReadByAdmin = true;
      });
      saveDb(db);
      return { success: true };
    },
    setChatRoomMode: async (roomId, mode) => {
      const db = loadDb();
      if (db.chatRooms[roomId]) db.chatRooms[roomId].mode = mode;
      saveDb(db);
      return { success: true, mode };
    },
    replyChatRoom: async (roomId, message) => {
      const db = loadDb();
      if (db.chatRooms[roomId]) db.chatRooms[roomId].mode = 'human';
      const msg = {
        id: db.nextIds.chat++,
        roomId,
        senderName: db.admin.fullName,
        department: 'HSE & K3',
        senderRole: 'admin',
        message,
        isReadByAdmin: true,
        createdAt: nowStamp(),
      };
      db.chatMessages.push(msg);
      saveDb(db);
      return { success: true, data: msg };
    },
    deleteChatRoom: async (roomId) => {
      const db = loadDb();
      delete db.chatRooms[roomId];
      db.chatMessages = db.chatMessages.filter((m) => m.roomId !== roomId);
      saveDb(db);
      return { success: true };
    },
    getChatStreamUrl: () => '',
    getAdminChatStreamUrl: () => '',

    // Track Report by Ticket Code
    trackReport: async (code) => {
      const db = loadDb();
      const target = String(code || '').trim().toUpperCase();
      const found = db.reports.find(
        (r) =>
          String(r.ticketCode || `HSE-2026-${String(r.id).padStart(4, '0')}`).toUpperCase() === target ||
          `HSE-${r.id}` === target
      );
      if (!found) throw new Error(`Laporan dengan kode "${target}" tidak ditemukan.`);
      return { success: true, data: found };
    },

    // Permit to Work (PTW)
    createPermit: async (payload) => {
      const db = loadDb();
      const id = db.nextIds.permit++;
      const p = {
        id,
        permitCode: `PTW-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`,
        ...payload,
        status: 'Pending',
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: '',
      };
      db.permits.unshift(p);
      saveDb(db);
      return { success: true, message: `PTW ${p.permitCode} berhasil diajukan.`, data: p };
    },
    trackPermit: async (code) => {
      const db = loadDb();
      const found = db.permits.find((p) => p.permitCode.toUpperCase() === String(code).trim().toUpperCase());
      if (!found) throw new Error(`PTW "${code}" tidak ditemukan.`);
      return { success: true, data: found };
    },
    getPermits: async (status = '') => {
      const db = loadDb();
      const rows = status && status !== 'all' ? db.permits.filter((p) => p.status === status) : db.permits;
      return { success: true, data: rows };
    },
    reviewPermit: async (id, payload) => {
      const db = loadDb();
      const p = db.permits.find((x) => x.id === Number(id));
      if (!p) throw new Error('Data PTW tidak ditemukan.');
      p.status = payload.status;
      p.reviewNote = payload.reviewNote || '';
      p.reviewedBy = db.admin.fullName;
      p.reviewedAt = nowStamp();
      saveDb(db);
      return { success: true, message: `PTW ${p.permitCode} diubah ke ${p.status}.`, data: p };
    },
    deletePermit: async (id) => {
      const db = loadDb();
      db.permits = db.permits.filter((x) => x.id !== Number(id));
      saveDb(db);
      return { success: true };
    },

    // Monitoring Sertifikat & APAR
    getCompliance: async () => {
      const db = loadDb();
      const today0 = new Date();
      today0.setHours(0, 0, 0, 0);
      const data = db.compliance
        .map((c) => {
          const daysLeft = Math.ceil(
            (new Date(`${c.expiryDate}T00:00:00`).getTime() - today0.getTime()) /
              (1000 * 60 * 60 * 24)
          );
          const expiryStatus = daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'Segera Habis' : 'Aman';
          return { ...c, daysLeft, expiryStatus };
        })
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
      const expiredCount = data.filter((i) => i.expiryStatus === 'Expired').length;
      const expiringSoonCount = data.filter((i) => i.expiryStatus === 'Segera Habis').length;
      return {
        success: true,
        summary: { total: data.length, expiredCount, expiringSoonCount, safeCount: data.length - expiredCount - expiringSoonCount },
        data,
      };
    },
    createCompliance: async (payload) => {
      const db = loadDb();
      const item = { id: db.nextIds.comp++, ...payload };
      db.compliance.push(item);
      saveDb(db);
      return { success: true, data: item };
    },
    updateCompliance: async (id, payload) => {
      const db = loadDb();
      const idx = db.compliance.findIndex((c) => c.id === Number(id));
      if (idx === -1) throw new Error('Data tidak ditemukan.');
      db.compliance[idx] = { ...db.compliance[idx], ...payload };
      saveDb(db);
      return { success: true, data: db.compliance[idx] };
    },
    deleteCompliance: async (id) => {
      const db = loadDb();
      db.compliance = db.compliance.filter((c) => c.id !== Number(id));
      saveDb(db);
      return { success: true };
    },

    // Absensi TBM (P5M)
    submitTbm: async (payload) => {
      const db = loadDb();
      const item = { id: db.nextIds.tbm++, ...payload, createdAt: nowStamp() };
      db.tbm.unshift(item);
      saveDb(db);
      return { success: true, message: `Absensi P5M ${payload.participantName} tersimpan!`, data: item };
    },
    getTbm: async (date = '') => {
      const db = loadDb();
      const rows = date ? db.tbm.filter((t) => t.meetingDate === date) : db.tbm;
      return { success: true, count: rows.length, data: rows };
    },
    deleteTbm: async (id) => {
      const db = loadDb();
      db.tbm = db.tbm.filter((t) => t.id !== Number(id));
      saveDb(db);
      return { success: true };
    },

    // Multi-User (Demo Lokal)
    getUsers: async () => ({ success: true, data: loadDb().users }),
    createUser: async (payload) => {
      const db = loadDb();
      const u = { id: db.nextIds.user++, username: payload.username, fullName: payload.fullName, role: payload.role };
      db.users.push(u);
      saveDb(db);
      return { success: true, data: u };
    },
    updateUser: async (id, payload) => {
      const db = loadDb();
      const u = db.users.find((x) => x.id === Number(id));
      if (!u) throw new Error('Akun tidak ditemukan.');
      Object.assign(u, payload);
      saveDb(db);
      return { success: true, data: u };
    },
    deleteUser: async (id) => {
      const db = loadDb();
      db.users = db.users.filter((x) => x.id !== Number(id));
      saveDb(db);
      return { success: true };
    },
  };
})();
