import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/db.js";
import { demoEnabled } from "../src/bookingService.js";
import { vietnamDate } from "../src/recurrence.js";
import { createRecurringRequest, payAcceptanceFee } from "../src/recurringBookingService.js";

test("token-mode requests remain pending and preserve booking and payment checks", async (t) => {
  const env = { AUTH_MODE: "token", PAYMENT_MODE: "local", NODE_ENV: "test", REQUEST_HOLD_HOURS: "24" };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }

  const match = {
    id: 3,
    studentId: 1,
    tutorId: 2,
    active: true,
    student: { role: "student", isBanned: false },
    tutor: {
      role: "tutor",
      isBanned: false,
      weeklySchedule: { weekdays: [1], startTime: "14:00", endTime: "17:00" },
    },
  };
  const body = {
    matchId: match.id,
    weekdays: [1],
    startDate: vietnamDate(new Date(Date.now() + 86400000)),
    startTime: "14:00",
    endTime: "15:00",
  };
  const created = [];
  const db = {
    $queryRaw: async () => [],
    match: { findUnique: async () => match },
    paymentConfig: { upsert: async () => ({ acceptanceFeeVnd: 20000 }) },
    booking: {
      findMany: async () => created,
      create: async ({ data }) => {
        created.push(data);
        return data;
      },
    },
  };
  const originalFind = prisma.match.findUnique;
  const originalTransaction = prisma.$transaction;
  prisma.match.findUnique = db.match.findUnique;
  prisma.$transaction = async (callback) => callback(db);
  t.after(() => {
    prisma.match.findUnique = originalFind;
    prisma.$transaction = originalTransaction;
  });

  assert.equal(demoEnabled(), false);
  await assert.rejects(createRecurringRequest(99, body), { status: 403 });
  await assert.rejects(createRecurringRequest(1, { ...body, startDate: "2000-01-01" }), { status: 400 });
  await assert.rejects(createRecurringRequest(1, { ...body, weekdays: [2] }), { status: 409 });
  match.active = false;
  await assert.rejects(createRecurringRequest(1, body), { status: 403 });
  match.active = true;

  const booking = await createRecurringRequest(1, body);
  assert.equal(booking.status, "pending_tutor");
  assert.equal(booking.confirmedAt, undefined);
  assert.equal(booking.transaction.create.payerId, 2);
  assert.equal(booking.transaction.create.provider, "unconfigured");
  assert.equal(booking.transaction.create.status, "pending");
  await assert.rejects(createRecurringRequest(1, body), { status: 409 });
  assert.equal(created.length, 1);

  await assert.rejects(payAcceptanceFee(2, "request", {
    outcome: "success", attemptId: "attempt-123456789",
  }), { status: 403 });
});
