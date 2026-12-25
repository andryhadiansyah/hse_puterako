/**
 * Sinkronisasi otomatis folder public/ -> docs/ untuk GitHub Pages.
 * Menjalankan ulang transform path absolut menjadi relatif (./)
 * tanpa menimpa adapter statis docs/js/api.js.
 *
 * Cara pakai: npm.cmd run sync:pages
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DOCS_DIR = path.join(ROOT, 'docs');

function copyDir(src, dest, skipFiles = []) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (skipFiles.includes(entry.name)) continue;
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, skipFiles);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function rewriteHtml(filePath, isAdmin) {
  let html = fs.readFileSync(filePath, 'utf8');
  html = html
    .replaceAll('href="/assets/', 'href="./assets/')
    .replaceAll('src="/assets/', 'src="./assets/')
    .replaceAll('href="/css/', 'href="./css/')
    .replaceAll('src="/js/', 'src="./js/')
    .replaceAll('href="/manifest.json"', 'href="./manifest.json"')
    .replaceAll('href="/admin"', 'href="./admin.html"')
    .replaceAll('href="/"', 'href="./index.html"')
    .replaceAll('href="/api/reports/export/csv"', 'href="#export-csv-local"');

  if (isAdmin && !html.includes('Mode GitHub Pages')) {
    const hint =
      '<p class="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-center">Mode GitHub Pages (data tersimpan di browser ini) • Demo: <strong>admin</strong> / <strong>AdminHSE2026!</strong></p>\n                ';
    html = html.replace('<button id="login-submit-btn"', hint + '<button id="login-submit-btn"');
  }

  fs.writeFileSync(filePath, html, 'utf8');
}

function rewriteJs(filePath) {
  let js = fs.readFileSync(filePath, 'utf8');
  js = js
    .replaceAll('src="/assets/', 'src="./assets/')
    .replaceAll(
      'const inlineUrl = `${record.fileUrl}?inline=1`;',
      "const inlineUrl = record.fileUrl.startsWith('data:') ? record.fileUrl : `${record.fileUrl}?inline=1`;"
    )
    .replaceAll(
      'const inlineClose = `${record.closeFileUrl}?inline=1`;',
      "const inlineClose = record.closeFileUrl.startsWith('data:') ? record.closeFileUrl : `${record.closeFileUrl}?inline=1`;"
    )
    .replaceAll(
      'const es = new EventSource(window.HSEApi.getAdminChatStreamUrl());',
      'const _admUrl = window.HSEApi.getAdminChatStreamUrl(); if (!_admUrl) return; const es = new EventSource(_admUrl);'
    )
    .replaceAll(
      'const es = new EventSource(window.HSEApi.getChatStreamUrl(state.chat.roomId));',
      'const _usrUrl = window.HSEApi.getChatStreamUrl(state.chat.roomId); if (!_usrUrl) return; const es = new EventSource(_usrUrl);'
    );

  if (path.basename(filePath) === 'app.js') {
    js = js.replace(
      "    document.getElementById('print-recap-btn').addEventListener('click', () => {",
      "    document.getElementById('export-csv-btn').addEventListener('click', (e) => { if (window.HSEApi.downloadCsv) { e.preventDefault(); window.HSEApi.downloadCsv(state.reportFilters); } });\n    document.getElementById('print-recap-btn').addEventListener('click', () => {"
    );
  }
  if (path.basename(filePath) === 'admin.js') {
    js = js.replace(
      "    document.getElementById('rep-print-recap-btn').addEventListener('click', printRecapReports);",
      "    document.getElementById('rep-export-csv-btn').addEventListener('click', (e) => { if (window.HSEApi.downloadCsv) { e.preventDefault(); window.HSEApi.downloadCsv(state.reportFilters); } });\n    document.getElementById('rep-print-recap-btn').addEventListener('click', printRecapReports);"
    );
  }

  fs.writeFileSync(filePath, js, 'utf8');
}

function main() {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
  fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');

  copyDir(path.join(PUBLIC_DIR, 'css'), path.join(DOCS_DIR, 'css'));
  copyDir(path.join(PUBLIC_DIR, 'assets'), path.join(DOCS_DIR, 'assets'));
  copyDir(path.join(PUBLIC_DIR, 'js'), path.join(DOCS_DIR, 'js'), ['api.js']);

  // Manifest relatif untuk GitHub Pages
  if (fs.existsSync(path.join(PUBLIC_DIR, 'manifest.json'))) {
    const manifest = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'manifest.json'), 'utf8'));
    manifest.start_url = './';
    manifest.icons = (manifest.icons || []).map((ic) => ({
      ...ic,
      src: String(ic.src).replace(/^\//, './'),
    }));
    fs.writeFileSync(
      path.join(DOCS_DIR, 'manifest.json'),
      JSON.stringify(manifest, null, 2) + '\n',
      'utf8'
    );
  }

  fs.copyFileSync(path.join(PUBLIC_DIR, 'index.html'), path.join(DOCS_DIR, 'index.html'));
  fs.copyFileSync(path.join(PUBLIC_DIR, 'admin.html'), path.join(DOCS_DIR, 'admin.html'));
  rewriteHtml(path.join(DOCS_DIR, 'index.html'), false);
  rewriteHtml(path.join(DOCS_DIR, 'admin.html'), true);

  for (const jsName of ['app.js', 'admin.js', 'admin-modules.js']) {
    const target = path.join(DOCS_DIR, 'js', jsName);
    if (fs.existsSync(target)) rewriteJs(target);
  }

  console.log('✅ Sinkronisasi public/ -> docs/ (GitHub Pages) selesai!');
}

main();
