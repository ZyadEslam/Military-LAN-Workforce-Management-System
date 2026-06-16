const express = require('express');
const router = express.Router();
const leaveRequestsController = require('../controllers/leaveRequestsController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate);
router.get('/', leaveRequestsController.getAll);
router.get('/:id', leaveRequestsController.getById);
router.post('/', leaveRequestsController.create);

router.use(requireAdmin);
router.post('/:id/approve', leaveRequestsController.approve);
router.post('/:id/reject', leaveRequestsController.reject);

module.exports = router;
