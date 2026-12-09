const express = require('express');
const router = express.Router();
const { createReport, updateReport, getGuideOptions, getMyReports, getLocationOptions } = require('../controllers/reportController');
const { verifyToken } = require('../middleware/authMiddleware');

router.use(verifyToken);
router.get('/locations', getLocationOptions);
router.get('/guide-options', getGuideOptions);
router.get('/my-reports', getMyReports);
router.post('/', createReport);
router.put('/:report_id', updateReport);

module.exports = router;