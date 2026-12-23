import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { agreementVersion } from "../../shared/tutoringAgreement.js";
import { prisma } from "../src/db.js";
import { bookingRoutes } from "../src/routes/bookings.js";
import { joinRooms } from "../src/chat.js";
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
    agreementAccepted: true, agreementVersion, acceptanceFeeVnd: 20000,
    weekdays: [1],
    startDate: vietnamDate(new Date(Date.now() + 86400000)),
    startTime: "14:00",
    endTime: "15:00",
  };
  const created = [];
  const deliveries = [];
  let broadcastFails = false;
  const router = bookingRoutes({
    to(rooms) {
      return { emit: (event, data) => {
        if (broadcastFails) throw new Error("Broadcast unavailable");
        assert.equal(created[0].status, data.status);
        deliveries.push({ rooms, event, data });
      } };
    },
  });
  const handle = async (path, role, userId, body) => {
    let response;
    const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods.post);
    await route.route.stack[0].handle({ user: { role }, userId, params: { id: "request" }, body }, {
      status() { return this; },
      json(value) { response = value; },
    });
    return response;
  };
  const db = {
    $queryRaw: async () => [],
    match: { findUnique: async () => match },
    paymentConfig: { upsert: async () => ({ acceptanceFeeVnd: 20000 }) },
    transaction: { update: async () => {}, updateMany: async () => ({ count: 0 }) },
    booking: {
      findMany: async () => created,
      findFirst: async ({ where }) => created.find(booking =>
        booking.matchId === where.matchId &&
        booking.status === "pending_tutor" &&
        booking.expiresAt > where.OR[0].expiresAt.gt &&
        booking.startTime === where.startTime && booking.endTime === where.endTime &&
        booking.recurrenceStart.getTime() === where.recurrenceStart.getTime() &&
        JSON.stringify(booking.recurrenceWeekdays) === JSON.stringify(where.recurrenceWeekdays.equals)
      ),
      updateMany: async () => ({ count: 0 }),
      findUnique: async () => created[0],
      update: async ({ data }) => Object.assign(created[0], data),
      create: async ({ data }) => {
        const booking = { ...data, id: "request", match };
        created.push(booking);
        return booking;
      },
    },
  };
  const originalFind = prisma.match.findUnique;
  const originalTransaction = prisma.$transaction;
  prisma.match.findUnique = db.match.findUnique;
  const originalConversations = prisma.conversation.findMany;
  prisma.conversation.findMany = async () => [];
  prisma.$transaction = async (callback) => callback(db);
  t.after(() => {
    prisma.match.findUnique = originalFind;
    prisma.$transaction = originalTransaction;
    prisma.conversation.findMany = originalConversations;
  });

  assert.equal(demoEnabled(), false);
  await assert.rejects(createRecurringRequest(99, body), { status: 403 });
  await assert.rejects(createRecurringRequest(1, { ...body, startDate: "2000-01-01" }), { status: 400 });
  await assert.rejects(createRecurringRequest(1, { ...body, weekdays: [2] }), { status: 409 });
  match.active = false;
  await assert.rejects(createRecurringRequest(1, body), { status: 403 });
  match.active = true;

  const booking = await handle("/requests", "student", 1, body);
  assert.equal(booking.status, "pending_tutor");
  assert.equal(booking.confirmedAt, undefined);
  assert.equal(booking.transaction.create.payerId, 2);
  assert.equal(booking.transaction.create.provider, "unconfigured");
  assert.equal(booking.transaction.create.status, "pending");
  broadcastFails = true;
  const logged = t.mock.method(console, "error", () => {});
  const retried = await handle("/requests", "student", 1, body);
  assert.equal(retried.id, booking.id);
  assert.equal(logged.mock.callCount(), 1);
  broadcastFails = false;
  await assert.rejects(createRecurringRequest(1, { ...body, endTime: "15:30" }), { status: 409 });
  assert.equal(created.length, 1);

  for (const userId of [1, 2]) {
    const rooms = [];
    await joinRooms({ data: { userId }, join: room => rooms.push(room) }, error => assert.ifError(error));
    assert.equal(rooms[0], `user:${userId}`);
  }
  await assert.rejects(handle("/:id/reject", "tutor", 99, {}), { status: 403 });
  await handle("/:id/reject", "tutor", 2, { reason: "Unavailable" });
  assert.deepEqual(deliveries, [
    { rooms: ["user:1", "user:2"], event: "booking_updated", data: { actorId: 1, bookingId: "request", status: "pending_tutor" } },
    { rooms: ["user:1", "user:2"], event: "booking_updated", data: { actorId: 2, bookingId: "request", status: "rejected" } },
  ]);

  await assert.rejects(payAcceptanceFee(2, "request", {
    outcome: "success", attemptId: "attempt-123456789",
  }), { status: 403 });
});


test("SQL migration permits unconfigured acceptance records only while unpaid", () => {
  const migration = readFileSync(new URL(
    "../prisma/migrations/20261222020000_unconfigured_acceptance_transaction/migration.sql",
    import.meta.url,
  ), "utf8");
  assert.match(migration, /DROP CONSTRAINT "acceptance_transaction_valid"/);
  assert.match(migration, /ADD CONSTRAINT "acceptance_transaction_valid" CHECK/);
  assert.match(migration, /"provider" = 'unconfigured' AND "status" IN \('pending', 'cancelled'\)/);
});
