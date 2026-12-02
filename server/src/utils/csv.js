// Safe CSV building: every cell is quoted, quotes are doubled, and cells that would be
// treated as a formula by Excel/Sheets (start with = + - @ tab or CR) get a leading apostrophe.
export function csvCell(value) {
  if (value === null || value === undefined) return '""';
  let text = typeof value === 'string' ? value : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const csvRow = (cells) => cells.map(csvCell).join(',');
