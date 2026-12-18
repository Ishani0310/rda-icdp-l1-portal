const mongoose = require('mongoose');

const contractorProfileSchema = new mongoose.Schema(
  {
    cidaRegNoLower: { type: String, required: true, unique: true, trim: true },
    cidaRegNo: { type: String, required: true, trim: true },
    bidderName: { type: String, default: '', trim: true },
    address: { type: String, default: '' },
    cidaExpiryDate: { type: String, default: '' },
    grade: { type: String, default: '' },
    specialty: { type: String, default: '' },
    vatNo: { type: String, default: '' },
    eligibilityCountry: { type: String, default: '' },
    lastContractNumber: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('ContractorProfile', contractorProfileSchema);
