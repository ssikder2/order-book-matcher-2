// Small display helpers. Prices are stored as whole cents everywhere
// so that adding and comparing them never runs into rounding errors.

export function formatPrice(cents) {
  return '$' + (cents / 100).toFixed(2);
}

export function toCents(dollars) {
  return Math.round(Number(dollars) * 100);
}

// "14:03:27.512" — milliseconds matter when you are watching a rate limit.
export function formatTime(ms) {
  const date = new Date(ms);
  const clock = date.toLocaleTimeString([], { hour12: false });
  return clock + '.' + String(date.getMilliseconds()).padStart(3, '0');
}
