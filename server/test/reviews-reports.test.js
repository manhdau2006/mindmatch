import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import { prisma } from '../src/db.js';

const port = 5039;
const base = `http://127.0.0.1:${port}/api`;
const children = [];

async function startServer() {
  const child = spawn(process.execPath, ['index.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      AUTH_MODE: 'dev',
      PAYMENT_MODE: 'local',
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error(output);
    if (output.includes(`:${port}`)) {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server startup timeout: ${output}`);
}

async function api(account, route, method = 'GET', body) {
  const res = await fetch(`${base}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(account ? { 'x-user-id': String(account.id) } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

test('reviews, reports, and admin ban flow', async (t) => {
  await startServer();
  t.after(() => {
    for (const c of children) c.kill();
    return prisma.$disconnect();
  });

  const tag = randomUUID().slice(0, 8);
  const student = await prisma.user.create({
    data: { email: `rev-stu-${tag}@mindmatch.test`, name: 'Học viên Test', role: 'student' },
  });
  const tutor = await prisma.user.create({
    data: { email: `rev-tut-${tag}@mindmatch.test`, name: 'Gia sư Test', role: 'tutor' },
  });
  const admin = await prisma.user.create({
    data: { email: `rev-adm-${tag}@mindmatch.test`, name: 'Admin Test', role: 'admin' },
  });
  const match = await prisma.match.create({
    data: { studentId: student.id, tutorId: tutor.id, source: 'test' },
  });
  const schedule = {
    kind: 'recurring_class',
    recurrenceWeekdays: [2, 4],
    recurrenceStart: new Date('2026-10-06'),
    startTime: '19:00',
    endTime: '20:30',
  };
  const confirmedBooking = await prisma.booking.create({
    data: {
      id: randomUUID(),
      matchId: match.id,
      ...schedule,
      status: 'confirmed',
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  const completedBooking = await prisma.booking.create({
    data: {
      id: randomUUID(),
      matchId: match.id,
      ...schedule,
      status: 'completed',
      expiresAt: new Date(Date.now() + 3600000),
    },
  });

  await t.test('only completed bookings can be reviewed once', async () => {
    const blocked = await api(student, '/reviews', 'POST', {
      bookingId: confirmedBooking.id,
      tutorId: tutor.id,
      rating: 5,
      comment: 'Chưa học xong',
    });
    assert.equal(blocked.status, 409);

    const eligible = await api(student, `/reviews/eligible?tutorId=${tutor.id}`);
    assert.equal(eligible.status, 200);
    assert.equal(eligible.data.length, 1);
    assert.equal(eligible.data[0].id, completedBooking.id);

    const created = await api(student, '/reviews', 'POST', {
      bookingId: completedBooking.id,
      tutorId: tutor.id,
      rating: 5,
      comment: 'Giảng rất dễ hiểu!',
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.rating, 5);

    const dup = await api(student, '/reviews', 'POST', {
      bookingId: completedBooking.id,
      tutorId: tutor.id,
      rating: 4,
    });
    assert.equal(dup.status, 409);

    const list = await api(null, `/reviews/tutor/${tutor.id}`);
    assert.equal(list.status, 200);
    assert.equal(list.data.avgRating, 5);
    assert.equal(list.data.totalReviews, 1);
  });

  await t.test('report submission, admin moderation, and ban enforcement', async () => {
    const socket = io(`http://127.0.0.1:${port}`, { auth: { userId: tutor.id } });
    await new Promise((resolve, reject) => {
      socket.on('connect', resolve);
      socket.on('connect_error', reject);
    });
    let bannedEvent = null;
    socket.on('account_banned', (payload) => { bannedEvent = payload; });

    const reportRes = await api(student, '/reports', 'POST', {
      reportedUserId: tutor.id,
      reason: 'Vắng mặt không báo trước',
      evidence: 'Tin nhắn lúc 19:00',
    });
    assert.equal(reportRes.status, 201);
    assert.equal(reportRes.data.status, 'pending');

    const forbiddenList = await api(student, '/reports');
    assert.equal(forbiddenList.status, 403);

    const adminList = await api(admin, '/reports?status=pending');
    assert.equal(adminList.status, 200);
    assert.ok(adminList.data.some((r) => r.id === reportRes.data.id));

    const resolved = await api(admin, `/reports/${reportRes.data.id}`, 'PATCH', {
      status: 'resolved',
      banUser: true,
      adminNote: 'Đã xác minh vi phạm',
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.status, 'resolved');
    assert.equal(resolved.data.reportedUser.isBanned, true);

    await new Promise((r) => setTimeout(r, 150));
    assert.ok(bannedEvent);
    socket.disconnect();

    const blockedAfterBan = await api(tutor, '/conversations');
    assert.equal(blockedAfterBan.status, 403);

    const unbanned = await api(admin, `/admin/users/${tutor.id}/ban`, 'PATCH', { isBanned: false });
    assert.equal(unbanned.status, 200);
    assert.equal(unbanned.data.isBanned, false);

    const okAfterUnban = await api(tutor, '/conversations');
    assert.equal(okAfterUnban.status, 200);
  });
});
