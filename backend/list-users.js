/**
 * list-users.js – shows all non-admin users and their role + status
 */
require('dotenv').config();
const mongoose = require('mongoose');

const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: String, role: String, status: String,
  isApproved: Boolean, serviceNumber: String,
}, { timestamps: true }));

async function main() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  const users = await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).lean();
  console.log('\nAll non-admin users:\n');
  users.forEach(u => {
    console.log(`  Name: ${u.name}`);
    console.log(`  Email: ${u.email}`);
    console.log(`  Role: ${u.role}`);
    console.log(`  Status: ${u.status} | isApproved: ${u.isApproved}`);
    console.log(`  EMP ID: ${u.serviceNumber || 'N/A'}`);
    console.log('  ---');
  });
  await mongoose.disconnect();
}
main().catch(e => { console.error(e.message); process.exit(1); });
