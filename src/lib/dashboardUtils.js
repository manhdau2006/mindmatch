import { bookingsOnDay } from './availabilityCalendar.js';

const day = 86400000;
const offset = 7 * 3600000;
const midnight = ms => Math.floor((ms + offset) / day) * day;

export function formatVietnam(ms, options) {
  return Number.isFinite(ms)
    ? new Intl.DateTimeFormat('vi-VN', { ...options, timeZone: 'Asia/Ho_Chi_Minh' }).format(ms)
    : '';
}

export const time = ms => formatVietnam(ms, { hour: '2-digit', minute: '2-digit' });
export const shortDate = ms => formatVietnam(ms, { day: '2-digit', month: '2-digit' });

export function greeting(now) {
  const hour = new Date(now + offset).getUTCHours();
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 14) return 'Chào buổi trưa';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function occurrences(booking, now) {
  if (booking.kind !== 'recurring_class') {
    const start = Date.parse(booking.slot?.startsAt);
    return start > now ? [{ booking, start, end: Date.parse(booking.slot.endsAt) }] : [];
  }

  const { recurrenceStart, recurrenceEnd, recurrenceWeekdays, startTime, endTime } = booking;
  if (!Array.isArray(recurrenceWeekdays) || typeof recurrenceStart !== 'string') return [];
  if (recurrenceEnd != null && typeof recurrenceEnd !== 'string') return [];
  const first = Math.max(midnight(now), Date.parse(recurrenceStart.slice(0, 10)));
  const last = recurrenceEnd ? Date.parse(recurrenceEnd.slice(0, 10)) : Infinity;
  const result = [];
  // Three weeks suffice even if today's only weekly slot has already passed.
  for (let date = first; date <= last && date <= first + 21 * day && result.length < 3; date += day) {
    const calendarDay = new Date(date);
    if (!bookingsOnDay([booking], calendarDay).length) continue;
    const at = clock => Date.parse(calendarDay.toISOString().slice(0, 10) + 'T' + clock + '+07:00');
    const start = at(startTime);
    if (start > now) result.push({ booking, start, end: at(endTime) });
  }
  return result;
}

export function summarizeBookings(bookings, now) {
  const sessions = [];
  const pending = [];
  const confirmed = [];
  let completed = 0;
  for (const booking of bookings) {
    if (booking.status === 'completed') completed++;
    if (booking.status === 'pending_tutor' && Date.parse(booking.expiresAt) > now) pending.push(booking);
    if (booking.status !== 'confirmed') continue;
    const future = occurrences(booking, now);
    if (future.length) confirmed.push(booking);
    sessions.push(...future);
  }
  sessions.sort((a, b) => a.start - b.start);
  pending.sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt));
  const confirmedTime = b => Date.parse(b.confirmedAt || b.updatedAt || b.createdAt) || 0;
  confirmed.sort((a, b) => confirmedTime(b) - confirmedTime(a));
  return {
    upcoming: confirmed.length, completed, pending: pending.length,
    today: sessions.filter(s => midnight(s.start) === midnight(now)).length,
    sessions: sessions.slice(0, 3),
    activity: [...pending, ...confirmed].slice(0, 3),
  };
}

export function recentConversations(list) {
  return list.map(chat => ({
    ...chat, activity: Date.parse(chat.lastMessage?.createdAt) || Date.parse(chat.updatedAt) || 0,
  })).sort((a, b) => b.activity - a.activity).slice(0, 3);
}
