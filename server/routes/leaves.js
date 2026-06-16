const express = require('express');
const router = express.Router();
const leavesController = require('../controllers/leavesController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate);
router.get('/', leavesController.getAll);
router.get('/:id', leavesController.getById);

router.use(requireAdmin);
router.delete('/:id', leavesController.remove);

module.exports = router;
