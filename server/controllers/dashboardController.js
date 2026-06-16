const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');
const dateUtils = require('../utils/dateUtils');

const WORK_TYPES = {
  daily: 'التشغيل اليومي',
  period_first: 'الدفع الأول',
  period_second: 'الدفع الثاني'
};

const DAY_NAMES = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة'
};

function buildSoldierMap(soldiers) {
  return new Map(soldiers.map((soldier) => [soldier.id, soldier]));
}

function sortByConscription(left, right) {
  return dateUtils.getDateTimestamp(left.conscriptionDate) - dateUtils.getDateTimestamp(right.conscriptionDate);
}

function getCurrentDayKey() {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date()).toLowerCase();
}

async function getAnalytics(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const today = dateUtils.getTodayDateString();
    const tomorrow = dateUtils.formatDateOnly(dateUtils.addDays(today, 1));
    const soldierMap = buildSoldierMap(data.soldiers);
    const totalSoldiers = data.soldiers.length;
    const onLeaveToday = data.leaves.filter((leave) => validators.isDateALeaveDay(today, leave.from, leave.to));
    const onLeaveIds = new Set(onLeaveToday.map((leave) => leave.soldierId));
    const todayDayKey = getCurrentDayKey();
    const assistantsOnDutyToday = data.assistants.filter((assistant) => (assistant.workDays || []).includes(todayDayKey));

    const onLeaveSoldiers = data.soldiers
      .filter((soldier) => onLeaveIds.has(soldier.id))
      .sort(sortByConscription)
      .map((soldier) => ({
        id: soldier.id,
        name: soldier.name,
        workType: soldier.workType || 'daily',
        leave: onLeaveToday.find((leave) => leave.soldierId === soldier.id)
      }));

    const presentCount = totalSoldiers - onLeaveIds.size;
    const presentPercent = totalSoldiers > 0 ? Math.round((presentCount / totalSoldiers) * 100) : 0;

    const byWorkType = {};
    ['daily', 'period_first', 'period_second'].forEach((workType) => {
      const soldiersOfType = data.soldiers.filter((soldier) => (soldier.workType || 'daily') === workType);
      const onLeaveOfType = soldiersOfType.filter((soldier) => onLeaveIds.has(soldier.id));
      const presentOfType = soldiersOfType.filter((soldier) => !onLeaveIds.has(soldier.id));

      byWorkType[workType] = {
        workTypeAr: WORK_TYPES[workType],
        total: soldiersOfType.length,
        present: presentOfType.length,
        onLeave: onLeaveOfType.length,
        presentList: presentOfType
          .sort(sortByConscription)
          .map((soldier) => ({ id: soldier.id, name: soldier.name })),
        onLeaveList: onLeaveOfType
          .sort(sortByConscription)
          .map((soldier) => ({
            id: soldier.id,
            name: soldier.name,
            leave: onLeaveToday.find((leave) => leave.soldierId === soldier.id)
          }))
      };
    });

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

    const leavesPerDay = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dayStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      leavesPerDay.push({
        day,
        date: dayStr,
        count: data.leaves.filter((leave) => validators.isDateALeaveDay(dayStr, leave.from, leave.to)).length
      });
    }

    const leaveCountPerSoldier = {};
    data.leaves.forEach((leave) => {
      leaveCountPerSoldier[leave.soldierId] = (leaveCountPerSoldier[leave.soldierId] || 0) + 1;
    });

    const soldierLeaveStats = data.soldiers
      .map((soldier) => ({
        id: soldier.id,
        name: soldier.name,
        workType: soldier.workType || 'daily',
        count: leaveCountPerSoldier[soldier.id] || 0
      }))
      .sort((left, right) => right.count - left.count);

    const departedToday = data.leaves
      .filter((leave) => leave.from === today)
      .map((leave) => {
        const soldier = soldierMap.get(leave.soldierId);
        return {
          id: leave.soldierId,
          name: (soldier && soldier.name) || 'محذوف',
          workType: soldier ? (soldier.workType || 'daily') : 'daily',
          to: leave.to,
          type: leave.type
        };
      });

    const returnedToday = data.leaves
      .filter((leave) => leave.to === today)
      .map((leave) => {
        const soldier = soldierMap.get(leave.soldierId);
        return {
          id: leave.soldierId,
          name: (soldier && soldier.name) || 'محذوف',
          workType: soldier ? (soldier.workType || 'daily') : 'daily',
          from: leave.from,
          type: leave.type
        };
      });

    const returnTomorrow = data.leaves
      .filter((leave) => leave.to === tomorrow)
      .map((leave) => {
        const soldier = soldierMap.get(leave.soldierId);
        return {
          id: leave.soldierId,
          name: (soldier && soldier.name) || 'محذوف',
          workType: soldier ? (soldier.workType || 'daily') : 'daily',
          from: leave.from,
          type: leave.type
        };
      });

    const assistantSchedule = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map((day) => ({
      day,
      dayAr: DAY_NAMES[day],
      assistants: data.assistants
        .filter((assistant) => (assistant.workDays || []).includes(day))
        .map((assistant) => ({
          id: assistant.id,
          name: assistant.name,
          phone: assistant.phone,
          workDays: assistant.workDays || []
        }))
    }));

    const requestStatusCounts = data.leaveRequests.reduce((acc, request) => {
      acc.total += 1;
      acc[request.status] = (acc[request.status] || 0) + 1;
      return acc;
    }, { total: 0, pending: 0, approved: 0, rejected: 0 });

    res.json({
      success: true,
      data: {
        soldiersPresentToday: { count: presentCount, percent: presentPercent, total: totalSoldiers },
        soldiersOnLeaveToday: { count: onLeaveSoldiers.length, soldiers: onLeaveSoldiers },
        byWorkType,
        leavesPerDay,
        leaveCountPerSoldier: soldierLeaveStats,
        departedToday,
        returnedToday,
        returnTomorrow,
        pendingLeaveRequests: requestStatusCounts.pending,
        requestStatusCounts,
        assistantsTotal: data.assistants.length,
        assistantsOnDutyToday: {
          day: todayDayKey,
          dayAr: DAY_NAMES[todayDayKey] || todayDayKey,
          assistants: assistantsOnDutyToday.map((assistant) => ({
            id: assistant.id,
            name: assistant.name,
            phone: assistant.phone,
            workDays: assistant.workDays || []
          }))
        },
        assistantSchedule
      }
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAnalytics };
