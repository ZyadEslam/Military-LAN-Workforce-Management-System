const express = require('express');
const router = express.Router();
const printController = require('../controllers/printController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate);
router.use(requireAdmin);
router.get('/monthly-leave/:year/:month', printController.monthlyLeaveReport);
router.get('/active-soldiers', printController.activeSoldiersReport);
router.get('/assistant-schedule', printController.assistantScheduleReport);

module.exports = router;
