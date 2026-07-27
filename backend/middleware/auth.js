const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'No token, access denied' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid token' });
  }
};

const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Admin only.' });
  }
};

const payingOfficer = (req, res, next) => {
  if (req.user && req.user.role === 'paying_officer') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Paying Officer only.' });
  }
};

module.exports = auth;
module.exports.auth = auth;
module.exports.admin = admin;
module.exports.payingOfficer = payingOfficer;
