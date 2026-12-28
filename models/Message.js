const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    threadKey: { type: String, default: '', index: true },
    staffId: { type: String, default: '', index: true },
    senderId: { type: String, required: true },
    recipientId: { type: String, default: '', index: true },
    senderName: { type: String, default: '' },
    senderRole: { type: String, enum: ['admin', 'staff'], required: true },
    text: { type: String, default: '', trim: true },
    audioData: { type: String, default: '' },
    audioDuration: { type: Number, default: 0 },
    attachmentName: { type: String, default: '' },
    attachmentType: { type: String, default: '' },
    attachmentSize: { type: Number, default: 0 },
    attachmentData: { type: String, default: '' },
    readByRecipient: { type: Boolean, default: false },
    readByAdmin: { type: Boolean, default: false },
    readByStaff: { type: Boolean, default: false },
    hiddenFor: { type: [String], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Message', messageSchema);
