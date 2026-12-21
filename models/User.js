const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    designation: { type: String, default: '', trim: true },
    avatarUrl: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    recoveryKeyHash: { type: String, default: '' },
    recoveryKeyUpdatedAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    passwordReset: {
      status: { type: String, enum: ['none', 'pending', 'issued'], default: 'none' },
      requestedAt: { type: Date, default: null },
      requestedNote: { type: String, default: '' },
      codeHash: { type: String, default: '' },
      codeExpiresAt: { type: Date, default: null },
      codeIssuedAt: { type: Date, default: null },
      codeAttempts: { type: Number, default: 0 },
      failedRecoveryAttempts: { type: Number, default: 0 },
      lockedUntil: { type: Date, default: null }
    },
    role: { type: String, enum: ['admin', 'staff'], default: 'staff' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    permissions: {
      canRead: { type: Boolean, default: true },
      canCreate: { type: Boolean, default: true },
      canEdit: { type: Boolean, default: true },
      canDelete: { type: Boolean, default: false },
      canMessageAdmin: { type: Boolean, default: true },
      canMessageStaff: { type: Boolean, default: true }
    },
    notifClearedBefore: { type: Date, default: null },
    hiddenNotifIds: { type: [String], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
