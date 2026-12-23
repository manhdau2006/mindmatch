import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/db.js";
import { vietnamDate } from "../src/recurrence.js";
import { agreementVersion } from "../../shared/tutoringAgreement.js";
import {
  acceptTutoringAgreement, createRecurringRequest, payAcceptanceFee,
} from "../src/recurringBookingService.js";

test("recurring requests capture consent and require the assigned tutor's consent before payment", async (t) => {
  for (const [key, value] of Object.entries({ AUTH_MODE: "dev", PAYMENT_MODE: "local", NODE_ENV: "test" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  const match = {
    id: 3, active: true, studentId: 1, tutorId: 2,
    student: { role: "student", name: "Learner" },
    tutor: { role: "tutor", name: "Tutor", weeklySchedule: { weekdays: [1], startTime: "19:00", endTime: "21:00" } },
  };
  const body = {
    matchId: 3, weekdays: [1], startTime: "19:00", endTime: "20:00",
    startDate: vietnamDate(new Date(Date.now() + 86400000)),
    agreementAccepted: true, agreementVersion, acceptanceFeeVnd: 100000,
  };
  let booking;
  let writes = 0;
  let paymentWrites = 0;
  const tx = {
    $queryRaw: async () => [],
    match: { findUnique: async () => match },
    paymentConfig: { upsert: async () => ({ acceptanceFeeVnd: 100000 }) },
    booking: {
      findFirst: async () => booking,
      findMany: async () => booking ? [booking] : [],
      findUnique: async () => booking,
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }) => {
        writes++;
        booking = { ...data, id: "booking", match, transaction: { ...data.transaction.create, id: "txn", status: "pending" } };
        return booking;
      },
      update: async ({ data }) => (booking = { ...booking, ...data }),
    },
    paymentEvent: {
      findUnique: async () => null,
      create: async () => { paymentWrites++; },
    },
    transaction: { updateMany: async () => ({ count: 0 }), update: async () => {} },
  };
  const find = prisma.match.findUnique;
  const transaction = prisma.$transaction;
  prisma.match.findUnique = tx.match.findUnique;
  prisma.$transaction = callback => callback(tx);
  t.after(() => { prisma.match.findUnique = find; prisma.$transaction = transaction; });

  await assert.rejects(createRecurringRequest(1, { ...body, agreementAccepted: false }), { status: 400 });
  await assert.rejects(createRecurringRequest(1, { ...body, agreementVersion: "old" }), { status: 409 });
  await assert.rejects(createRecurringRequest(1, { ...body, acceptanceFeeVnd: 50000 }), { status: 409 });
  assert.equal(writes, 0);

  const request = await createRecurringRequest(1, body);
  assert.equal(request.agreement.learner.name, "Learner");
  assert.equal(request.agreement.tutor.name, "Tutor");
  assert.equal(request.agreement.acceptanceFeeVnd, request.transaction.amount);
  assert.equal(request.agreement.startDate, body.startDate);
  assert.ok(Date.parse(request.agreement.learnerAcceptedAt));
  assert.ok(request.agreement.terms.en.tuition && request.agreement.terms.vi.tuition);
  assert.equal((await createRecurringRequest(1, body)).id, request.id);
  await assert.rejects(createRecurringRequest(1, { ...body, acceptanceFeeVnd: 50000 }), { status: 409 });
  assert.equal(writes, 1);

  const payment = { attemptId: "agreement-attempt-1", outcome: "success" };
  await assert.rejects(payAcceptanceFee(2, request.id, payment), { status: 409 });
  assert.equal(paymentWrites, 0);
  await assert.rejects(acceptTutoringAgreement(99, request.id, body), { status: 403 });
  const accepted = await acceptTutoringAgreement(2, request.id, body);
  assert.equal(accepted.status, "pending_tutor");
  assert.deepEqual(accepted.agreement, request.agreement);
  assert.ok(accepted.tutorAgreementAcceptedAt instanceof Date);
  assert.equal((await acceptTutoringAgreement(2, request.id, body)).tutorAgreementAcceptedAt, accepted.tutorAgreementAcceptedAt);

  const saved = booking;
  booking = { ...booking, agreement: null, tutorAgreementAcceptedAt: null };
  tx.booking.findMany = async () => [];
  assert.equal((await payAcceptanceFee(2, request.id, payment)).status, "confirmed");
  booking = saved;
  assert.equal((await payAcceptanceFee(2, request.id, { ...payment, attemptId: "agreement-attempt-2" })).status, "confirmed");
  assert.equal(paymentWrites, 2);
});
