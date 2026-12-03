const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

// "12 Des 2026" or "12 Des 2026 – 14 Des 2026"; accepts ISO strings from the API
export function formatDateRange(start, end) {
  const from = dateFormat.format(new Date(start))
  if (!end) return from
  const to = dateFormat.format(new Date(end))
  return from === to ? from : `${from} – ${to}`
}
