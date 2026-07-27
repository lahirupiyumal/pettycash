/**
 * approve-paying-officer.js
 * Run once to approve any pending paying_officer accounts.
 * Usage: node approve-paying-officer.js
 */
require('dotenv').config();
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  role: String,
  status: String,
  isApproved: Boolean,
  serviceNumber: String,
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

async function main() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Find all pending paying_officer accounts
  const pending = await User.find({ role: 'paying_officer', status: 'pending' });

  if (pending.length === 0) {
    console.log('No pending Paying Officer accounts found.');
    await mongoose.disconnect();
    return;
  }

  console.log(`Found ${pending.length} pending Paying Officer account(s):\n`);
  pending.forEach(u => {
    console.log(`  - ${u.name} | ${u.email} | EMP ID: ${u.serviceNumber || 'N/A'}`);
  });

  // Approve all of them
  const result = await User.updateMany(
    { role: 'paying_officer', status: 'pending' },
    { $set: { status: 'approved', isApproved: true } }
  );

  console.log(`\n✅ Approved ${result.modifiedCount} account(s) successfully.`);
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
