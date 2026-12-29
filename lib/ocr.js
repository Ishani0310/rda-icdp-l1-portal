const os = require('os');
const { createWorker } = require('tesseract.js');
const engData = require('@tesseract.js-data/eng');
const { PDFParse } = require('pdf-parse');
const L1Schema = require('../public/l1-schema');

let workerPromise = null;
let ocrQueue = Promise.resolve();

async function getOcrWorker() {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, {
      langPath: engData.langPath,
      cachePath: os.tmpdir(),
      gzip: true,
      logger: () => {}
    }).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

function runSerializedOcr(task) {
  const next = ocrQueue.then(task, task);
  ocrQueue = next.catch(() => {});
  return next;
}

async function recognizeImageBuffer(buffer) {
  return runSerializedOcr(async () => {
    const worker = await getOcrWorker();
    const res = await worker.recognize(buffer);
    return String((res && res.data && res.data.text) || '');
  });
}

async function extractTextFromDataUri(fileData, mimeType) {
  const raw = String(fileData || '');
  const commaIdx = raw.indexOf(',');
  if (commaIdx === -1) {
    return { text: '', method: 'none', pageCount: 0 };
  }
  const b64 = raw.slice(commaIdx + 1);
  const buffer = Buffer.from(b64, 'base64');
  if (!buffer || buffer.length === 0) {
    return { text: '', method: 'none', pageCount: 0 };
  }

  const cleanMime = String(mimeType || '').toLowerCase();
  if (cleanMime === 'application/pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      const textRes = await parser.getText({ first: 6 });
      const text = String((textRes && textRes.text) || '').trim();
      const pageCount = Number((textRes && textRes.total) || 1);
      if (text.replace(/\s+/g, '').length >= 30) {
        return { text, method: 'pdf-text', pageCount };
      }

      // Scanned PDF fallback: render first 3 pages and run Tesseract OCR
      const shots = await parser.getScreenshot({
        first: 3,
        scale: 1.8,
        imageBuffer: true,
        imageDataUrl: false
      });
      const pages = (shots && Array.isArray(shots.pages) ? shots.pages : []).filter((p) => p && p.data);
      const ocrParts = [];
      for (const p of pages) {
        const pageText = await recognizeImageBuffer(Buffer.from(p.data));
        if (pageText.trim()) ocrParts.push(pageText.trim());
      }
      return {
        text: ocrParts.join('\n\n'),
        method: 'pdf-ocr',
        pageCount: pages.length || pageCount
      };
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (cleanMime.startsWith('image/')) {
    const text = await recognizeImageBuffer(buffer);
    return { text: text.trim(), method: 'image-ocr', pageCount: 1 };
  }

  return { text: '', method: 'none', pageCount: 0 };
}

const MONTH_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

function parseAnyDateToIso(snippet) {
  const s = String(snippet || '').trim();
  if (!s) return '';

  const numMatch = s.match(/\b(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})\b/);
  if (numMatch) {
    const iso = L1Schema.normalizeDateInput(numMatch[1]);
    if (iso) return iso;
  }

  // "15 August 2027" or "15th Aug, 2027"
  let m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9}),?\s+(\d{4})\b/i);
  if (m) {
    const mo = MONTH_MAP[m[2].toLowerCase()];
    if (mo) {
      const iso = L1Schema.normalizeDateInput(`${m[3]}-${String(mo).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`);
      if (iso) return iso;
    }
  }

  // "August 15, 2027"
  m = s.match(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
  if (m) {
    const mo = MONTH_MAP[m[1].toLowerCase()];
    if (mo) {
      const iso = L1Schema.normalizeDateInput(`${m[3]}-${String(mo).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}`);
      if (iso) return iso;
    }
  }

  return '';
}

function parseAmountNumber(rawNum, suffix = '') {
  const clean = String(rawNum || '').replace(/,/g, '').trim();
  const n = Number(clean);
  if (!Number.isFinite(n) || n <= 0) return null;
  const suf = String(suffix || '').toLowerCase();
  const val = suf === 'mn' || suf === 'million' ? n * 1000000 : n;
  return Math.abs(val) < 1e12 ? Math.round(val * 100) / 100 : val;
}

function parseAmountInMn(rawNum, suffix = '', alreadyInMn = false) {
  const clean = String(rawNum || '').replace(/,/g, '').trim();
  const n = Number(clean);
  if (!Number.isFinite(n) || n <= 0) return null;
  const suf = String(suffix || '').toLowerCase();
  if (alreadyInMn || suf === 'mn' || suf === 'million') {
    return Math.abs(n) < 1e12 ? Math.round(n * 100) / 100 : n;
  }
  if (n >= 100000) {
    const scaled = n / 1000000;
    return Math.abs(scaled) < 1e12 ? Math.round(scaled * 100) / 100 : scaled;
  }
  return Math.abs(n) < 1e12 ? Math.round(n * 100) / 100 : n;
}

function findDateNearKeywords(lines, keywords = []) {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (keywords.some((re) => re.test(line))) {
      const windowText = `${line} ${lines[i + 1] || ''}`;
      const iso = parseAnyDateToIso(windowText);
      if (iso) return iso;
    }
  }
  return '';
}

function sanitizeAmountSearchText(raw) {
  return String(raw || '')
    // Strip L1 table row prefixes ("Row 33", "Row 71")
    .replace(/\bRow\s+\d+\b/gi, ' ')
    // Strip clause/code tags like FIN 3.1, FIN 3.2, EXP 4.1, CON 02
    .replace(/\b(?:FIN|EXP|CON|ELIG|QUAL|EQP|PER)\s*-?\s*\d+(?:\.\d+)?[a-z]?\b/gi, ' ')
    // Strip leading section numbering headings ("1. Bidder Information", "6. Bid Price Evaluation")
    .replace(/^\s*\d{1,2}\.\s+(?=[A-Za-z])/g, ' ')
    // Strip "Sub total 1" / "Sub-total 2"
    .replace(/\bSub\s*-?\s*total\s*\d+\b/gi, ' ')
    // Strip formatted dates, percentages, durations, and standalone 4-digit years
    .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*%/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:days?|months?|years?)\b/gi, ' ')
    .replace(/\b(?:19|20)\d{2}\b/g, ' ');
}

function extractValidAmountFromText(text, inMn = false, preferLast = false, inheritedInMn = false) {
  const raw = String(text || '');
  if (!raw.trim()) return null;
  const clean = sanitizeAmountSearchText(raw);
  const alreadyInMn = inheritedInMn || /\(\s*Rs\.?\s*Mn\s*\)|\bRs\.?\s*Mn\b/i.test(raw);
  const re = /(?:(LKR|Rs\.?|Rupees)\s*)?([0-9]{1,3}(?:,[0-9]{3})+(?:\.\d{1,2})?|[0-9]{4,}(?:\.\d{1,2})?|[0-9]+(?:\.\d{1,2})?)(?:\s*(?:Rs\.?\s*)?(Mn|Million)\b)?/gi;

  const candidates = [];
  let m;
  while ((m = re.exec(clean)) !== null) {
    const [, prefix, numPart, sufPart] = m;
    const nVal = Number(String(numPart).replace(/,/g, ''));
    if (!Number.isFinite(nVal) || nVal <= 0) continue;

    // Ignore bare small index/heading numbers unless marked with currency/Mn/commas
    const hasCurrencySignal = Boolean(prefix || sufPart || alreadyInMn || /,/.test(numPart));
    if (!hasCurrencySignal && nVal < 100) continue;

    const parsed = inMn
      ? parseAmountInMn(numPart, sufPart, alreadyInMn)
      : parseAmountNumber(numPart, sufPart);
    if (parsed !== null) candidates.push(parsed);
  }

  if (!candidates.length) return null;
  return preferLast ? candidates[candidates.length - 1] : candidates[0];
}

function findAmountNearKeywords(lines, keywords = [], inMn = false) {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!keywords.some((re) => re.test(line))) continue;
    // Skip standalone section headings like "6. Bid Price Evaluation"
    if (/^\s*\d{1,2}\.\s+[A-Za-z][^0-9]*$/i.test(line)) continue;

    const isTableRow = /\bRow\s+\d+\b/i.test(line);
    const sameLineHit = extractValidAmountFromText(line, inMn, isTableRow, false);
    if (sameLineHit !== null) return sameLineHit;

    // Do not bleed into the next row when the next line starts a new Row/Section
    const nextLine = lines[i + 1] || '';
    if (!nextLine) continue;
    if (/^(?:\s*Row\s+\d+\b|\s*\d{1,2}\.\s+[A-Z])/.test(nextLine)) continue;

    const lineHadMnUnit = /\(\s*Rs\.?\s*Mn\s*\)|\bRs\.?\s*Mn\b/i.test(line);
    const nextLineHit = extractValidAmountFromText(nextLine, inMn, true, lineHadMnUnit);
    if (nextLineHit !== null) return nextLineHit;
  }
  return null;
}

const KNOWN_BANKS = [
  'Bank of Ceylon',
  "People's Bank",
  'Peoples Bank',
  'Commercial Bank',
  'Hatton National Bank',
  'HNB',
  'Sampath Bank',
  'National Development Bank',
  'NDB Bank',
  'DFCC Bank',
  'Seylan Bank',
  'Nations Trust Bank',
  'National Savings Bank',
  'Pan Asia Bank',
  'Union Bank',
  'Amana Bank',
  'Cargills Bank',
  'Standard Chartered',
  'HSBC'
];

function extractL1FieldsFromText(rawText, category = 'Other') {
  const text = String(rawText || '');
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const fullNorm = lines.join('\n');
  const extracted = {};

  const isCidaDoc = category === 'CIDA Certificate' || /cida|ictad|construction industry development/i.test(text);
  const isBidSecDoc = category === 'Bid Security' || /bid security|bank guarantee|guarantee no/i.test(text);
  const isFinDoc = category === 'Audited Financial Reports' || /audited|financial\s*(?:statement|situation)|balance sheet|turnover|total\s*assets|net\s*worth|current\s*(?:assets|liabilities)/i.test(text);
  const isBidDoc = category === 'Form of Bid / POA' || category === 'Priced BOQ' || /form of bid|letter of bid|bill of quantities|bid price/i.test(text);

  // 1. CIDA Reg No.
  const cidaMatch =
    fullNorm.match(/(?:CIDA|ICTAD)\s*(?:Reg(?:istration)?\.?\s*(?:No\.?|Number)?|Registration|No\.?)[:\-\s#]*([A-Z]{0,3}-?\d{3,6})/i) ||
    fullNorm.match(/\bReg(?:istration)?\.?\s*No\.?[:\-\s#]*([C]-?\d{3,6})\b/i);
  if (cidaMatch) {
    extracted.cidaRegNo = cidaMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // 2. Grade
  const gradeMatch = fullNorm.match(/(?:CIDA\s*)?(?:Grade|Grading)\s*[:\-\s]*((?:CS\s*[12]|C\s*-?\s*[1-9]|EM\s*-?\s*[1-5]|SP\s*-?\s*[1-5]))\b/i);
  if (gradeMatch) {
    extracted.grade = gradeMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // 3. Specialty
  const specMatch = fullNorm.match(/(?:Specialty|Field\s*of\s*Specialization|Category\s*of\s*Registration)\s*[:\-]\s*([A-Za-z &/,]{3,40})/i);
  if (specMatch) {
    extracted.specialty = specMatch[1].trim();
  } else if (isCidaDoc) {
    const knownSpec = fullNorm.match(/\b(Highways?|Bridges?|Buildings?|Water\s+Supply|Roads?)\b/i);
    if (knownSpec) extracted.specialty = knownSpec[1];
  }

  // 4. VAT No.
  const vatMatch = fullNorm.match(/\bVAT\s*(?:Reg(?:istration)?\.?\s*)?(?:No\.?|Number)?\s*[:\-]\s*([0-9]{9}(?:-\d{4})?)/i);
  if (vatMatch) {
    extracted.vatNo = vatMatch[1];
  }

  // 5. CIDA Expiry Date
  if (isCidaDoc) {
    const cidaExp = findDateNearKeywords(lines, [
      /cida.*(?:expir|valid)/i,
      /(?:expir(?:y|es|ation)|valid\s*(?:up\s*to|until|through|till))/i
    ]);
    if (cidaExp) extracted.cidaExpiryDate = cidaExp;
  }

  // 6. Bid Security Bank, Amount & Validity Date
  if (isBidSecDoc) {
    for (const bank of KNOWN_BANKS) {
      if (new RegExp(`\\b${bank.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(fullNorm)) {
        extracted.bidSecurityBank = bank;
        break;
      }
    }
    if (!extracted.bidSecurityBank) {
      const bankLine = fullNorm.match(/(?:Issuing\s+Bank|Guarantor|Bank\s*Name)\s*[:\-]\s*([A-Za-z0-9 '&.,-]{3,50})/i);
      if (bankLine) extracted.bidSecurityBank = bankLine[1].trim();
    }

    const secAmt = findAmountNearKeywords(
      lines,
      [/bid\s*security\s*(?:amount|sum|value)/i, /(?:guarantee|security)\s*(?:amount|sum|for)/i, /\b(?:amount|sum\s+of)\b.*(?:lkr|rs\.?)/i, /\b(?:lkr|rs\.?)\s*[0-9,]{5,}/i],
      false
    );
    if (secAmt !== null) extracted.bidSecurityAmount = secAmt;

    const secDate = findDateNearKeywords(lines, [
      /(?:bid\s*security|guarantee).*(?:valid|expir)/i,
      /(?:remain\s*valid|valid\s*(?:up\s*to|until|till)|expir(?:y|es|ing)\s*(?:date|on))/i
    ]);
    if (secDate) extracted.bidSecurityValidity = secDate;
  }

  // 7. Bid Validity Date & Bid Price
  if (isBidDoc || !isBidSecDoc) {
    const bidValDate = findDateNearKeywords(lines, [
      /bid\s*validity/i,
      /bids?\s*(?:shall\s*remain\s*)?valid\s*(?:until|up\s*to|till)/i
    ]);
    if (bidValDate) extracted.bidValidityPeriod = bidValDate;
  }

  if (isBidDoc) {
    const bidAmt = findAmountNearKeywords(
      lines,
      [
        /(?:total\s*bid\s*(?:price|amount)|bid\s*price|tender\s*sum|contract\s*sum|grand\s*total|carried\s*to\s*form\s*of\s*bid)/i
      ],
      false
    );
    if (bidAmt !== null) extracted.readOutBidPrice = bidAmt;
  }

  // 8. Audited Financial Reports
  if (isFinDoc) {
    const turnover = findAmountNearKeywords(lines, [/(?:average\s*)?(?:annual\s*)?(?:construction\s*)?turn\s*over/i], true);
    if (turnover !== null) extracted.avgAnnualTurnover = turnover;

    const assets = findAmountNearKeywords(lines, [/total\s*assets/i], true);
    if (assets !== null) extracted.totalAssets = assets;

    const liab = findAmountNearKeywords(lines, [/total\s*liabilities/i], true);
    if (liab !== null) extracted.totalLiabilities = liab;

    const netWorth = findAmountNearKeywords(lines, [/(?:average\s*)?net\s*worth/i], true);
    if (netWorth !== null) extracted.avgNetWorth = netWorth;

    const currAssets = findAmountNearKeywords(lines, [/current\s*assets/i], false);
    if (currAssets !== null) extracted.currentAssets2025 = currAssets;

    const currLiab = findAmountNearKeywords(lines, [/current\s*liabilities/i], false);
    if (currLiab !== null) extracted.currentLiabilities2025 = currLiab;
  }

  return extracted;
}

const FIELD_MAP = new Map();
for (const sec of L1Schema.SECTIONS) {
  for (const f of sec.fields) {
    FIELD_MAP.set(f.key, f);
  }
}

function formatFieldVal(field, val) {
  if (val === null || val === undefined || val === '') return '—';
  if (field.type === 'number') {
    const n = L1Schema.toNum(val);
    if (n === null) return String(val);
    return `${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${field.unit ? ` ${field.unit}` : ''}`;
  }
  if (field.type === 'date') {
    return L1Schema.formatDateDMY(val) || String(val);
  }
  return String(val);
}

function valuesMatch(field, docVal, formVal) {
  if (formVal === null || formVal === undefined || String(formVal).trim() === '') return false;
  if (field.type === 'number') {
    const a = L1Schema.toNum(docVal);
    const b = L1Schema.toNum(formVal);
    if (a === null || b === null) return false;
    return a === b || Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 1e-12);
  }
  if (field.type === 'date') {
    const a = L1Schema.normalizeDateInput(docVal);
    const b = L1Schema.normalizeDateInput(formVal);
    return Boolean(a && b && a === b);
  }
  if (field.key === 'cidaRegNo' || field.key === 'grade') {
    const norm = (s) => String(s || '').toLowerCase().replace(/[\s-]+/g, '');
    return norm(docVal) === norm(formVal);
  }
  return String(docVal || '').trim().toLowerCase() === String(formVal || '').trim().toLowerCase();
}

function compareExtractedFields(extracted = {}, contractor = {}, contract = {}, options = {}) {
  const cfg = contract || L1Schema.DEFAULT_CONFIG;
  const form = contractor || {};
  const comparisons = [];
  let matches = 0;
  let mismatches = 0;
  let warnings = 0;
  let fillable = 0;

  for (const [fieldKey, docVal] of Object.entries(extracted)) {
    const field = FIELD_MAP.get(fieldKey);
    if (!field) continue;
    const formVal = form[fieldKey];
    const hasFormVal = formVal !== null && formVal !== undefined && String(formVal).trim() !== '';

    const docDisplay = formatFieldVal(field, docVal);
    const formDisplay = formatFieldVal(field, formVal);
    const reqDisplay = L1Schema.getFieldRequirementDisplay(field, cfg) || '—';

    const evalStatus = L1Schema.evaluateFieldStatus(field, docVal, cfg);
    const dateAlert = field.type === 'date' ? L1Schema.getValidityDateAlert(field, docVal, cfg, options) : null;

    let status = 'info';
    let statusLabel = 'Detected';
    let message = '';

    if (dateAlert && dateAlert.severity === 'fail') {
      status = 'below_req';
      statusLabel = dateAlert.shortBadge;
      message = dateAlert.message;
      warnings += 1;
      if (!hasFormVal) fillable += 1;
    } else if (evalStatus === 'fail') {
      status = 'below_req';
      statusLabel = 'Below Req';
      message = `Document value (${docDisplay}) is below Contract Requirement (${reqDisplay}).`;
      warnings += 1;
      if (!hasFormVal) fillable += 1;
    } else if (dateAlert && dateAlert.severity === 'warn') {
      status = 'below_req';
      statusLabel = dateAlert.shortBadge;
      message = dateAlert.message;
      warnings += 1;
      if (!hasFormVal) fillable += 1;
    } else if (!hasFormVal) {
      status = 'form_empty';
      statusLabel = 'Not in Form';
      message = 'Found in document, not yet entered in Contractor Form.';
      fillable += 1;
    } else if (valuesMatch(field, docVal, formVal)) {
      status = 'match';
      statusLabel = evalStatus === 'pass' ? 'Matches & Meets Req' : 'Matches Form';
      message = 'Document matches Contractor Form.';
      matches += 1;
    } else {
      status = 'mismatch';
      statusLabel = 'Mismatch';
      message = `Document (${docDisplay}) differs from Form (${formDisplay}).`;
      mismatches += 1;
    }

    comparisons.push({
      fieldKey,
      row: field.row || null,
      label: field.label,
      docValueRaw: docVal,
      docDisplay,
      formDisplay,
      reqDisplay,
      status,
      statusLabel,
      message,
      canFill: !hasFormVal || status === 'mismatch'
    });
  }

  return {
    comparisons,
    summary: {
      totalFound: comparisons.length,
      matches,
      mismatches,
      warnings,
      fillable
    }
  };
}

async function analyzeAndCompareDocument({ fileData, mimeType, category, contractor, contract, options = {} }) {
  const { text, method, pageCount } = await extractTextFromDataUri(fileData, mimeType);
  const extracted = extractL1FieldsFromText(text, category);
  const compared = compareExtractedFields(extracted, contractor, contract, options);
  return {
    analyzedAt: new Date().toISOString(),
    method,
    pageCount,
    rawTextSnippet: String(text || '').trim().slice(0, 1200),
    extracted,
    ...compared
  };
}

module.exports = {
  extractTextFromDataUri,
  extractL1FieldsFromText,
  compareExtractedFields,
  analyzeAndCompareDocument
};
