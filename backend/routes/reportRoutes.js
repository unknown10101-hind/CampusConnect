const express = require('express');
const reportController = require('../controllers/reportController');
const { requireAuth } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', requireAuth, reportController.getReports);
router.get('/my-reports', requireAuth, reportController.getMyReports);
router.post('/lost', requireAuth, upload.single('image'), reportController.createLostReport);
router.post('/found', requireAuth, upload.single('image'), reportController.createFoundReport);
router.post('/:id/flag', requireAuth, reportController.flagReport);
router.get('/:id', requireAuth, reportController.getReportById);
router.put('/:id', requireAuth, upload.single('image'), reportController.updateReport);
router.delete('/:id', requireAuth, reportController.deleteReport);

module.exports = router;
