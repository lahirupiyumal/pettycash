/**
 * fix-paying-officer.js
 * Fixes the role to 'paying_officer' and approves the account.
 * Edit TARGET_EMAIL below to match your user's email.
 */
require('dotenv').config();
const mongoose = require('mongoose');

const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: String, role: String, status: String,
  isApproved: Boolean, serviceNumber: String,
}, { timestamps: true }));

// ── Set this to the email of the Paying Officer account ──
const TARGET_EMAIL = 'kushan@gmail.com';

async function main() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  console.log('Connected to MongoDB\n');

  const user = await User.findOne({ email: TARGET_EMAIL });
  if (!user) {
    console.log(`❌ No user found with email: ${TARGET_EMAIL}`);
    await mongoose.disconnect();
    return;
  }

  console.log(`Found user: ${user.name} | Role: ${user.role} | Status: ${user.status}`);

  await User.updateOne(
    { email: TARGET_EMAIL },
    { $set: { role: 'paying_officer', status: 'approved', isApproved: true } }
  );

  console.log(`\n✅ Successfully updated:`);
  console.log(`   Role:   user → paying_officer`);
  console.log(`   Status: ${user.status} → approved`);
  console.log(`\n${user.name} can now log in as a Paying Officer.`);

  await mongoose.disconnect();
}

main().catch(e => { console.error('Error:', e.message); process.exit(1); });
