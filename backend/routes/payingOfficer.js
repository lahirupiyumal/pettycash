const router = require('express').Router();
const { auth, payingOfficer } = require('../middleware/auth');
const { getMyRecords, submitRecord } = require('../controllers/payingOfficerController');

// Both endpoints require: valid JWT (auth) + role === 'paying_officer' (payingOfficer)
router.get('/my-records', auth, payingOfficer, getMyRecords);
router.post('/submit', auth, payingOfficer, submitRecord);

module.exports = router;
