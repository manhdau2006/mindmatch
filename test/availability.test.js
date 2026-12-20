import test from "node:test";
import assert from "node:assert/strict";
import { weekDates, bookingsOnDay } from "../src/lib/availabilityCalendar.js";
import { preservesBooking } from "../server/src/availabilityRules.js";

const now = new Date("2026-12-21T12:30:00Z"); // Monday, 19:30 in Vietnam.
const booking = {
  id: "class", kind: "recurring_class", status: "confirmed",
  recurrenceWeekdays: [1, 3], recurrenceStart: "2026-12-21T00:00:00Z",
  recurrenceEnd: "2026-12-30T00:00:00Z", startTime: "19:00", endTime: "20:00",
};
const fullSchedule = { weekdays: [1, 3, 5], startTime: "18:00", endTime: "21:00" };

test("weekly calendar starts on Vietnamese Monday even before UTC Monday", () => {
  const dates = weekDates(0, new Date("2026-12-20T18:00:00Z"));
  assert.equal(dates[0].toISOString().slice(0, 10), "2026-12-21");
  assert.equal(dates[6].toISOString().slice(0, 10), "2026-12-27");
  assert.equal(weekDates(1, now)[0].toISOString().slice(0, 10), "2026-12-28");
});

test("calendar includes only active bookings inside their recurrence dates", () => {
  const pending = { ...booking, id: "pending", status: "pending_tutor", expiresAt: "2026-12-22T00:00:00Z" };
  const expired = { ...pending, id: "expired", expiresAt: "2026-12-21T00:00:00Z" };
  const rejected = { ...booking, id: "rejected", status: "rejected" };
  const list = [booking, pending, expired, rejected];
  assert.deepEqual(bookingsOnDay(list, weekDates(0, now)[0], now).map((b) => b.id), ["class", "pending"]);
  assert.equal(bookingsOnDay(list, weekDates(0, now)[1], now).length, 0);
  assert.equal(bookingsOnDay(list, weekDates(2, now)[0], now).length, 0);
});

test("schedule changes must preserve all future or ongoing recurring classes", () => {
  assert.equal(preservesBooking(fullSchedule, booking, now), true);
  assert.equal(preservesBooking({ ...fullSchedule, weekdays: [3] }, booking, now), false);
  assert.equal(preservesBooking({ ...fullSchedule, endTime: "19:30" }, booking, now), false);
  assert.equal(preservesBooking({ ...fullSchedule, startTime: "19:00", endTime: "20:00" }, booking, now), true);
});

test("a fully finished recurring class does not restrict a schedule change", () => {
  const ended = { ...booking, recurrenceEnd: "2026-12-21T00:00:00Z" };
  assert.equal(preservesBooking({ ...fullSchedule, weekdays: [7] }, ended, new Date("2026-12-21T13:00:00Z")), true);
  assert.equal(preservesBooking({ ...fullSchedule, weekdays: [7] }, ended, now), false);
});

test("indefinite recurrence remains protected and finite final date is inclusive", () => {
  assert.equal(preservesBooking({ ...fullSchedule, weekdays: [7] }, { ...booking, recurrenceEnd: null }, new Date("2027-01-01T00:00:00Z")), false);
  assert.equal(preservesBooking({ ...fullSchedule, weekdays: [1] }, booking, new Date("2026-12-30T00:00:00Z")), false);
});

test("legacy single sessions are displayed on the correct local day", () => {
  const slot = { id: "single", kind: "single_session", status: "confirmed", slot: {
    startsAt: "2026-12-20T17:30:00Z", endsAt: "2026-12-20T18:30:00Z",
  }};
  assert.equal(bookingsOnDay([slot], weekDates(0, now)[0], now).length, 1);
});
