const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['login', 'logout', 'contract_created', 'contractor_created'],
      required: true,
      index: true
    },
    actorId: { type: String, default: '', index: true },
    actorName: { type: String, default: '' },
    actorEmail: { type: String, default: '' },
    actorRole: { type: String, default: 'staff' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    action: {
      type: { type: String, default: 'none' },
      contractId: { type: String, default: '' },
      contractorId: { type: String, default: '' }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('ActivityLog', activityLogSchema);
