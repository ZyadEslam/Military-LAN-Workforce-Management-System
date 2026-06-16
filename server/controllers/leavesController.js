const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');
const dateUtils = require('../utils/dateUtils');
const { emitDashboardRefresh } = require('../socket');

async function getAll(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const soldierMap = new Map(data.soldiers.map((soldier) => [soldier.id, soldier]));
    const { soldierId, month, year, date } = req.query;

    const requestedSoldierId = req.user.role === 'soldier'
      ? req.user.id
      : soldierId;

    let leaves = [...data.leaves];

    if (requestedSoldierId) {
      leaves = leaves.filter((leave) => leave.soldierId === requestedSoldierId);
    }

    if (month && year) {
      const bounds = dateUtils.getMonthBounds(year, month);
      leaves = leaves.filter((leave) => {
        const from = dateUtils.toDateOnly(leave.from);
        const to = dateUtils.toDateOnly(leave.to);

        return from && to && from <= bounds.end && to >= bounds.start;
      });
    }

    if (date) {
      leaves = leaves.filter((leave) => validators.isDateALeaveDay(date, leave.from, leave.to));
    }

    const withSoldiers = leaves.map((leave) => {
      const soldier = soldierMap.get(leave.soldierId);
      return {
        ...leave,
        soldierName: (soldier && soldier.name) || 'محذوف',
        leaveDays: validators.calculateDays(leave.from, leave.to)
      };
    });

    res.json({ success: true, data: withSoldiers });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const leave = data.leaves.find((item) => item.id === req.params.id);

    if (!leave) {
      return res.status(404).json({ success: false, message: 'الإجازة غير موجودة' });
    }

    if (req.user.role === 'soldier' && leave.soldierId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'غير مسموح بعرض هذا السجل' });
    }

    const soldier = data.soldiers.find((item) => item.id === leave.soldierId);
    res.json({
      success: true,
      data: { ...leave, soldierName: (soldier && soldier.name) || 'محذوف' }
    });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const leave = await jsonStorage.updateData((data) => {
      const index = data.leaves.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('الإجازة غير موجودة');
        error.status = 404;
        throw error;
      }

      const removedLeave = data.leaves[index];
      data.leaves.splice(index, 1);
      return { response: removedLeave };
    });

    await jsonStorage.logActivity('DELETE_LEAVE', leave.id);

    emitDashboardRefresh();

    res.json({ success: true, message: 'تم حذف الإجازة بنجاح' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getById, remove };
