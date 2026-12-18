require('dotenv').config();
const storage = require('../lib/storage');

async function main() {
  const email = String(process.argv[2] || '').trim().toLowerCase();
  const newPassword = String(process.argv[3] || '');

  if (!email || !email.includes('@') || newPassword.length < 6) {
    console.error('Usage: node scripts/reset-password.js <user-email> <new-password-min-6-chars>');
    process.exit(1);
  }

  await storage.initStorage();
  const result = await storage.adminEmergencyResetPassword(email, newPassword);
  if (!result) {
    console.error(`No database account found with email: ${email}`);
    process.exit(1);
  }

  console.log(`Password updated successfully for ${result.user.fullName} (${result.user.email}) [${result.user.role}].`);
  console.log(`New Personal Recovery Key (save safely, shown once): ${result.recoveryKey}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Password reset failed:', err.message || err);
  process.exit(1);
});
