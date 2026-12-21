const mongoose = require('mongoose');

const contractorSchema = new mongoose.Schema(
  {
    contractId: { type: String, required: true, index: true },
    createdBy: {
      id: { type: String, default: '' },
      fullName: { type: String, default: '' },
      email: { type: String, default: '' },
      role: { type: String, default: '' }
    },
    cidaRegNo: { type: String, required: true, trim: true },
    bidderName: { type: String, required: true, trim: true },
    address: { type: String, default: '' },
    cidaExpiryDate: { type: String, default: '' },
    grade: { type: String, default: '' },
    specialty: { type: String, default: '' },
    vatNo: { type: String, default: '' },

    bidSecurityBank: { type: String, default: '' },
    bidSecurityAmount: { type: Number, default: null },
    bidSecurityValidity: { type: String, default: '' },
    bidSecurityWordings: { type: String, default: '' },
    bidValidityPeriod: { type: String, default: '' },
    formOfBid: { type: String, default: '' },
    signedFormOfBid: { type: String, default: '' },
    signatoryPowerOfAttorney: { type: String, default: '' },
    powerOfAttorney: { type: String, default: '' },

    generalExperience: { type: String, default: '' },
    experienceRoleComplies: { type: String, default: '' },
    avgAnnualTurnover: { type: Number, default: null },
    specificConstructionExp: { type: Number, default: null },
    specificExpES: { type: String, default: '' },
    keyActivityAsphalt: { type: Number, default: null },
    keyActivityConcrete: { type: Number, default: null },
    keyActivityABC: { type: Number, default: null },

    totalAssets: { type: Number, default: null },
    totalLiabilities: { type: Number, default: null },
    avgNetWorth: { type: Number, default: null },
    positiveNetWorth2025: { type: Number, default: null },
    currentAssets2025: { type: Number, default: null },
    currentLiabilities2025: { type: Number, default: null },
    currentContractCommitment: { type: Number, default: null },
    lineOfCredit: { type: Number, default: null },
    loanInstallments2Years: { type: Number, default: null },
    affidavitCommitments: { type: String, default: '' },
    pendingLitigation: { type: Number, default: null },
    auditedFinancialStatements: { type: String, default: '' },
    lineOfCreditLetter: { type: String, default: '' },

    methodStatement: { type: String, default: '' },
    mobilizationSchedule: { type: String, default: '' },
    constructionSchedule: { type: String, default: '' },
    esManagementPlan: { type: String, default: '' },
    codeOfConduct: { type: String, default: '' },
    trafficManagementPlan: { type: String, default: '' },
    siteOrganization: { type: String, default: '' },
    proofOfEquipment: { type: String, default: '' },
    proofOfPersonnel: { type: String, default: '' },
    biddersInfoSheet: { type: String, default: '' },
    eligibilityCountry: { type: String, default: '' },
    businessRegistration: { type: String, default: '' },
    pca3Form: { type: String, default: '' },
    rateAnalysis: { type: String, default: '' },
    jvInfoSheet: { type: String, default: '' },
    esPerformanceDeclaration: { type: String, default: '' },
    seaShDeclaration: { type: String, default: '' },
    historicalNonPerformance: { type: String, default: '' },
    itbNoticeOfBreach: { type: String, default: '' },
    itbDelayDamages: { type: String, default: '' },
    itbTerminatedContracts: { type: String, default: '' },
    qualification: { type: String, default: 'Pending' },

    signedPricedBoq: { type: String, default: '' },
    readOutBidPrice: { type: Number, default: null },
    arithmeticalBidPrice: { type: Number, default: null },
    discountRemarks: { type: String, default: '' },
    discountAmount: { type: Number, default: null },
    physicalContingencies: { type: Number, default: null },
    priceContingencies: { type: Number, default: null },
    provisionalSum: { type: Number, default: null },

    remarks: { type: String, default: '' },
    comments: { type: Map, of: String, default: {} },
    flags: { type: Map, of: String, default: {} }
  },
  {
    timestamps: true
  }
);

contractorSchema.index(
  { contractId: 1, cidaRegNo: 1 },
  { unique: true, partialFilterExpression: { cidaRegNo: { $gt: '' } } }
);

module.exports = mongoose.model('Contractor', contractorSchema);
