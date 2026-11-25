export const formatINR = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Dates are stored as UTC midnight, so they must be displayed in UTC.
// Otherwise a timezone shift could show 19 Nov as 18 Nov.
export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-';

// Date -> "YYYY-MM-DD" in the user's LOCAL time, for <input type="date">.
export const toInputDate = (d) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};