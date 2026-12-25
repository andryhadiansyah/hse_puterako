const { initDatabase } = require('./database');
const { seedDatabase } = require('./seed');

(async () => {
  try {
    await initDatabase();
    await seedDatabase();
    console.log('✅ Seed database HSE PT PUTERAKO selesai.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Gagal menjalankan seed database:', err);
    process.exit(1);
  }
})();
