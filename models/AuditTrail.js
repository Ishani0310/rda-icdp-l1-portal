const mongoose = require('mongoose');

const auditChangeSchema = new mongoose.Schema(
  {
    fieldKey: { type: String, default: '' },
    row: { type: Number, default: null },
    label: { type: String, default: '' },
    oldValue: { type: String, default: '—' },
    newValue: { type: String, default: '—' }
  },
  { _id: false }
);

const auditTrailSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ['contract', 'contractor'],
      required: true,
      index: true
    },
    action: {
      type: String,
      enum: ['create', 'update', 'delete'],
      required: true,
      index: true
    },
    entityId: { type: String, default: '', index: true },
    entityLabel: { type: String, default: '' },
    contractId: { type: String, default: '', index: true },
    contractNumber: { type: String, default: '' },
    actorId: { type: String, default: '', index: true },
    actorName: { type: String, default: '' },
    actorEmail: { type: String, default: '' },
    actorRole: { type: String, default: 'staff' },
    summary: { type: String, default: '' },
    changes: { type: [auditChangeSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('AuditTrail', auditTrailSchema);
