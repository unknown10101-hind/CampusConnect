const express = require('express');
const commentController = require('../controllers/commentController');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.post('/', commentController.createComment);
router.get('/:reportId', commentController.getCommentsByReport);
router.delete('/:id', commentController.deleteComment);
router.post('/:id/report', commentController.reportComment);
router.put('/:id/moderate', requireAdmin, commentController.moderateComment);

module.exports = router;
