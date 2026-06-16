const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');
const dateUtils = require('../utils/dateUtils');
const { sanitizeSoldierResponse } = require('../utils/sanitize');

const DAY_NAMES = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة'
};

function sortByConscription(left, right) {
  return dateUtils.getDateTimestamp(left.conscriptionDate) - dateUtils.getDateTimestamp(right.conscriptionDate);
}

async function monthlyLeaveReport(req, res, next) {
  try {
    const { month, year } = req.params;
    const numericMonth = parseInt(month, 10);
    const numericYear = parseInt(year, 10);
    const bounds = dateUtils.getMonthBounds(numericYear, numericMonth);
    const data = await jsonStorage.readData();
    const soldierMap = new Map(data.soldiers.map((soldier) => [soldier.id, soldier]));

    const leaves = data.leaves.filter((leave) => {
      const from = dateUtils.toDateOnly(leave.from);
      const to = dateUtils.toDateOnly(leave.to);
      return from && to && from <= bounds.end && to >= bounds.start;
    });

    const reportRows = leaves.map((leave) => ({
      ...leave,
      soldierName: soldierMap.get(leave.soldierId)?.name || 'محذوف',
      days: validators.calculateDays(leave.from, leave.to)
    }));

    res.json({
      success: true,
      data: {
        month: numericMonth,
        year: numericYear,
        leaves: reportRows,
        total: reportRows.length
      }
    });
  } catch (err) {
    next(err);
  }
}

async function activeSoldiersReport(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const today = dateUtils.getTodayDateString();
    const onLeaveIds = new Set(
      data.leaves
        .filter((leave) => validators.isDateALeaveDay(today, leave.from, leave.to))
        .map((leave) => leave.soldierId)
    );

    const active = data.soldiers
      .filter((soldier) => !onLeaveIds.has(soldier.id))
      .map((soldier) => ({ ...sanitizeSoldierResponse(soldier), status: 'present' }))
      .sort(sortByConscription);

    const onLeave = data.soldiers
      .filter((soldier) => onLeaveIds.has(soldier.id))
      .map((soldier) => ({ ...sanitizeSoldierResponse(soldier), status: 'on_leave' }))
      .sort(sortByConscription);

    res.json({
      success: true,
      data: {
        active,
        onLeave,
        activeCount: active.length,
        onLeaveCount: onLeave.length,
        total: data.soldiers.length
      }
    });
  } catch (err) {
    next(err);
  }
}

async function assistantScheduleReport(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const schedule = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map((day) => ({
      day,
      dayAr: DAY_NAMES[day],
      assistants: data.assistants.filter((assistant) => (assistant.workDays || []).includes(day))
    }));

    res.json({
      success: true,
      data: { schedule }
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  monthlyLeaveReport,
  activeSoldiersReport,
  assistantScheduleReport
};
