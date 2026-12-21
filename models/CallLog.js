const mongoose = require('mongoose');

const callLogSchema = new mongoose.Schema(
  {
    callId: { type: String, required: true, unique: true, index: true },
    threadKey: { type: String, required: true, index: true },
    callerId: { type: String, required: true, index: true },
    callerName: { type: String, default: '' },
    callerDesignation: { type: String, default: '' },
    callerRole: { type: String, default: 'staff' },
    calleeId: { type: String, required: true, index: true },
    calleeName: { type: String, default: '' },
    calleeDesignation: { type: String, default: '' },
    calleeRole: { type: String, default: 'staff' },
    endReason: {
      type: String,
      enum: ['ended', 'missed', 'declined', 'busy'],
      default: 'ended'
    },
    wasAnswered: { type: Boolean, default: false },
    startedAt: { type: Date, required: true, index: true },
    answeredAt: { type: Date, default: null },
    endedAt: { type: Date, required: true },
    durationSeconds: { type: Number, default: 0 },
    hiddenFor: { type: [String], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('CallLog', callLogSchema);
