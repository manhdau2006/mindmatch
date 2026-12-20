const dayMs = 86400000;
const offsetMs = 7 * 3600000;

// Represent Vietnam calendar dates as UTC midnight (independent of host timezone).
export function weekDates(offset = 0, now = new Date()) {
  const local = new Date(+now + offsetMs);
  const date = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const monday = date - ((local.getUTCDay() || 7) - 1) * dayMs + offset * 7 * dayMs;
  return Array.from({ length: 7 }, (_, i) => new Date(monday + i * dayMs));
}

export function bookingsOnDay(bookings, date, now = new Date()) {
  const dateKey = date.toISOString().slice(0, 10);
  const weekday = date.getUTCDay() || 7;
  const dayStart = +date - offsetMs;
  return bookings.filter((booking) => {
    if (booking.status !== "confirmed" &&
        (!["pending_tutor", "held"].includes(booking.status) || +new Date(booking.expiresAt) <= +now)) return false;
    if (booking.kind === "recurring_class") {
      return booking.recurrenceWeekdays.includes(weekday) &&
        booking.recurrenceStart.slice(0, 10) <= dateKey &&
        (!booking.recurrenceEnd || booking.recurrenceEnd.slice(0, 10) >= dateKey);
    }
    return booking.slot && +new Date(booking.slot.startsAt) < dayStart + dayMs &&
      +new Date(booking.slot.endsAt) > dayStart;
  }).sort((a, b) => {
    const start = (booking) => booking.kind === "recurring_class"
      ? booking.startTime
      : new Date(+new Date(booking.slot.startsAt) + offsetMs).toISOString().slice(11, 16);
    return start(a).localeCompare(start(b));
  });
}
