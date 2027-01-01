export function money(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

export function statusLabel(g) {
  if (g.status === 'deal') return 'Deal ready';
  if (g.status === 'quoting') return 'Quotes in progress';
  if (g.status === 'full') return 'Group full';
  if (!g.live) return 'Waitlist';
  const left = g.target - g.count;
  return left <= 0 ? 'Group full' : left + (left === 1 ? ' seat left' : ' seats left');
}

export function digitsOnly(v) {
  return String(v || '').replace(/\D/g, '');
}

// Accepts 10 digits (adds +91) or a full number with country code.
export function toE164(v) {
  const d = digitsOnly(v);
  if (d.length === 10) return '+91' + d;
  return '+' + d;
}
