const mongoose = require('mongoose');

const contractConfigSchema = new mongoose.Schema(
  {
    contractNumber: { type: String, required: true, trim: true, unique: true },
    project: { type: String, default: '' },
    roadTitle: { type: String, default: '' },
    sheetTitle: { type: String, default: 'RESPONSIVENESS CHECK (L1)' },
    createdBy: {
      id: { type: String, default: '' },
      fullName: { type: String, default: '' },
      email: { type: String, default: '' },
      role: { type: String, default: '' }
    },
    requirements: {
      specialty: { type: String, default: '' },
      bidSecurityAmount: { type: Number, default: null },
      bidSecurityValidity: { type: String, default: '' },
      bidValidityPeriod: { type: String, default: '' },
      avgAnnualTurnover: { type: Number, default: null },
      specificConstructionExp: { type: Number, default: null },
      keyActivityAsphalt: { type: Number, default: null },
      keyActivityConcrete: { type: Number, default: null },
      keyActivityABC: { type: Number, default: null },
      liquidAssetAvailable: { type: Number, default: null },
      engineerEstimateWithPs: { type: Number, default: null },
      engineerEstimatePhysicalCont: { type: Number, default: null },
      engineerEstimatePriceCont: { type: Number, default: null },
      engineerEstimateProvisionalSum: { type: Number, default: null },
      engineerEstimateSubTotal1: { type: Number, default: null }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('ContractConfig', contractConfigSchema);
