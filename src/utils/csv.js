/**
 * Escape nilai sel CSV dan lindungi dari formula injection Excel
 * (prefix karakter =, +, -, @ dengan tanda kutip tunggal).
 */
function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Mengubah array objek menjadi string CSV ber-BOM (UTF-8) agar rapi di Microsoft Excel.
 */
function buildCsv(columns, rows) {
  const headerLine = columns.map((col) => escapeCsvCell(col.label)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col.key])).join(',')
  );
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

module.exports = { buildCsv, escapeCsvCell };
