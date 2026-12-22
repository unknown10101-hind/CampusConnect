const express = require('express');
const adminController = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.getUsers);
router.put('/users/:id', adminController.updateUserAccount);
router.get('/reports', adminController.getReports);
router.get('/matches', adminController.getMatches);
router.post('/matches/scan', adminController.runAiMatchScan);
router.put('/matches/:id', adminController.updateMatchStatus);
router.get('/ai-health', adminController.getAiHealth);
router.get('/claims', adminController.getClaims);
router.get('/comments', adminController.getComments);
router.get('/logs', adminController.getLogs);

module.exports = router;
