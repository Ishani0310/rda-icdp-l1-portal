const mongoose = require('mongoose');

const pushConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    publicKey: { type: String, required: true },
    privateKey: { type: String, required: true },
    subject: { type: String, default: 'mailto:admin@rda.gov.lk' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PushConfig', pushConfigSchema);
