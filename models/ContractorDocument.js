const mongoose = require('mongoose');

const contractorDocumentSchema = new mongoose.Schema(
  {
    contractId: { type: String, required: true, index: true },
    contractorId: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: [
        'CIDA Certificate',
        'Bid Security',
        'Audited Financial Reports',
        'Form of Bid / POA',
        'Priced BOQ',
        'Other'
      ],
      default: 'Other'
    },
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    fileData: { type: String, required: true },
    note: { type: String, default: '', trim: true },
    ocrAnalysis: { type: mongoose.Schema.Types.Mixed, default: null },
    uploadedBy: {
      id: { type: String, default: '' },
      fullName: { type: String, default: '' },
      email: { type: String, default: '' },
      role: { type: String, default: '' }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('ContractorDocument', contractorDocumentSchema);
