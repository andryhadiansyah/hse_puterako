const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { env } = require('./src/config/env');
const { initDatabase } = require('./src/db/database');
const { seedDatabase } = require('./src/db/seed');
const { requireSuperAdmin } = require('./src/middleware/auth');
const { notFoundHandler, errorHandler } = require('./src/middleware/errorHandler');

const authRoutes = require('./src/routes/auth.routes');
const kpiRoutes = require('./src/routes/kpi.routes');
const reportsRoutes = require('./src/routes/reports.routes');
const documentsRoutes = require('./src/routes/documents.routes');
const activitiesRoutes = require('./src/routes/activities.routes');
const chatRoutes = require('./src/routes/chat.routes');
const permitsRoutes = require('./src/routes/permits.routes');
const complianceRoutes = require('./src/routes/compliance.routes');
const tbmRoutes = require('./src/routes/tbm.routes');

function createApp() {
  const app = express();

  // Security headers (CSP disesuaikan agar Tailwind CDN, Google Fonts & Font Awesome jalan mulus)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
            'https://cdnjs.cloudflare.com',
          ],
          fontSrc: [
            "'self'",
            'https://fonts.gstatic.com',
            'https://cdnjs.cloudflare.com',
            'data:',
          ],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://api.qrserver.com'],
          frameSrc: ["'self'"],
          connectSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // CORS
  const corsOrigins =
    env.corsOrigin === '*'
      ? '*'
      : env.corsOrigin.split(',').map((origin) => origin.trim());
  app.use(cors({ origin: corsOrigins }));

  // Parser JSON & Form URL-encoded
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'HSE PT PUTERAKO INTI BUANA API',
      status: 'running',
      timestamp: new Date().toISOString(),
    });
  });

  // Daftarkan semua route REST API
  app.use('/api/auth', authRoutes);
  app.use('/api/kpi', kpiRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/activities', activitiesRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/permits', permitsRoutes);
  app.use('/api/compliance', complianceRoutes);
  app.use('/api/tbm', tbmRoutes);

  // Backup database SQLite (khusus Super Admin)
  app.get('/api/admin/backup', requireSuperAdmin, (_req, res) => {
    if (!fs.existsSync(env.dbPath)) {
      return res.status(404).json({
        success: false,
        message: 'File database belum tersedia.',
      });
    }
    const stamp = new Date().toISOString().slice(0, 10);
    res.download(env.dbPath, `Backup_HSE_PUTERAKO_${stamp}.db`);
  });

  // Handler 404 khusus endpoint /api/*
  app.use('/api', notFoundHandler);

  // Sajikan file frontend statis dari folder public/
  const publicDir = path.join(env.rootDir, 'public');
  app.use(express.static(publicDir));

  // Halaman Dashboard Admin HSE terpisah
  app.get(['/admin', '/admin/'], (_req, res) => {
    res.sendFile(path.join(publicDir, 'admin.html'));
  });

  // Fallback ke index.html untuk halaman web biasa
  app.get('*', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  // Handler error terpusat
  app.use(errorHandler);

  return app;
}

async function startServer() {
  try {
    await initDatabase();
    await seedDatabase();

    const app = createApp();
    app.listen(env.port, () => {
      console.log('=====================================================');
      console.log('  Portal HSE PT PUTERAKO INTI BUANA');
      console.log(`  Server aktif di : http://localhost:${env.port}`);
      console.log(`  Health check    : http://localhost:${env.port}/api/health`);
      console.log(`  Database SQLite : ${env.dbPath}`);
      console.log('=====================================================');
      if (
        !env.isProduction &&
        env.jwtSecret === 'dev-only-hse-puterako-secret-change-this-in-production-env'
      ) {
        console.log('  [INFO] Salin .env.example ke .env untuk mengatur JWT_SECRET & akun admin.');
      }
    });
  } catch (err) {
    console.error('❌ Gagal menjalankan server:', err);
    process.exit(1);
  }
}

startServer();
