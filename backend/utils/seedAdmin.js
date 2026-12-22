require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');

/**
 * Secure CLI utility to create or promote an administrator account outside public registration.
 * Reads credentials from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME env vars or CLI args.
 * Usage: node utils/seedAdmin.js [email] [password] [name]
 */
async function seedAdmin() {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.argv[3] || process.env.ADMIN_PASSWORD || '';
  const name = (process.argv[4] || process.env.ADMIN_NAME || 'Campus Administrator').trim();

  if (!email || !password || password.length < 8) {
    console.error(
      'Error: Provide ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters) via environment variables or CLI arguments.'
    );
    process.exit(1);
  }

  await connectDB();

  let admin = await User.findOne({ email });
  const passwordHash = await bcrypt.hash(password, 10);

  if (admin) {
    admin.role = 'admin';
    admin.accountStatus = 'Active';
    admin.passwordHash = passwordHash;
    await admin.save();
    console.log(`Updated existing admin user: ${email}`);
  } else {
    admin = await User.create({
      name,
      email,
      passwordHash,
      studentId: 'STAFF-ADMIN',
      department: 'Campus Safety & Operations',
      role: 'admin',
      accountStatus: 'Active',
    });
    console.log(`Created admin user: ${email}`);
  }

  process.exit(0);
}

if (require.main === module) {
  seedAdmin().catch((err) => {
    console.error('Admin seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = { seedAdmin };
