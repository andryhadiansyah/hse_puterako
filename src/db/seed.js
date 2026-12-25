const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const { get, run } = require('./database');

/**
 * Mengisi data awal secara idempotent (hanya jika tabel terkait masih kosong).
 */
async function seedDatabase() {
  // 1. Seed akun default per role (tidak menimpa akun yang sudah ada)
  const defaultUsers = [
    {
      username: env.adminUsername,
      password: env.adminPassword,
      fullName: env.adminFullName,
      role: 'super_admin',
    },
    {
      username: env.officerUsername,
      password: env.officerPassword,
      fullName: env.officerFullName,
      role: 'hse_officer',
    },
    {
      username: env.viewerUsername,
      password: env.viewerPassword,
      fullName: env.viewerFullName,
      role: 'viewer',
    },
  ];

  for (const u of defaultUsers) {
    const existing = get('SELECT id FROM users WHERE username = ?', [u.username]);
    if (!existing) {
      const passwordHash = await bcrypt.hash(u.password, 10);
      run(
        `INSERT INTO users (username, password_hash, full_name, role)
         VALUES (?, ?, ?, ?)`,
        [u.username, passwordHash, u.fullName, u.role]
      );
    }
  }

  // 2. Seed KPI K3 awal (sesuai angka di frontend lu)
  const kpi = get('SELECT id FROM kpi_metrics WHERE id = 1');
  if (!kpi) {
    run(
      `INSERT INTO kpi_metrics (id, status_label, safe_work_hours, lti_cases, apd_compliance, audit_score, updated_by)
       VALUES (1, 'Aman', 1482500, 0, 99.4, 94.8, 'Data Awal Sistem')`
    );
  }

  // 3. Seed Kegiatan Rutin HSE
  const activityCount = get('SELECT COUNT(*) AS total FROM activities');
  if (!activityCount || Number(activityCount.total) === 0) {
    const defaultActivities = [
      {
        title: 'Toolbox Meeting (P5M)',
        category: 'harian',
        category_label: 'Rutin Harian',
        schedule: 'Setiap Pagi (07.30 WIB)',
        summary:
          'Pembicaraan 5 Menit sebelum memulai pekerjaan untuk membahas potensi bahaya harian, pemeriksaan kelengkapan APD, serta kondisi kesehatan fisik pekerja.',
        detail:
          'Dilaksanakan setiap hari sebelum shift dimulai di seluruh titik area kerja. Wajib diikuti oleh pengawas lapangan, tim HSE, dan seluruh pekerja teknis untuk memastikan pemahaman Job Safety Analysis (JSA).',
        icon_class: 'fa-solid fa-users-gear',
        icon_color_class: 'text-gold-500',
        gradient_class: 'from-navy-900 to-navy-700',
        sort_order: 1,
      },
      {
        title: 'Inspeksi K3 & Patroli Lapangan',
        category: 'inspeksi',
        category_label: 'Inspeksi & Audit',
        schedule: 'Mingguan & Bulanan',
        summary:
          'Pemeriksaan berkala terhadap kelayakan peralatan kerja, kelistrikan, APAR, rambu K3, serta identifikasi kondisi tidak aman (Unsafe Condition).',
        detail:
          'Tim HSE bersama perwakilan P2K3 melakukan inspeksi menyeluruh menggunakan daftar periksa (checklist) standar untuk memastikan seluruh sarana kerja dalam kondisi laik operasi dan bebas bahaya.',
        icon_class: 'fa-solid fa-magnifying-glass-chart',
        icon_color_class: 'text-gold-500',
        gradient_class: 'from-emerald-900 to-emerald-700',
        sort_order: 2,
      },
      {
        title: 'Simulasi Tanggap Darurat (Fire Drill)',
        category: 'pelatihan',
        category_label: 'Pelatihan & Simulasi',
        schedule: 'Per Semester',
        summary:
          'Latihan evakuasi keadaan darurat kebakaran, gempa bumi, dan penanganan P3K guna menguji kecepatan respons tim tanggap darurat perusahaan.',
        detail:
          'Melibatkan seluruh penghuni gedung dan area operasional untuk melatih jalur evakuasi menuju titik kumpul (Assembly Point), penggunaan APAR/Hydrant, serta pertolongan pertama gawat darurat.',
        icon_class: 'fa-solid fa-fire-extinguisher',
        icon_color_class: 'text-rose-400',
        gradient_class: 'from-slate-900 to-navy-800',
        sort_order: 3,
      },
      {
        title: 'Safety Induction Karyawan Baru',
        category: 'pelatihan',
        category_label: 'Pelatihan & Simulasi',
        schedule: 'Sesudah Diterima Kerja',
        summary:
          'Pengarahan wajib mengenai peraturan keselamatan, potensi bahaya area, serta prosedur darurat bagi karyawan baru.',
        detail:
          'Setiap personel baru yang memasuki kawasan operasional PT PUTERAKO INTI BUANA wajib mengikuti sesi Safety Induction dan menandatangani surat pernyataan kepatuhan K3.',
        icon_class: 'fa-solid fa-id-card-clip',
        icon_color_class: 'text-emerald-400',
        gradient_class: 'from-navy-800 to-slate-800',
        sort_order: 4,
      },
      {
        title: 'Pemantauan Lingkungan & Limbah B3',
        category: 'inspeksi',
        category_label: 'Inspeksi & Audit',
        schedule: 'Berkala Triwulan',
        summary:
          'Pengukuran kualitas udara ambien, kebisingan area kerja, serta pengelolaan penyimpanan sementara limbah B3 sesuai baku mutu lingkungan.',
        detail:
          'Bekerja sama dengan laboratorium lingkungan terakreditasi untuk memantau tingkat kebisingan, pencahayaan, kualitas air, dan pencatatan neraca limbah B3 secara tertib.',
        icon_class: 'fa-solid fa-leaf',
        icon_color_class: 'text-emerald-400',
        gradient_class: 'from-teal-900 to-navy-900',
        sort_order: 5,
      },
      {
        title: 'Pemeriksaan Kesehatan & Fit to Work',
        category: 'harian',
        category_label: 'Rutin Harian',
        schedule: 'Harian & Tahunan',
        summary:
          'Pengecekan tekanan darah harian bagi pekerja berisiko tinggi (ketinggian/ruang terbatas) serta Medical Check-Up (MCU) berkala tahunan.',
        detail:
          'Memastikan setiap pekerja dalam kondisi prima secara fisik dan mental sebelum menjalankan pekerjaan kritis melalui pemeriksaan kesehatan harian di klinik yang bekerja sama dengan perusahaan.',
        icon_class: 'fa-solid fa-heart-pulse',
        icon_color_class: 'text-rose-400',
        gradient_class: 'from-navy-900 to-emerald-900',
        sort_order: 6,
      },
    ];

    for (const item of defaultActivities) {
      run(
        `INSERT INTO activities
          (title, category, category_label, schedule, summary, detail, icon_class, icon_color_class, gradient_class, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.title,
          item.category,
          item.category_label,
          item.schedule,
          item.summary,
          item.detail,
          item.icon_class,
          item.icon_color_class,
          item.gradient_class,
          item.sort_order,
        ]
      );
    }
  }

  // 4. Seed Direktori Dokumen Induk & SOP SMK3
  const docCount = get('SELECT COUNT(*) AS total FROM smk3_documents');
  if (!docCount || Number(docCount.total) === 0) {
    const defaultDocs = [
      {
        title: 'Manual Sistem Manajemen K3 (SMK3)',
        doc_code: 'DOC-HSE-001',
        file_type: 'PDF',
        file_size_label: '2.4 MB',
        original_filename: 'Manual_SMK3_PUTERAKO.pdf',
      },
      {
        title: 'Formulir HIRADC & Job Safety Analysis (JSA)',
        doc_code: 'FRM-HSE-012',
        file_type: 'XLSX',
        file_size_label: '840 KB',
        original_filename: 'HIRADC_JSA_PT_Puterako_Inti_Buana.xlsx',
      },
      {
        title: 'SOP Izin Kerja Berbahaya (Permit to Work)',
        doc_code: 'SOP-HSE-008',
        file_type: 'PDF',
        file_size_label: '1.1 MB',
        original_filename: 'SOP_Permit_To_Work.pdf',
      },
      {
        title: 'Prosedur Tanggap Darurat & Evakuasi',
        doc_code: 'SOP-HSE-015',
        file_type: 'PDF',
        file_size_label: '1.8 MB',
        original_filename: '11. Rencana tanggap darurat dan pertolongan pertama (1).pdf',
      },
    ];

    for (const doc of defaultDocs) {
      run(
        `INSERT INTO smk3_documents (title, doc_code, file_type, file_size_label, original_filename, stored_filename, mime_type)
         VALUES (?, ?, ?, ?, ?, NULL, NULL)`,
        [doc.title, doc.doc_code, doc.file_type, doc.file_size_label, doc.original_filename]
      );
    }
  }

  // 5. Seed contoh laporan awal (persis seperti contoh di frontend lu)
  const reportCount = get('SELECT COUNT(*) AS total FROM reports');
  if (!reportCount || Number(reportCount.total) === 0) {
    const defaultReports = [
      {
        tanggal: '2026-12-12',
        pelapor: 'Ir. Hendra Wijaya',
        departemen: 'HSE & K3',
        jenis: 'Laporan Inspeksi K3',
        lokasi: 'Area Produksi Line A',
        risiko: 'Rendah',
        status: 'Closed',
        deskripsi:
          'Inspeksi rutin kelayakan APAR dan jalur evakuasi. Seluruh unit dalam kondisi siap pakai dan tersegel baik.',
        catatan_tindak_lanjut: 'Tidak ada temuan kritis. Dijadwalkan inspeksi ulang bulan depan.',
        original_filename: 'Checklist_Inspeksi_LineA.pdf',
      },
      {
        tanggal: '2026-12-13',
        pelapor: 'Rina Kusuma',
        departemen: 'Engineering & Maintenance',
        jenis: 'Laporan Hazard (Unsafe Act/Condition)',
        lokasi: 'Gardu Panel Listrik Utama',
        risiko: 'Tinggi',
        status: 'In Progress',
        deskripsi:
          'Ditemukan penutup kabel panel yang sedikit terbuka. Telah dipasang barikade sementara dan dijadwalkan perbaikan segera.',
        catatan_tindak_lanjut: 'Tim teknisi listrik sedang proses penggantian penutup panel.',
        original_filename: 'Foto_Temuan_Panel_Listrik.jpg',
      },
      {
        tanggal: '2026-12-14',
        pelapor: 'Ahmad Fauzi',
        departemen: 'Operasional & Produksi',
        jenis: 'Daftar Hadir Toolbox Meeting',
        lokasi: 'Gudang Logistik Timur',
        risiko: 'Sedang',
        status: 'Open',
        deskripsi:
          'P5M pagi membahas prosedur pengoperasian forklift dan kewajiban rompi reflektif bagi seluruh operator.',
        catatan_tindak_lanjut: '',
        original_filename: 'Absensi_TBM_14Des2026.xlsx',
      },
    ];

    for (const r of defaultReports) {
      run(
        `INSERT INTO reports
          (tanggal, pelapor, departemen, jenis, lokasi, risiko, status, deskripsi, catatan_tindak_lanjut, original_filename, stored_filename, mime_type, file_size_bytes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 0)`,
        [
          r.tanggal,
          r.pelapor,
          r.departemen,
          r.jenis,
          r.lokasi,
          r.risiko,
          r.status,
          r.deskripsi,
          r.catatan_tindak_lanjut,
          r.original_filename,
        ]
      );
    }
  }

  // 6. Seed contoh Permit to Work (PTW)
  const ptwCount = get('SELECT COUNT(*) AS total FROM permits');
  if (!ptwCount || Number(ptwCount.total) === 0) {
    run(
      `INSERT INTO permits
        (permit_code, work_type, applicant_name, department, location, work_description, start_datetime, end_datetime, checklist_json, status, review_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', '')`,
      [
        'PTW-2026-0001',
        'Bekerja di Ketinggian',
        'Budi Santoso',
        'Engineering & Maintenance',
        'Atap Gudang Logistik Barat',
        'Pemasangan lampu penerangan area gudang pada ketinggian 6 meter.',
        '2026-12-26T08:00',
        '2026-12-26T16:00',
        JSON.stringify([
          'Full Body Harness sudah diperiksa & layak pakai',
          'Area bawah sudah dipasang barikade pengaman',
          'Pekerja memiliki sertifikat bekerja di ketinggian',
        ]),
      ]
    );
  }

  // 7. Seed contoh Monitoring Sertifikat, SIO, MCU & APAR
  const compCount = get('SELECT COUNT(*) AS total FROM compliance_items');
  if (!compCount || Number(compCount.total) === 0) {
    const sampleItems = [
      {
        category: 'Sertifikat K3',
        name: 'Sertifikat K3 Bekerja di Ketinggian (TKBT 2)',
        code_ref: 'SRT-TKBT-014',
        owner_or_location: 'Budi Santoso (Engineering)',
        issued_date: '2024-01-15',
        expiry_date: '2027-01-15',
        notes: 'Segera jadwalkan perpanjangan H-30.',
      },
      {
        category: 'APAR',
        name: 'APAR Powder 6 Kg #04',
        code_ref: 'APAR-GA-004',
        owner_or_location: 'Gardu Panel Listrik Utama',
        issued_date: '2025-12-20',
        expiry_date: '2026-12-20',
        notes: 'Perlu refill & uji tekanan ulang.',
      },
      {
        category: 'SIO / Lisensi',
        name: 'SIO Operator Forklift Kelas II',
        code_ref: 'SIO-FL-009',
        owner_or_location: 'Ahmad Fauzi (Logistik)',
        issued_date: '2023-06-01',
        expiry_date: '2028-06-01',
        notes: 'Status aktif.',
      },
      {
        category: 'MCU Pekerja',
        name: 'Medical Check-Up Tahunan Tim Teknis',
        code_ref: 'MCU-2026-ENG',
        owner_or_location: 'Divisi Engineering & Maintenance',
        issued_date: '2025-02-01',
        expiry_date: '2027-01-20',
        notes: 'Koordinasi dengan klinik rekanan.',
      },
    ];
    for (const item of sampleItems) {
      run(
        `INSERT INTO compliance_items (category, name, code_ref, owner_or_location, issued_date, expiry_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          item.category,
          item.name,
          item.code_ref,
          item.owner_or_location,
          item.issued_date,
          item.expiry_date,
          item.notes,
        ]
      );
    }
  }
}

module.exports = { seedDatabase };
