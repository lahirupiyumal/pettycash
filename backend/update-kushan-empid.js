/**
 * update-kushan-empid.js
 * Updates kushan@gmail.com with an Employee ID (serviceNumber).
 */
require('dotenv').config();
const mongoose = require('mongoose');

const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: String, role: String, status: String,
  isApproved: Boolean, serviceNumber: String,
}, { timestamps: true }));

async function main() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  
  const user = await User.findOne({ email: 'kushan@gmail.com' });
  if (!user) {
    console.log('User kushan@gmail.com not found');
    await mongoose.disconnect();
    return;
  }

  // Set serviceNumber to 6196 or keep existing if any
  const empId = user.serviceNumber || '6196';

  await User.updateOne(
    { email: 'kushan@gmail.com' },
    { $set: { serviceNumber: empId, role: 'paying_officer', status: 'approved', isApproved: true } }
  );

  console.log(`✅ Updated kushan@gmail.com with Employee ID: ${empId}`);
  await mongoose.disconnect();
}

main().catch(err => { console.error(err); process.exit(1); });
