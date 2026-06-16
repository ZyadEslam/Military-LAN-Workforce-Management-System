const dateUtils = require('./dateUtils');

const VALID_WORK_TYPES = ['daily', 'period_first', 'period_second'];
const VALID_DAYS = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

function sanitize(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim();
}

function validatePassword(password) {
  const errors = [];

  if (typeof password !== 'string' || password.length < 6) {
    errors.push('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
  } else if (password.length > 128) {
    errors.push('كلمة المرور طويلة جداً');
  }

  return { valid: errors.length === 0, errors };
}

function validateSoldier(data) {
  const errors = [];

  if (!data.name || typeof data.name !== 'string') {
    errors.push('الاسم مطلوب');
  } else if (data.name.length > 100) {
    errors.push('الاسم طويل جداً');
  }

  if (!data.username || typeof data.username !== 'string') {
    errors.push('اسم المستخدم مطلوب');
  } else if (data.username.length < 3 || data.username.length > 40) {
    errors.push('اسم المستخدم يجب أن يكون بين 3 و40 حرفاً');
  }

  if (!data.position || typeof data.position !== 'string') {
    errors.push('التوظيف أو المنصب مطلوب');
  }

  if (!data.conscriptionDate || !dateUtils.isValidDateOnlyString(data.conscriptionDate)) {
    errors.push('تاريخ التجنيد غير صحيح');
  }

  if (!data.workType || !VALID_WORK_TYPES.includes(data.workType)) {
    errors.push('نوع التشغيل غير صحيح');
  }

  if (data.phone && (typeof data.phone !== 'string' || data.phone.length > 20)) {
    errors.push('رقم الهاتف غير صحيح');
  }

  if (data.education && typeof data.education !== 'string') {
    errors.push('المؤهل غير صحيح');
  }

  return { valid: errors.length === 0, errors };
}

function validateLeaveRequest(data) {
  const errors = [];

  if (!data.soldierId) {
    errors.push('معرف المجند مطلوب');
  }

  if (!data.type || typeof data.type !== 'string') {
    errors.push('نوع الإجازة مطلوب');
  } else if (data.type.length > 60) {
    errors.push('نوع الإجازة طويل جداً');
  }

  if (!data.from || !dateUtils.isValidDateOnlyString(data.from)) {
    errors.push('تاريخ البداية غير صحيح');
  }

  if (!data.to || !dateUtils.isValidDateOnlyString(data.to)) {
    errors.push('تاريخ النهاية غير صحيح');
  }

  if (data.from && data.to) {
    const comparison = dateUtils.compareDateOnly(data.from, data.to);
    if (Number.isNaN(comparison)) {
      errors.push('التواريخ غير صحيحة');
    } else if (comparison > 0) {
      errors.push('تاريخ النهاية يجب أن يكون بعد أو مساوياً لتاريخ البداية');
    }
  }

  return { valid: errors.length === 0, errors };
}

function validateAssistant(data) {
  const errors = [];

  if (!data.name || typeof data.name !== 'string') {
    errors.push('الاسم مطلوب');
  } else if (data.name.length > 100) {
    errors.push('الاسم طويل جداً');
  }

  if (data.phone && (typeof data.phone !== 'string' || data.phone.length > 20)) {
    errors.push('رقم الهاتف غير صحيح');
  }

  const days = Array.isArray(data.workDays) ? data.workDays : [];
  const invalidDays = days.filter((day) => !VALID_DAYS.includes(day));
  const uniqueDays = new Set(days);

  if (invalidDays.length > 0) {
    errors.push('أيام العمل غير صحيحة');
  }

  if (days.length !== 3 || uniqueDays.size !== 3) {
    errors.push('يجب اختيار 3 أيام عمل مختلفة');
  }

  return { valid: errors.length === 0, errors };
}

function calculateDays(fromDate, toDate) {
  const difference = dateUtils.differenceInCalendarDays(fromDate, toDate);
  if (Number.isNaN(difference)) return 0;

  const inclusiveDays = difference + 1;
  return Math.max(0, inclusiveDays - 2);
}

function dateInLeaveRange(date, from, to) {
  const comparedFrom = dateUtils.compareDateOnly(date, from);
  const comparedTo = dateUtils.compareDateOnly(date, to);
  if (Number.isNaN(comparedFrom) || Number.isNaN(comparedTo)) return false;
  return comparedFrom >= 0 && comparedTo < 0;
}

function isDateALeaveDay(date, from, to) {
  const comparedFrom = dateUtils.compareDateOnly(date, from);
  const comparedTo = dateUtils.compareDateOnly(date, to);
  if (Number.isNaN(comparedFrom) || Number.isNaN(comparedTo)) return false;
  return comparedFrom > 0 && comparedTo < 0;
}

function datesOverlap(from1, to1, from2, to2) {
  const leftStart = dateUtils.getDateTimestamp(from1);
  const leftEnd = dateUtils.getDateTimestamp(to1);
  const rightStart = dateUtils.getDateTimestamp(from2);
  const rightEnd = dateUtils.getDateTimestamp(to2);

  if ([leftStart, leftEnd, rightStart, rightEnd].some(Number.isNaN)) {
    return false;
  }

  return leftStart <= rightEnd && rightStart <= leftEnd;
}

function dateInRange(date, from, to) {
  const comparedFrom = dateUtils.compareDateOnly(date, from);
  const comparedTo = dateUtils.compareDateOnly(date, to);
  if (Number.isNaN(comparedFrom) || Number.isNaN(comparedTo)) return false;
  return comparedFrom >= 0 && comparedTo <= 0;
}

module.exports = {
  sanitize,
  validatePassword,
  validateSoldier,
  validateLeaveRequest,
  validateAssistant,
  calculateDays,
  datesOverlap,
  dateInRange,
  dateInLeaveRange,
  isDateALeaveDay
};
