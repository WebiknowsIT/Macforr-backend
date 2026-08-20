const XLSX = require('xlsx');

function toAmount(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const normalized = String(value).replace(/[,₹\s]/g, '').replace(/^\((.*)\)$/, '-$1');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function normalizeLabel(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isAmountHeader(value) {
  const label = normalizeLabel(value);
  return label.includes('amount') || label.includes('rs') || label.includes('inr') || label === 'value';
}

function isParticularHeader(value) {
  const label = normalizeLabel(value);
  return (
    label.includes('particular') ||
    label.includes('description') ||
    label === 'item' ||
    label.includes('account')
  );
}

function highlightFor(label) {
  const normalized = normalizeLabel(label);
  if (normalized.includes('net profit') || normalized === 'pat' || normalized.includes('profit after tax')) {
    return 'net_profit';
  }
  return null;
}

function parseFinancialSpreadsheet(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) return null;

    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
    if (!matrix.length) return null;

    let headerIndex = matrix.findIndex(
      (row) => Array.isArray(row) && row.some(isParticularHeader) && row.some(isAmountHeader)
    );
    if (headerIndex === -1) {
      headerIndex = matrix.findIndex((row) => Array.isArray(row) && row.filter(Boolean).length >= 2);
    }
    if (headerIndex === -1) return null;

    const header = matrix[headerIndex];
    let particularIdx = header.findIndex(isParticularHeader);
    let amountIdx = header.findIndex(isAmountHeader);
    if (particularIdx === -1) particularIdx = 0;
    if (amountIdx === -1) amountIdx = header.length > 1 ? 1 : 0;

    const rows = [];
    for (const row of matrix.slice(headerIndex + 1)) {
      if (!Array.isArray(row)) continue;
      const particular = String(row[particularIdx] || '').trim();
      const amount = toAmount(row[amountIdx]);
      if (!particular || amount === null) continue;
      rows.push({
        particular,
        amount,
        highlight: highlightFor(particular),
      });
    }

    if (!rows.length) return null;

    const netProfit = rows.find((row) => row.highlight === 'net_profit')?.amount ?? null;
    const basicEps = rows.find((row) => normalizeLabel(row.particular).includes('basic eps'))?.amount ?? null;
    const dilutedEps = rows.find((row) => normalizeLabel(row.particular).includes('diluted eps'))?.amount ?? null;

    return {
      parseable: true,
      currency: 'INR',
      standard: 'Ind AS',
      columns: ['PARTICULARS', 'AMOUNT (₹)'],
      rows,
      metrics: {
        netProfit,
        basicEps,
        dilutedEps,
      },
    };
  } catch {
    return null;
  }
}

module.exports = {
  parseFinancialSpreadsheet,
};
