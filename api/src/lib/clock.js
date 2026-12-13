'use strict';
// Berlin calendar day as YYYY-MM-DD. DEV_TODAY only works when APP_ENV=dev (tests, local demo).
function today() {
  if (process.env.APP_ENV === 'dev' && /^\d{4}-\d{2}-\d{2}$/.test(process.env.DEV_TODAY || '')) return process.env.DEV_TODAY;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function daysBetween(fromDate, toDate) {
  const a = Date.parse(fromDate + 'T00:00:00Z');
  const b = Date.parse(toDate + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}
module.exports = { today, daysBetween };
