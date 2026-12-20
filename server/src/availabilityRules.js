import { calendarDate, occurrenceAt, vietnamDate } from "./recurrence.js";

const dayMs = 86400000;

// Only future or ongoing occurrences must remain inside the tutor's weekly offer.
export function preservesBooking(schedule, booking, now = new Date()) {
  const today = calendarDate(vietnamDate(now));
  const first = Math.max(+today, +new Date(booking.recurrenceStart));
  const last = booking.recurrenceEnd ? +new Date(booking.recurrenceEnd) : Infinity;
  for (const day of booking.recurrenceWeekdays) {
    const offset = (day - (new Date(first).getUTCDay() || 7) + 7) % 7;
    let date = new Date(first + offset * dayMs);
    if (occurrenceAt(date, booking.endTime) <= now) {
      date = new Date(+date + 7 * dayMs);
    }
    if (+date > last) continue;
    if (!schedule.weekdays.includes(day) ||
        schedule.startTime > booking.startTime ||
        schedule.endTime < booking.endTime) return false;
  }
  return true;
}
