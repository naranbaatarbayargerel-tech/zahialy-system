const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ulaanbaatar', year: 'numeric', month: '2-digit', day: '2-digit' });

function rangeStart(range, now = new Date()) {
  const start = new Date(`${dateFormat.format(now)}T00:00:00+08:00`);
  start.setUTCDate(start.getUTCDate() - (range === '30d' ? 29 : 6));
  return start;
}

function reservationTrend(reservations, range, now = new Date()) {
  const days = range === '30d' ? 30 : 7;
  const start = rangeStart(range, now);
  const counts = new Map();
  for (const reservation of reservations) {
    const key = dateFormat.format(new Date(reservation.createdAt));
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    const key = dateFormat.format(date);
    return { date: key, reservations: counts.get(key) || 0 };
  });
}

module.exports = { rangeStart, reservationTrend };
