import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { prisma } from '../src/db.js';
import { provisionAccount } from '../src/auth.js';
import { bookingRoutes } from '../src/routes/bookings.js';
import { conversationRoutes } from '../src/routes/conversations.js';

test('Firebase provisioning through Express and PostgreSQL', async t => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
  assert.match(url.pathname, /^\/(?:mindmatch_nguyen_test|mindmatch_anhthai_test(?:_\d+)?)$/);
  assert.equal((await prisma.$queryRaw`SELECT current_database() AS db`)[0].db, url.pathname.slice(1));
  const app = initializeApp({ projectId: 'demo-mindmatch' });
  const uid = randomUUID();
  const email = uid + '@example.test';
  const contenders = [randomUUID(), randomUUID()];
  const shared = randomUUID() + '@example.test';
  const claims = { uid, email, email_verified: true };
  const profile = { uid, role: 'mentee', fullName: 'New User', onboardingComplete: true, admin: true };
  const review = { status: 'pending' };
  t.mock.method(getAuth(app), 'verifyIdToken', async (token, revoked) => {
    if (revoked && contenders.includes(token)) return { uid: token, email_verified: true, email: shared };
    if (!revoked || token !== uid) throw new Error('Invalid token');
    return claims;
  });
  t.mock.method(getFirestore(app), 'collection', collection => ({
    doc: key => ({
      get: async () => {
        if (contenders.includes(key)) return { data: () => ({ ...profile, uid: key }) };
        assert.equal(key, uid);
        return { data: () => collection === 'users' ? profile : review };
      },
    }),
  }));
  const api = express();
  api.use(express.json());
  api.post('/api/auth/provision', provisionAccount);
  api.use('/api/bookings', bookingRoutes());
  api.use('/api/conversations', conversationRoutes());
  const server = api.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const other = randomUUID();
  t.after(async () => {
    server.close();
    await deleteApp(app);
    await prisma.user.deleteMany({ where: { OR: [{ firebaseUid: { in: [uid, ...contenders] } }, { email: other + '@example.test' }] } });
    await prisma.$disconnect();
  });

  const call = (path = 'auth/provision', token = uid) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'x-user-id': '1' },
      ...(path === 'auth/provision' && { method: 'POST', body: JSON.stringify({ role: 'admin', firebaseUid: other }) }),
    });
  const where = { firebaseUid: uid };
  const mapped = () => prisma.user.findUnique({ where });
  await t.test('invalid, unverified, incomplete and forged identities fail closed', async () => {
    assert.equal((await call(undefined, 'invalid')).status, 401);
    claims.email_verified = false;
    assert.equal((await call()).status, 403);
    claims.email_verified = true;
    profile.onboardingComplete = false;
    assert.equal((await call('conversations/me')).status, 403);
    profile.onboardingComplete = true;
    profile.role = 'admin';
    assert.equal((await call()).status, 403);
    assert.equal(await mapped(), null);
    profile.role = 'mentee';
  });

  await t.test('two UIDs racing for the same email produce one owner and one conflict', async () => {
    const results = await Promise.all(contenders.map(token => call(undefined, token)));
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    const owner = await prisma.user.findUnique({ where: { email: shared } });
    assert.equal(owner.firebaseUid, contenders[results.findIndex(r => r.ok)]);
  });

  const taken = other + '@example.test';
  await t.test('neither unlinked nor differently linked accounts can be claimed by email', async () => {
    await prisma.user.create({ data: { email: taken, name: 'Original', role: 'admin' } });
    claims.email = taken.toUpperCase();
    assert.equal((await call()).status, 409);
    assert.equal((await prisma.user.findUnique({ where: { email: taken } })).firebaseUid, null);
    await prisma.user.update({ where: { email: taken }, data: { firebaseUid: other } });
    assert.equal((await call()).status, 409);
    assert.equal(await mapped(), null);
    claims.email = email;
  });

  await t.test('concurrent first login, replay, Booking and Chat share one student', async () => {
    const responses = await Promise.all(Array.from({ length: 10 }, () => call()));
    const user = await mapped();
    assert.equal(user.role, 'student');
    assert.equal(user.email, email);
    for (const response of [...responses, await call()]) {
      assert.deepEqual(await response.json(), { id: user.id, role: 'student' });
    }
    assert.equal((await (await call('bookings/me')).json()).user.id, user.id);
    assert.deepEqual(await (await call('conversations/me')).json(), { id: user.id });
  });

  await t.test('mapped profile updates preserve ID and reject email collisions atomically', async () => {
    const { id } = await mapped();
    profile.fullName = 'Updated';
    claims.email = taken;
    assert.equal((await call()).status, 409);
    assert.equal((await mapped()).name, 'New User');
    claims.email = 'new-' + email;
    assert.equal((await call()).status, 200);
    const updated = await mapped();
    assert.equal(updated.id, id);
    assert.equal(updated.name, 'Updated');
    assert.equal(updated.email, claims.email);
  });

  await t.test('only independently reviewed mentors become tutors and rejection removes access', async () => {
    profile.role = 'mentor';
    const role = async () => (await (await call('bookings/me')).json()).user.role;
    assert.equal(await role(), 'student');
    Object.assign(review, { status: 'approved', reviewedAt: Timestamp.now(), reviewerUid: uid });
    assert.equal(await role(), 'student');
    review.reviewerUid = other;
    assert.equal(await role(), 'tutor');
    review.status = 'rejected';
    assert.equal(await role(), 'student');
  });

  await t.test('database administrators and bans survive sync', async () => {
    await prisma.user.update({ where, data: { role: 'admin' } });
    assert.equal((await (await call()).json()).role, 'admin');
    await prisma.user.update({ where, data: { isBanned: true } });
    assert.equal((await call()).status, 403);
    assert.equal((await call('bookings/me')).status, 403);
  });
});
