const express = require('express');
const claimController = require('../controllers/claimController');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(requireAuth);

router.post('/', upload.array('proofImages', 3), claimController.createClaim);
router.get('/my-claims', claimController.getMyClaims);
router.get('/:id', claimController.getClaimById);
router.put('/:id/review', requireAdmin, claimController.reviewClaim);

module.exports = router;
