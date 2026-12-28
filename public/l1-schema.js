(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.L1Schema = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const DEFAULT_CONFIG = {
    project: '',
    roadTitle: '',
    contractNumber: '',
    sheetTitle: 'RESPONSIVENESS CHECK (L1)',
    requirements: {
      specialty: '',
      bidSecurityAmount: null,
      bidSecurityValidity: '',
      bidValidityPeriod: '',
      avgAnnualTurnover: null,
      specificConstructionExp: null,
      keyActivityAsphalt: null,
      keyActivityConcrete: null,
      keyActivityABC: null,
      liquidAssetAvailable: null,
      engineerEstimateWithPs: null,
      engineerEstimatePhysicalCont: null,
      engineerEstimatePriceCont: null,
      engineerEstimateProvisionalSum: null,
      engineerEstimateSubTotal1: null
    }
  };

  const CONFIG_FIELDS = [
    { key: 'contractNumber', label: 'Contract Number', type: 'text', required: true, group: 'Contract Header' },
    { key: 'project', label: 'Project Name', type: 'text', group: 'Contract Header' },
    { key: 'roadTitle', label: 'Work / Road Description', type: 'textarea', group: 'Contract Header' },
    { key: 'sheetTitle', label: 'Evaluation Sheet Title', type: 'text', group: 'Contract Header' },

    { key: 'specialty', reqKey: 'specialty', label: 'Required Specialty (Row 9)', type: 'text', group: 'L1 Requirement Benchmarks' },
    { key: 'bidSecurityAmount', reqKey: 'bidSecurityAmount', label: 'Minimum Bid Security Amount (Rs) (Row 13)', type: 'number', group: 'L1 Requirement Benchmarks' },
    { key: 'bidSecurityValidity', reqKey: 'bidSecurityValidity', label: 'Required Bid Security Validity Date (Row 14)', type: 'date', group: 'L1 Requirement Benchmarks' },
    { key: 'bidValidityPeriod', reqKey: 'bidValidityPeriod', label: 'Required Bid Validity Period Date (Row 16)', type: 'date', group: 'L1 Requirement Benchmarks' },
    { key: 'avgAnnualTurnover', reqKey: 'avgAnnualTurnover', label: 'Minimum Average Annual Construction Turnover (Rs. Mn) (Row 23)', type: 'number', group: 'L1 Requirement Benchmarks' },
    { key: 'specificConstructionExp', reqKey: 'specificConstructionExp', label: 'Minimum Specific Construction Experience (Rs. Mn) (Row 24)', type: 'number', group: 'L1 Requirement Benchmarks' },
    { key: 'keyActivityAsphalt', reqKey: 'keyActivityAsphalt', label: 'Minimum Asphalt Experience (m²/year) (Row 28)', type: 'number', group: 'L1 Requirement Benchmarks', hideWhenBridge: true },
    { key: 'keyActivityConcrete', reqKey: 'keyActivityConcrete', label: 'Minimum Concrete Experience (m³/year) (Row 29)', type: 'number', group: 'L1 Requirement Benchmarks', hideWhenBridge: true },
    { key: 'keyActivityABC', reqKey: 'keyActivityABC', label: 'Minimum ABC Experience (m³/year) (Row 30)', type: 'number', group: 'L1 Requirement Benchmarks', hideWhenBridge: true },
    { key: 'liquidAssetAvailable', reqKey: 'liquidAssetAvailable', label: 'Minimum Liquid Asset Available (Rs. Mn) (Row 43)', type: 'number', group: 'L1 Requirement Benchmarks' },

    { key: 'engineerEstimateWithPs', reqKey: 'engineerEstimateWithPs', label: "Engineer's Estimate with PS & Contingencies (Rs) (Row 71/72/76)", type: 'number', group: "Engineer's Estimate (Bid Price Comparison)" },
    { key: 'engineerEstimatePhysicalCont', reqKey: 'engineerEstimatePhysicalCont', label: "Engineer's Estimate - Physical Contingencies (Rs) (Row 77)", type: 'number', group: "Engineer's Estimate (Bid Price Comparison)" },
    { key: 'engineerEstimatePriceCont', reqKey: 'engineerEstimatePriceCont', label: "Engineer's Estimate - Price Contingencies (Rs) (Row 78)", type: 'number', group: "Engineer's Estimate (Bid Price Comparison)" },
    { key: 'engineerEstimateProvisionalSum', reqKey: 'engineerEstimateProvisionalSum', label: "Engineer's Estimate - Provisional Sum (Rs) (Row 79)", type: 'number', group: "Engineer's Estimate (Bid Price Comparison)" },
    { key: 'engineerEstimateSubTotal1', reqKey: 'engineerEstimateSubTotal1', label: "Engineer's Estimate - Sub total 1 without PS & Contingencies (Rs) (Row 80)", type: 'number', group: "Engineer's Estimate (Bid Price Comparison)" }
  ];

  const SECTIONS = [
    {
      id: 'bidder-info',
      title: '1. Bidder Information',
      subtitle: 'Registration, CIDA grade, specialty, and tax details (L1 Rows 4–10)',
      fields: [
        { key: 'cidaRegNo', row: 6, label: 'ICTAD / CIDA Reg No.', type: 'text', required: true },
        { key: 'bidderName', row: 4, label: 'Bidder / Contractor Name', type: 'text', required: true },
        { key: 'address', row: 5, label: "Bidder's Address", type: 'textarea' },
        { key: 'cidaExpiryDate', row: 7, label: 'CIDA Registration Expiry Date', type: 'date' },
        { key: 'grade', row: 8, label: 'Grade', type: 'text' },
        { key: 'specialty', row: 9, label: 'Specialty', reqKey: 'specialty', type: 'text' },
        { key: 'vatNo', row: 10, label: 'VAT No.', type: 'text' }
      ]
    },
    {
      id: 'bid-security',
      title: '2. Bid Security & Bid Form',
      subtitle: 'Bid security bank, validity, letter of bid, and power of attorney (L1 Rows 11–20)',
      fields: [
        { key: 'bidSecurityBank', row: 12, groupTitle: 'Bid Security', label: 'Bid Security Bank', type: 'text' },
        { key: 'bidSecurityAmount', row: 13, label: 'Bid Security Amount (Rs)', reqKey: 'bidSecurityAmount', reqType: 'min', type: 'number', unit: 'Rs' },
        { key: 'bidSecurityValidity', row: 14, label: 'Bid Security Validity Date', reqKey: 'bidSecurityValidity', type: 'date' },
        { key: 'bidSecurityWordings', row: 15, label: 'Bid Security Wordings', staticReq: 'Accepted / Not Accepted', type: 'select', options: ['Accepted', 'Not Accepted'], expectedText: 'Accepted' },
        { key: 'bidValidityPeriod', row: 16, label: 'Bid Validity Period Date', reqKey: 'bidValidityPeriod', type: 'date' },
        { key: 'formOfBid', row: 17, label: 'Form of Bid (Letter of Bid)', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'signedFormOfBid', row: 18, label: 'Signed Form of Bid', type: 'select', options: ['Yes', 'No'], expectedText: 'Yes' },
        { key: 'signatoryPowerOfAttorney', row: 19, label: 'Signatory (in Power of Attorney)', type: 'select', options: ['OK', 'Not OK', 'N/A'], expectedText: 'OK' },
        { key: 'powerOfAttorney', row: 20, label: 'Power of Attorney', staticReq: 'General / Special', type: 'select', options: ['General', 'Special', 'Not Submitted'] }
      ]
    },
    {
      id: 'experience',
      title: '3. Experience & Key Activities',
      subtitle: 'Construction experience, turnover, ES aspects, and annual key activity volumes (L1 Rows 21–30)',
      fields: [
        { key: 'generalExperience', row: 21, label: 'General Construction Experience', staticReq: 'EXP 4.1', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'experienceRoleComplies', row: 22, label: 'Experience as Prime Contractor / JV Member / Sub Contractor / Management Contractor', type: 'select', options: ['Complies', 'Does Not Comply'], expectedText: 'Complies' },
        { key: 'avgAnnualTurnover', row: 23, label: 'Average Annual Construction Turn Over (Rs. Mn) - FIN 3.2', reqKey: 'avgAnnualTurnover', reqType: 'min', type: 'number', unit: 'Rs. Mn' },
        { key: 'specificConstructionExp', row: 24, label: 'Specific Construction Experience - EXP 4.2(a) (Rs. Mn)', reqKey: 'specificConstructionExp', reqType: 'min', type: 'number', unit: 'Rs. Mn' },
        { key: 'specificExpES', row: 25, label: 'Specific Experience in Managing ES aspects', staticReq: 'EXP 4.2 (c)', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'keyActivityAsphalt', row: 28, groupTitle: 'Specific Construction Experience - Key Activities', label: '1. Asphalt (m²/year)', reqKey: 'keyActivityAsphalt', reqType: 'min', type: 'number', unit: 'm²/year', hideWhenBridge: true },
        { key: 'keyActivityConcrete', row: 29, label: '1. Concrete (m³/year)', reqKey: 'keyActivityConcrete', reqType: 'min', type: 'number', unit: 'm³/year', hideWhenBridge: true },
        { key: 'keyActivityABC', row: 30, label: '2. ABC (m³/year)', reqKey: 'keyActivityABC', reqType: 'min', type: 'number', unit: 'm³/year', hideWhenBridge: true }
      ]
    },
    {
      id: 'financial',
      title: '4. Financial Capabilities',
      subtitle: 'Assets, liabilities, working capital, line of credit, commitments, and liquid assets (L1 Rows 31–46)',
      fields: [
        { key: 'totalAssets', row: 31, label: 'Total Assets (Rs Mn) (Average - Last Five Years)', staticReq: 'FIN 3.1 - Positive', type: 'number', unit: 'Rs Mn' },
        { key: 'totalLiabilities', row: 32, label: 'Total Liabilities (Rs Mn) (Average - Last Five Years)', staticReq: 'FIN 3.1 - Positive', type: 'number', unit: 'Rs Mn' },
        { key: 'avgNetWorth', row: 33, label: 'Average Net Worth (Rs Mn)', staticReq: 'FIN 3.1 - Positive', mustBePositive: true, type: 'number', unit: 'Rs Mn', hint: 'Typically Total Assets minus Total Liabilities' },
        { key: 'positiveNetWorth2025', row: 34, label: 'Positive Net Worth (Rs Mn) (Latest Year)', staticReq: 'FIN 3.1 - Positive', mustBePositive: true, type: 'number', unit: 'Rs Mn' },
        { key: 'currentAssets2025', row: 35, label: 'Current Assets (Rs)', staticReq: 'FIN 3.1 - Positive', type: 'number', unit: 'Rs' },
        { key: 'currentLiabilities2025', row: 36, label: 'Current Liabilities (Rs)', staticReq: 'FIN 3.1 - Positive', type: 'number', unit: 'Rs' },
        { key: 'workingCapital', row: 37, label: 'Working Capital (Rs)', staticReq: 'Auto: Current Assets - Current Liabilities', type: 'computed', unit: 'Rs', formulaText: 'Current Assets (Row 35) − Current Liabilities (Row 36)' },
        { key: 'currentContractCommitment', row: 38, label: 'Current Contract Commitment / Work in Progress (Rs)', staticReq: 'FIN 3.4', type: 'number', unit: 'Rs' },
        { key: 'lineOfCredit', row: 39, label: 'Line of Credit (Rs)', type: 'number', unit: 'Rs' },
        { key: 'lineOfCreditConsidered', row: 40, label: 'Line of Credit considered for evaluation (Rs)', staticReq: 'If > Working Capital, cap at WC', type: 'computed', unit: 'Rs', formulaText: 'min(Line of Credit, max(Working Capital, 0))' },
        { key: 'loanInstallments2Years', row: 41, label: 'Loan installments to be repaid within two years duration from bid submission deadline (Rs)', staticReq: 'FIN 3.4', type: 'number', unit: 'Rs' },
        { key: 'affidavitCommitments', row: 42, label: 'Duly notarized affidavit certifying accuracy of current contract commitments', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'pendingLitigation', row: 44, label: 'Pending Litigation (Rs.)', staticReq: 'CON 02', type: 'number', unit: 'Rs' },
        { key: 'liquidAssetAvailable', row: 43, label: 'Liquid Asset Available FIN 3.1 (Rs Mn)', reqKey: 'liquidAssetAvailable', reqType: 'min', type: 'computed', unit: 'Rs Mn', formulaText: '(WC − 0.25×Commitment + Considered LoC − Pending Litigation − 2Yr Loans) ÷ 1,000,000' },
        { key: 'auditedFinancialStatements', row: 45, label: 'Audited Financial Statements for the last 5 Years', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'lineOfCreditLetter', row: 46, label: 'A letter from a Bank on the provision of credit facilities (Line of Credit Letter)', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' }
      ]
    },
    {
      id: 'technical-compliance',
      title: '5. Documents & ITB 34.2 Compliance',
      subtitle: 'Technical schedules, ES/Personnel/Equipment proofs, forms, and ITB 34.2 checks (L1 Rows 47–69)',
      fields: [
        { key: 'methodStatement', row: 47, label: 'Method statement of carrying out the Works', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'mobilizationSchedule', row: 48, label: 'Mobilization Schedule', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'constructionSchedule', row: 49, label: 'Construction Schedule', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'esManagementPlan', row: 50, label: 'ES Management Strategies & Implementation Plan', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'codeOfConduct', row: 51, label: 'Code of Conduct for Contractors Personnel', staticReq: 'ES FORM', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'trafficManagementPlan', row: 52, label: 'Traffic Management Plan', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'siteOrganization', row: 53, label: 'Site Organization', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'proofOfEquipment', row: 54, label: 'Proof of availability of equipment', staticReq: 'EQU', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'proofOfPersonnel', row: 55, label: 'Proof of availability of required Personnel', staticReq: 'PER 1 / PER 2', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'biddersInfoSheet', row: 56, label: 'Bidders Information Sheet', staticReq: 'ELI 1.1', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'eligibilityCountry', row: 57, label: 'Eligibility / Country', type: 'text' },
        { key: 'businessRegistration', row: 58, label: 'Business Registration', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'pca3Form', row: 59, label: 'PCA 3 Form', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'rateAnalysis', row: 60, label: 'Rate Analysis', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'jvInfoSheet', row: 61, label: 'JV Information Sheet', staticReq: 'ELI 1.2', type: 'select', options: ['N/A', 'Submitted', 'Not Submitted'] },
        { key: 'esPerformanceDeclaration', row: 62, label: 'Environmental & Social Performance Declaration', staticReq: 'CON 3', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'seaShDeclaration', row: 63, label: 'Sexual Exploitation & Abuse (SEA) & Sexual Harassment Performance Declaration', staticReq: 'CON 4', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'historicalNonPerformance', row: 64, label: 'Details of Historical Contract non-Performance', staticReq: 'CON 2', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'itbNoticeOfBreach', row: 66, groupTitle: 'As per the ITB 34.2 of Bidding document', label: '1. Any notice of breach by the Employer (Clause 56.3 / 15.1 FIDIC MDB) within Last 05 Years', staticReq: 'No', type: 'select', options: ['No', 'Yes'], expectedText: 'No' },
        { key: 'itbDelayDamages', row: 67, label: '2. Delay damages have been imposed within Last 05 Years', staticReq: 'No', type: 'select', options: ['No', 'Yes'], expectedText: 'No' },
        { key: 'itbTerminatedContracts', row: 68, label: '3. Any Contracts terminated due to non-performance of the contractor within Last 05 Years', staticReq: 'No', type: 'select', options: ['No', 'Yes'], expectedText: 'No' },
        { key: 'qualification', row: 69, label: 'Qualification', staticReq: 'Responsive / Non-Responsive', type: 'select', options: ['Responsive', 'Non-Responsive', 'Pending'], expectedText: 'Responsive' }
      ]
    },
    {
      id: 'bid-price',
      title: '6. Bid Price & Financial Evaluation',
      subtitle: 'BOQ, bid prices, discounts, contingencies, sub total 1, % change, and rank (L1 Rows 70–82)',
      fields: [
        { key: 'signedPricedBoq', row: 70, label: 'Duly filled Signed Priced Bill of Quantities', type: 'select', options: ['Submitted', 'Not Submitted'], expectedText: 'Submitted' },
        { key: 'readOutBidPrice', row: 71, label: 'Read out Bid Price with PS & Contingencies (Rs)', reqKey: 'engineerEstimateWithPs', type: 'number', unit: 'Rs' },
        { key: 'arithmeticalBidPrice', row: 72, label: 'Arithmetical Checked Bid Price with PS & Contingencies (Rs)', reqKey: 'engineerEstimateWithPs', type: 'number', unit: 'Rs' },
        { key: 'correctionError', row: 73, label: 'Correction Computational Error (Rs)', staticReq: 'Auto: Checked − Read Out', type: 'computed', unit: 'Rs', formulaText: 'Arithmetical Checked Price − Read Out Price' },
        { key: 'discountRemarks', row: 74, label: 'Remarks for discount', type: 'text' },
        { key: 'discountAmount', row: 75, label: 'Discount Amount (Rs)', type: 'number', unit: 'Rs' },
        { key: 'totalBidAfterDiscount', row: 76, label: 'Total Bid Amount (After Discount) (Rs)', reqKey: 'engineerEstimateWithPs', type: 'computed', unit: 'Rs', formulaText: 'Arithmetical Checked Price − Discount Amount' },
        { key: 'physicalContingencies', row: 77, label: 'Physical contingencies - Arithmetical (Rs)', reqKey: 'engineerEstimatePhysicalCont', type: 'number', unit: 'Rs' },
        { key: 'priceContingencies', row: 78, label: 'Price contingencies - Arithmetical (Rs)', reqKey: 'engineerEstimatePriceCont', type: 'number', unit: 'Rs' },
        { key: 'provisionalSum', row: 79, label: 'Provisional Sum - Arithmetical (Rs)', reqKey: 'engineerEstimateProvisionalSum', type: 'number', unit: 'Rs' },
        { key: 'subTotal1', row: 80, label: 'Discounted Bid Price (without PS & Contingencies) - Sub total 1 (Rs)', reqKey: 'engineerEstimateSubTotal1', type: 'computed', unit: 'Rs', formulaText: 'Total Bid Amount − Discount Amount' },
        { key: 'percentageChange', row: 81, label: 'Percentage change in Bid price (%)', staticReq: "vs Engineer's Estimate Sub total 1", type: 'computed', unit: '%', isPercent: true, formulaText: "((Sub total 1 − Engineer's Estimate Sub total 1) ÷ Engineer's Estimate Sub total 1) × 100" },
        { key: 'rank', row: 82, label: 'Rank (Computed across saved contractors)', staticReq: 'Lowest Sub total 1 = 1', type: 'computed', isInteger: true, formulaText: 'Auto-ranked by Sub total 1 among responsive contractors' }
      ]
    },
    {
      id: 'remarks',
      title: '7. Evaluator Notes & Remarks',
      subtitle: 'General evaluation notes and follow-up items for this contractor (L1 Rows 84–85)',
      fields: [
        { key: 'remarks', row: 85, label: 'Contractor Evaluation Notes / Remarks', type: 'textarea' }
      ]
    }
  ];

  function toNum(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    const cleaned = String(val).replace(/,/g, '').trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function parseDateValue(val) {
    if (val instanceof Date) {
      if (Number.isNaN(val.getTime())) return null;
      return new Date(Date.UTC(val.getUTCFullYear(), val.getUTCMonth(), val.getUTCDate()));
    }
    const s = String(val || '').trim();
    if (!s) return null;
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T.*)?$/);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const dt = new Date(Date.UTC(y, mo - 1, d));
        if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) {
          return dt;
        }
      }
      return null;
    }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      const y = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const dt = new Date(Date.UTC(y, mo - 1, d));
        if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) {
          return dt;
        }
      }
      return null;
    }
    return null;
  }

  function normalizeDateInput(val) {
    const dt = parseDateValue(val);
    if (!dt) return '';
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDateDMY(val) {
    const dt = parseDateValue(val);
    if (!dt) return '';
    const d = String(dt.getUTCDate()).padStart(2, '0');
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const y = dt.getUTCFullYear();
    return `${d}-${m}-${y}`;
  }

  function getFieldRequirementDisplay(field, config) {
    const reqs = (config && config.requirements) || {};
    if (field.reqKey && reqs[field.reqKey] !== null && reqs[field.reqKey] !== undefined && reqs[field.reqKey] !== '') {
      const val = reqs[field.reqKey];
      if (typeof val === 'number') {
        return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (field.unit ? ` ${field.unit}` : '');
      }
      if (field.type === 'date') {
        return formatDateDMY(val) || String(val);
      }
      return String(val);
    }
    return field.staticReq || '';
  }

  function computeDerivedFields(raw, config) {
    const data = Object.assign({}, raw || {});
    const reqs = (config && config.requirements) || {};
    const ca = toNum(data.currentAssets2025);
    const cl = toNum(data.currentLiabilities2025);
    const wc = ca !== null && cl !== null ? round2(ca - cl) : null;
    data.workingCapital = wc;

    const loc = toNum(data.lineOfCredit);
    let locConsidered = null;
    if (loc !== null && wc !== null) {
      locConsidered = round2(Math.min(loc, Math.max(wc, 0)));
    } else if (loc !== null) {
      locConsidered = round2(loc);
    }
    data.lineOfCreditConsidered = locConsidered;

    const commit = toNum(data.currentContractCommitment) || 0;
    const loans = toNum(data.loanInstallments2Years) || 0;
    const litigation = toNum(data.pendingLitigation) || 0;

    if (wc !== null) {
      const liquidRs = wc - 0.25 * commit + (locConsidered || 0) - litigation - loans;
      data.liquidAssetAvailable = round2(liquidRs / 1000000);
    } else {
      data.liquidAssetAvailable = null;
    }

    const readOut = toNum(data.readOutBidPrice);
    const checked = toNum(data.arithmeticalBidPrice);
    data.correctionError = readOut !== null && checked !== null ? round2(checked - readOut) : null;

    const discount = toNum(data.discountAmount) || 0;
    data.totalBidAfterDiscount = checked !== null ? round2(checked - discount) : null;

    if (data.totalBidAfterDiscount !== null) {
      const subTotal1 = data.totalBidAfterDiscount;
      data.subTotal1 = subTotal1;
      const base = toNum(reqs.engineerEstimateSubTotal1);
      data.percentageChange = base && base > 0 ? round2(((subTotal1 - base) / base) * 100) : null;
    } else {
      data.subTotal1 = null;
      data.percentageChange = null;
    }

    return data;
  }

  function assignRanks(contractors, config) {
    const computed = contractors.map((c) => computeDerivedFields(c, config));

    const rankable = computed
      .filter((c) => c.subTotal1 !== null && c.subTotal1 > 0 && c.qualification !== 'Non-Responsive')
      .sort((a, b) => a.subTotal1 - b.subTotal1);

    const rankMap = new Map();
    rankable.forEach((c, idx) => {
      const id = String(c._id || c.id || c.bidderName);
      rankMap.set(id, idx + 1);
    });

    return computed.map((c) => {
      const id = String(c._id || c.id || c.bidderName);
      return Object.assign({}, c, {
        rank: rankMap.has(id) ? rankMap.get(id) : null
      });
    });
  }

  function evaluateFieldStatus(field, value, config) {
    if (value === null || value === undefined || value === '') return 'empty';
    const reqs = (config && config.requirements) || {};

    if (field.mustBePositive) {
      const n = toNum(value);
      if (n === null) return 'empty';
      return n > 0 ? 'pass' : 'fail';
    }

    if (field.reqType === 'min' && field.reqKey) {
      const minVal = toNum(reqs[field.reqKey]);
      if (minVal !== null) {
        const n = toNum(value);
        if (n === null) return 'empty';
        return n >= minVal ? 'pass' : 'fail';
      }
    }

    if (field.reqKey && !field.reqType && reqs[field.reqKey]) {
      const expected = String(reqs[field.reqKey]).trim();
      if (expected && field.type === 'date') {
        const actualDt = parseDateValue(value);
        const reqDt = parseDateValue(expected);
        if (actualDt && reqDt) {
          return actualDt.getTime() >= reqDt.getTime() ? 'pass' : 'warn';
        }
        return String(value).trim().toLowerCase() === expected.toLowerCase() ? 'pass' : 'warn';
      }
      if (expected && field.type === 'text') {
        return String(value).trim().toLowerCase() === expected.toLowerCase() ? 'pass' : 'warn';
      }
    }

    if (field.expectedText) {
      return String(value).trim().toLowerCase() === field.expectedText.toLowerCase() ? 'pass' : 'warn';
    }
    return 'filled';
  }

  const EXPIRING_SOON_DAYS = 14;
  const MS_PER_DAY = 86400000;
  const VALIDITY_DATE_FIELD_META = {
    bidSecurityValidity: { key: 'bidSecurityValidity', row: 14, sectionIndex: 1, label: 'Bid Security Validity Date', shortLabel: 'Bid Security', reqKey: 'bidSecurityValidity' },
    bidValidityPeriod: { key: 'bidValidityPeriod', row: 16, sectionIndex: 1, label: 'Bid Validity Period Date', shortLabel: 'Bid Validity', reqKey: 'bidValidityPeriod' },
    cidaExpiryDate: { key: 'cidaExpiryDate', row: 7, sectionIndex: 0, label: 'CIDA Registration Expiry Date', shortLabel: 'CIDA Expiry', reqKey: null }
  };

  function getValidityDateAlert(fieldOrKey, value, config = DEFAULT_CONFIG, options = {}) {
    const key = typeof fieldOrKey === 'string' ? fieldOrKey : fieldOrKey && fieldOrKey.key;
    const meta = key ? VALIDITY_DATE_FIELD_META[key] : null;
    if (!meta) return null;

    const actualDt = parseDateValue(value);
    if (!actualDt) return null;

    const now = options && options.now instanceof Date ? options.now : new Date();
    const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const soonDaysRaw = options && options.soonDays !== undefined ? Number(options.soonDays) : EXPIRING_SOON_DAYS;
    const soonDays = Number.isFinite(soonDaysRaw) && soonDaysRaw >= 0 ? soonDaysRaw : EXPIRING_SOON_DAYS;

    const reqs = (config && config.requirements) || {};
    const reqDt = meta.reqKey && reqs[meta.reqKey] ? parseDateValue(reqs[meta.reqKey]) : null;

    const actualMs = actualDt.getTime();
    const daysUntilExpiry = Math.round((actualMs - todayUtcMs) / MS_PER_DAY);
    const daysBelowReq = reqDt && actualMs < reqDt.getTime() ? Math.round((reqDt.getTime() - actualMs) / MS_PER_DAY) : 0;

    const isBelowReq = daysBelowReq > 0;
    const isExpired = daysUntilExpiry < 0;
    const isExpiringSoon = !isExpired && daysUntilExpiry >= 0 && daysUntilExpiry <= soonDays;

    if (!isBelowReq && !isExpired && !isExpiringSoon) return null;

    const actualDateDMY = formatDateDMY(actualDt);
    const reqDateDMY = reqDt ? formatDateDMY(reqDt) : '';
    const severity = isBelowReq || isExpired ? 'fail' : 'warn';

    let shortBadge = '';
    let message = '';
    if (isExpired && isBelowReq) {
      shortBadge = 'Expired & Below Req';
      message = `${meta.label} expired ${Math.abs(daysUntilExpiry)} day(s) ago (${actualDateDMY}) and is ${daysBelowReq} day(s) below Contract Requirement (${reqDateDMY}).`;
    } else if (isExpired) {
      shortBadge = 'Expired';
      message = `${meta.label} expired ${Math.abs(daysUntilExpiry)} day(s) ago (on ${actualDateDMY}).`;
    } else if (isBelowReq) {
      shortBadge = `Below Req (${daysBelowReq}d short)`;
      const soonTail =
        daysUntilExpiry === 0
          ? ' Also expires today!'
          : isExpiringSoon
            ? ` Also expires in ${daysUntilExpiry} day(s).`
            : '';
      message = `${meta.label} (${actualDateDMY}) is ${daysBelowReq} day(s) earlier than Contract Requirement (${reqDateDMY}).${soonTail}`;
    } else if (daysUntilExpiry === 0) {
      shortBadge = 'Expires Today';
      message = `${meta.label} expires today (${actualDateDMY})!`;
    } else {
      shortBadge = `Expiring in ${daysUntilExpiry}d`;
      message = `${meta.label} expires in ${daysUntilExpiry} day(s) (on ${actualDateDMY}).`;
    }

    return {
      key: meta.key,
      row: meta.row,
      sectionIndex: meta.sectionIndex,
      label: meta.label,
      shortLabel: meta.shortLabel,
      severity,
      isBelowReq,
      isExpired,
      isExpiringSoon,
      daysUntilExpiry,
      daysBelowReq,
      actualDateDMY,
      reqDateDMY,
      shortBadge,
      message
    };
  }

  function collectContractorValidityAlerts(data = {}, config = DEFAULT_CONFIG, options = {}) {
    const src = data && typeof data === 'object' ? data : {};
    const order = ['bidSecurityValidity', 'bidValidityPeriod', 'cidaExpiryDate'];
    const alerts = [];
    for (const key of order) {
      const alert = getValidityDateAlert(key, src[key], config, options);
      if (alert) alerts.push(alert);
    }
    alerts.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'fail' ? -1 : 1;
      return a.daysUntilExpiry - b.daysUntilExpiry;
    });
    return alerts;
  }

  function isBridgeSpecialty(data = {}, config = DEFAULT_CONFIG) {
    const reqSpecialty = config && config.requirements ? config.requirements.specialty : '';
    const enteredSpecialty = data && data.specialty ? data.specialty : '';
    return /bridge/i.test(String(enteredSpecialty || '')) || /bridge/i.test(String(reqSpecialty || ''));
  }

  function isFieldVisibleForContext(field, data = {}, config = DEFAULT_CONFIG) {
    if (!field) return false;
    if (field.hideWhenBridge && isBridgeSpecialty(data, config)) {
      return false;
    }
    return true;
  }

  const COMPARISON_SUMMARY_KEYS = new Set([
    'cidaRegNo',
    'bidderName',
    'grade',
    'specialty',
    'cidaExpiryDate',
    'bidSecurityAmount',
    'bidSecurityValidity',
    'bidValidityPeriod',
    'avgAnnualTurnover',
    'specificConstructionExp',
    'liquidAssetAvailable',
    'readOutBidPrice',
    'arithmeticalBidPrice',
    'discountAmount',
    'totalBidAfterDiscount',
    'subTotal1',
    'percentageChange',
    'qualification',
    'rank'
  ]);

  function buildComparisonMatrix(contractors = [], config = DEFAULT_CONFIG, options = {}) {
    const cfg = config || DEFAULT_CONFIG;
    const ranked = assignRanks(Array.isArray(contractors) ? contractors : [], cfg);
    const sorted = [...ranked].sort((a, b) => {
      const ra = a.rank || 999999;
      const rb = b.rank || 999999;
      if (ra !== rb) return ra - rb;
      const sa = toNum(a.subTotal1);
      const sb = toNum(b.subTotal1);
      if (sa !== null && sb !== null && sa !== sb) return sa - sb;
      if (sa !== null && sb === null) return -1;
      if (sa === null && sb !== null) return 1;
      return String(a.bidderName || '').localeCompare(String(b.bidderName || ''));
    });

    const selectedSet =
      Array.isArray(options.selectedIds) && options.selectedIds.length > 0
        ? new Set(options.selectedIds.map(String))
        : null;
    const selectedRaw = selectedSet
      ? sorted.filter((b) => selectedSet.has(String(b.id || b._id)))
      : sorted;
    const comparedBiddersRaw = selectedRaw.length > 0 ? selectedRaw : sorted;

    const filterMode = options.filterMode === 'summary' || options.filterMode === 'diff' ? options.filterMode : 'all';
    const bridgeContextData =
      comparedBiddersRaw.length > 0 && comparedBiddersRaw.every((b) => isBridgeSpecialty(b, cfg))
        ? comparedBiddersRaw[0]
        : {};

    const bidderStats = comparedBiddersRaw.map((b) => ({
      ...b,
      id: String(b.id || b._id || ''),
      passCount: 0,
      failCount: 0,
      warnCount: 0,
      filledCount: 0,
      validityAlerts: collectContractorValidityAlerts(b, cfg, options)
    }));

    let lowestSubTotal1 = null;
    for (const b of bidderStats) {
      const st1 = toNum(b.subTotal1);
      if (st1 !== null && st1 > 0 && (lowestSubTotal1 === null || st1 < lowestSubTotal1)) {
        lowestSubTotal1 = st1;
      }
    }

    const sectionsOut = [];
    let totalRowCount = 0;
    let shownRowCount = 0;

    for (const sec of SECTIONS) {
      const rowsOut = [];
      for (const field of sec.fields) {
        if (!isFieldVisibleForContext(field, bridgeContextData, cfg)) {
          continue;
        }
        totalRowCount += 1;

        const cells = bidderStats.map((b) => {
          const val = b[field.key];
          const status = evaluateFieldStatus(field, val, cfg);
          const dateAlert = field.type === 'date' ? getValidityDateAlert(field, val, cfg, options) : null;
          const flag = b.flags && b.flags[field.key] ? String(b.flags[field.key]) : 'normal';
          const comment = b.comments && b.comments[field.key] ? String(b.comments[field.key]) : '';

          if (status === 'pass') b.passCount += 1;
          else if (status === 'fail' || (dateAlert && dateAlert.severity === 'fail')) b.failCount += 1;
          else if (status === 'warn' || (dateAlert && dateAlert.severity === 'warn')) b.warnCount += 1;
          if (val !== null && val !== undefined && String(val).trim() !== '') {
            b.filledCount += 1;
          }

          return {
            bidderId: b.id,
            value: val,
            status,
            dateAlert,
            flag,
            comment
          };
        });

        const hasIssue = cells.some(
          (cell) =>
            cell.status === 'fail' ||
            cell.status === 'warn' ||
            Boolean(cell.dateAlert) ||
            cell.flag === 'issue'
        );
        const normSignatures = new Set(
          cells.map((cell) => {
            const effStatus = cell.dateAlert ? `alert:${cell.dateAlert.shortBadge}` : cell.status;
            const normVal =
              cell.value === null || cell.value === undefined ? '' : String(cell.value).trim().toLowerCase();
            return `${effStatus}|${normVal}`;
          })
        );
        const hasDiff = cells.length > 1 && normSignatures.size > 1;

        if (filterMode === 'summary' && !COMPARISON_SUMMARY_KEYS.has(field.key)) {
          continue;
        }
        if (filterMode === 'diff' && !hasIssue && !hasDiff) {
          continue;
        }

        shownRowCount += 1;
        rowsOut.push({
          field,
          reqDisplay: getFieldRequirementDisplay(field, cfg),
          hasIssue,
          hasDiff,
          cells
        });
      }

      if (rowsOut.length > 0) {
        sectionsOut.push({
          id: sec.id,
          title: sec.title,
          rows: rowsOut
        });
      }
    }

    return {
      allBidders: sorted.map((b) => ({
        id: String(b.id || b._id || ''),
        bidderName: b.bidderName || '',
        cidaRegNo: b.cidaRegNo || '',
        qualification: b.qualification || 'Pending',
        rank: b.rank || null,
        subTotal1: b.subTotal1
      })),
      comparedBidders: bidderStats,
      lowestSubTotal1,
      sections: sectionsOut,
      totalRowCount,
      shownRowCount
    };
  }

  return {
    DEFAULT_CONFIG,
    CONFIG_FIELDS,
    SECTIONS,
    EXPIRING_SOON_DAYS,
    toNum,
    parseDateValue,
    normalizeDateInput,
    formatDateDMY,
    getFieldRequirementDisplay,
    computeDerivedFields,
    assignRanks,
    evaluateFieldStatus,
    getValidityDateAlert,
    collectContractorValidityAlerts,
    buildComparisonMatrix,
    isBridgeSpecialty,
    isFieldVisibleForContext
  };
}));
