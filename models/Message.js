const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    staffId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, default: '' },
    senderRole: { type: String, enum: ['admin', 'staff'], required: true },
    text: { type: String, required: true, trim: true },
    readByAdmin: { type: Boolean, default: false },
    readByStaff: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Message', messageSchema);
