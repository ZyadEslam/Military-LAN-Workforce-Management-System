const express = require('express');
const router = express.Router();
const assistantsController = require('../controllers/assistantsController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate);
router.use(requireAdmin);
router.get('/', assistantsController.getAll);
router.get('/schedule', assistantsController.getWeeklySchedule);
router.get('/:id', assistantsController.getById);
router.post('/', assistantsController.create);
router.put('/:id', assistantsController.update);
router.delete('/:id', assistantsController.remove);

module.exports = router;
