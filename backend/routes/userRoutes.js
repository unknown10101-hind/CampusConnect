const express = require('express');
const userController = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/dashboard', userController.getUserDashboard);
router.get('/mention-suggestions', userController.getMentionSuggestions);
router.get('/profile', userController.getProfile);
router.put('/profile', upload.single('profileImage'), userController.updateProfile);
router.put('/change-password', userController.changePassword);

module.exports = router;
