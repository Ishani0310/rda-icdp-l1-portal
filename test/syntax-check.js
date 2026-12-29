const { execFileSync } = require('child_process');
const path = require('path');

const files = [
  'server.js',
  'lib/storage.js',
  'lib/ocr.js',
  'models/ContractConfig.js',
  'models/Contractor.js',
  'models/ContractorDocument.js',
  'models/ContractorProfile.js',
  'models/User.js',
  'models/Message.js',
  'models/CallLog.js',
  'models/ActivityLog.js',
  'models/AuditTrail.js',
  'models/PushConfig.js',
  'models/PushSubscription.js',
  'public/l1-schema.js',
  'public/app.js',
  'public/sw.js',
  'public/poll-worker.js',
  'scripts/reset-password.js'
];

for (const rel of files) {
  const fullPath = path.join(__dirname, '..', rel);
  execFileSync(process.execPath, ['--check', fullPath], { stdio: 'inherit' });
}

console.log(`Syntax check passed for ${files.length} files.`);
