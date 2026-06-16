const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

function parseDateInput(value) {
  if (value instanceof Date) {
    return new Date(value.getTime());
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const match = DATE_ONLY_PATTERN.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toDateOnly(value) {
  const date = parseDateInput(value);
  if (!date) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDateOnly(value) {
  const date = toDateOnly(value);
  if (!date) return '';

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function getTodayDateString() {
  return formatDateOnly(new Date());
}

function getNowIsoString() {
  return new Date().toISOString();
}

function addDays(value, days) {
  const date = toDateOnly(value);
  if (!date) return null;
  date.setDate(date.getDate() + Number(days || 0));
  return date;
}

function compareDateOnly(left, right) {
  const leftDate = toDateOnly(left);
  const rightDate = toDateOnly(right);
  if (!leftDate || !rightDate) return Number.NaN;
  return leftDate.getTime() - rightDate.getTime();
}

function isValidDateOnlyString(value) {
  return typeof value === 'string' && DATE_ONLY_PATTERN.test(value.trim()) && Boolean(toDateOnly(value));
}

function getMonthBounds(year, month) {
  const start = new Date(Number(year), Number(month) - 1, 1);
  start.setHours(0, 0, 0, 0);

  const end = new Date(Number(year), Number(month), 0);
  end.setHours(0, 0, 0, 0);

  return { start, end };
}

function differenceInCalendarDays(startValue, endValue) {
  const start = toDateOnly(startValue);
  const end = toDateOnly(endValue);
  if (!start || !end) return Number.NaN;
  return Math.round((end.getTime() - start.getTime()) / DAY_IN_MS);
}

function isSameMonth(value, year, month) {
  const date = parseDateInput(value);
  if (!date) return false;
  return date.getFullYear() === Number(year) && date.getMonth() + 1 === Number(month);
}

function getDateTimestamp(value) {
  const date = toDateOnly(value);
  return date ? date.getTime() : Number.NaN;
}

module.exports = {
  addDays,
  compareDateOnly,
  differenceInCalendarDays,
  formatDateOnly,
  getDateTimestamp,
  getMonthBounds,
  getNowIsoString,
  getTodayDateString,
  isSameMonth,
  isValidDateOnlyString,
  parseDateInput,
  toDateOnly
};
