const express = require('express');
const router = express.Router();
const soldiersController = require('../controllers/soldiersController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate);
router.use(requireAdmin);
router.get('/', soldiersController.getAll);
router.get('/:id', soldiersController.getById);
router.post('/', soldiersController.create);
router.put('/:id', soldiersController.update);
router.delete('/:id', soldiersController.remove);

module.exports = router;
