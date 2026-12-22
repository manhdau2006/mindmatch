import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { prisma } from '../src/db.js';
import { requireFirebaseAuth } from '../src/auth.js';
import { discoverCandidates, listMatchesForUser, recordInteraction, undoInteraction } from '../src/matchingStore.js';
import { matchingRoutes } from '../src/routes/matching.js';

test('matching refuses a demo identity without a Firebase token', async () => {
  const router = matchingRoutes(null);
  assert.equal(router.stack[0].handle, requireFirebaseAuth);
  assert.ok(!router.stack.some(layer => layer.route?.path === '/demo-users'));
  const res = { status(code) { this.code = code; return this; }, json() {} };
  await requireFirebaseAuth({ headers: { 'x-user-id': '1' } }, res, assert.fail);
  assert.equal(res.code, 401);
});

function stubFor(t) {
  // Prisma delegates are proxies without ordinary method descriptors.
  function stub(delegate, name, fn) {
    const original = delegate[name];
    delegate[name] = fn;
    t.after(() => { delegate[name] = original; });
    assert.equal(delegate[name], fn);
  }
  stub(prisma.weeklySchedule, 'findUnique', async () => null);
  return stub;
}

test('only mapped, unbanned tutors with independent approval can be discovered or liked', async t => {
  const app = initializeApp({ projectId: 'demo-mindmatch' });
  t.after(() => deleteApp(app));
  const student = { id: 1, role: 'student' };
  const tutors = ['approved', 'pending', 'self', 'banned', null].map((firebaseUid, i) => ({
    firebaseUid, role: 'tutor', id: i + 2, name: 'Tutor', isBanned: firebaseUid === 'banned',
    tutorProfile: { isVerified: true },
  }));
  t.mock.method(getFirestore(), 'getAll', async (...refs) => refs.map(ref => ({
    data: () => ({
      status: ref.id === 'pending' ? 'pending' : 'approved',
      reviewedAt: Timestamp.now(), reviewerUid: ref.id === 'self' ? 'self' : 'admin',
      profile: { skills: ['React'] },
    }),
  })));
  const stub = stubFor(t);
  stub(prisma.user, 'findMany', async () => tutors);
  stub(prisma.user, 'findUnique', async ({ where }) => tutors.find(u => u.id === where.id));
  stub(prisma.menteePreference, 'findUnique', async () => null);
  stub(prisma.matchInteraction, 'findMany', async () => []);
  stub(prisma.match, 'findMany', async () => []);
  stub(prisma.match, 'findFirst', assert.fail);
  const { candidates } = await discoverCandidates(student);
  assert.deepEqual(candidates.map(c => c.id), [2]);
  assert.deepEqual(candidates[0].tutorProfile.subjects, ['React']);
  assert.ok(!('firebaseUid' in candidates[0]));
  for (const tutor of tutors.slice(1)) {
    await assert.rejects(recordInteraction({
      fromUser: student, toUserId: tutor.id, action: 'like',
    }), { status: 404 });
  }
});

test('pass, undo, one-sided like and mutual superlike use the same student/tutor pair', async t => {
  const app = initializeApp({ projectId: 'demo-mindmatch' });
  t.after(() => deleteApp(app));
  const stub = stubFor(t);
  const fromUser = { id: 1, role: 'student' };
  const pair = { studentId: 1, tutorId: 2 };
  t.mock.method(getFirestore(), 'getAll', async () => [{ data: () => ({
    status: 'approved', reviewedAt: Timestamp.now(), reviewerUid: 'admin',
  }) }]);
  stub(prisma.user, 'findUnique', async () => ({ id: 2, role: 'tutor', firebaseUid: 'teacher' }));
  stub(prisma.menteePreference, 'findUnique', async () => null);
  stub(prisma, '$transaction', async fn => fn({
    $executeRaw: async () => 1,
    match: prisma.match, matchInteraction: prisma.matchInteraction,
    conversation: prisma.conversation, message: prisma.message,
    menteePreference: prisma.menteePreference, weeklySchedule: prisma.weeklySchedule,
  }));
  let match = null;
  let reverse = null;
  stub(prisma.match, 'findFirst', async () => match);
  stub(prisma.matchInteraction, 'upsert', async ({ create }) => create);
  stub(prisma.matchInteraction, 'findUnique', async () => reverse);
  stub(prisma.matchInteraction, 'deleteMany', async ({ where }) => {
    assert.deepEqual(where, { fromUserId: 1, toUserId: 2 });
  });
  stub(prisma.match, 'upsert', async ({ create }) => (match = create));
  stub(prisma.conversation, 'upsert', async ({ create }) => {
    assert.deepEqual(create, pair);
    return { id: 3, status: 'active' };
  });
  stub(prisma.message, 'count', async () => 0);
  const act = action => recordInteraction({ fromUser, toUserId: 2, action });
  assert.equal((await act('pass')).matched, false);
  assert.equal((await undoInteraction(1, 2)).ok, true);
  assert.equal((await act('like')).matched, false);
  assert.equal(match, null);
  reverse = { action: 'like' };
  const result = await act('superlike');
  assert.equal(result.matched, true);
  assert.equal(result.conversation.id, 3);
  assert.equal(result.match.source, 'matcher');
  await assert.rejects(undoInteraction(1, 2), { status: 409 });
});

test('discovery ranks zero above missing and both roles recalculate saved pair scores', async t => {
  const app = initializeApp({ projectId: 'demo-mindmatch' });
  t.after(() => deleteApp(app));
  t.mock.method(getFirestore(), 'getAll', async (...refs) => refs.map(() => ({ data: () => ({
    status: 'approved', reviewedAt: Timestamp.now(), reviewerUid: 'admin',
  }) })));
  const tutor = { id: 7, role: 'tutor', firebaseUid: 'mentor', tutorProfile: { subjects: ['React'] } };
  const students = [null, { subjects: ['Python'] }, { subjects: ['React'] }].map((menteePreference, i) => ({
    id: i + 1, firebaseUid: 'student-' + i, role: 'student', menteePreference,
  }));
  const stub = stubFor(t);
  stub(prisma.user, 'findMany', async () => students);
  stub(prisma.tutorProfile, 'findUnique', async () => tutor.tutorProfile);
  stub(prisma.matchInteraction, 'findMany', async () => []);
  stub(prisma.match, 'findMany', async ({ where, include }) => include
    ? students.filter(s => !where.studentId || s.id === where.studentId)
      .map(student => ({ student, tutor, matchScore: 82 }))
    : []);
  stub(prisma.conversation, 'findMany', async () => []);

  const scores = async filters => (await discoverCandidates(tutor, filters)).candidates.map(c => c.matchScore);
  assert.deepEqual(await scores({}), [100, 0, null]);
  assert.deepEqual(await scores({ minScore: '0' }), [100, 0]);
  assert.deepEqual(await scores({ minScore: '60' }), [100]);
  assert.deepEqual((await listMatchesForUser(tutor)).map(m => m.matchScore), [null, 0, 100]);
  for (const [i, expected] of [null, 0, 100].entries()) {
    assert.equal((await listMatchesForUser(students[i]))[0].matchScore, expected);
  }
});

test('matching edits validate and patch only role-specific fields on the authenticated record', async t => {
  const { saveTutorProfile, upsertMenteePreference } = await import('../src/matchingStore.js');
  const stub = stubFor(t);
  stub(prisma.tutorProfile, 'upsert', async ({ where, update, create }) => {
    assert.deepEqual(where, { userId: 7 });
    assert.deepEqual(update, { experienceYears: 0, hourlyRate: null });
    assert.equal(create.userId, 7);
    return update;
  });
  await saveTutorProfile(7, { userId: 99, isVerified: true, rating: 5, hourlyRate: null, experienceYears: 0 });
  assert.throws(() => saveTutorProfile(7, { experienceYears: -1 }), { status: 400 });
  stub(prisma.menteePreference, 'upsert', async ({ update }) => {
    assert.deepEqual(update, { subjects: ['React'] });
    return update;
  });
  await upsertMenteePreference(2, { subjects: [' React '] });
  await assert.rejects(upsertMenteePreference(2, { maxBudget: -1 }), { status: 400 });
});

test('mentor matching editor requires tutor access for reads and writes', () => {
  const router = matchingRoutes(null);
  const guard = router.stack.find(layer => !layer.route && layer.match('/tutor-profile') && layer.handle !== requireFirebaseAuth &&
    !layer.match('/preferences'));
  assert.ok(guard);
  for (const role of ['student', 'admin']) {
    let status;
    guard.handle({ user: { role } }, { sendStatus: code => { status = code; } }, assert.fail);
    assert.equal(status, 403);
  }
  let allowed = false;
  guard.handle({ user: { role: 'tutor' } }, {}, () => { allowed = true; });
  assert.ok(allowed);
});

test('a schedule-only mentee sees the same availability in preferences and discovery', async t => {
  const app = initializeApp({ projectId: 'demo-mindmatch' });
  t.after(() => deleteApp(app));
  const { getMenteePreference } = await import('../src/matchingStore.js');
  t.mock.method(getFirestore(), 'getAll', async () => [{ data: () => ({
    status: 'approved', reviewedAt: Timestamp.now(), reviewerUid: 'admin',
  }) }]);
  const schedule = { weekdays: [3], startTime: '19:00', endTime: '20:00', sessionsPerWeek: 1 };
  const stub = stubFor(t);
  stub(prisma.weeklySchedule, 'findUnique', async () => schedule);
  stub(prisma.menteePreference, 'findUnique', async () => null);
  stub(prisma.matchInteraction, 'findMany', async () => []);
  stub(prisma.match, 'findMany', async () => []);
  stub(prisma.user, 'findMany', async () => [{
    id: 7, firebaseUid: 'mentor', role: 'tutor', weeklySchedule: schedule,
    tutorProfile: { availableSlots: ['tue_morning'] },
  }]);
  const pref = await getMenteePreference(2);
  assert.deepEqual(pref.preferredSlots, ['wed_evening']);
  assert.deepEqual(pref.weeklySchedule, schedule);
  const { candidates: [candidate] } = await discoverCandidates({ id: 2, role: 'student' });
  assert.deepEqual(candidate.tutorProfile.availableSlots, pref.preferredSlots);
  assert.deepEqual(candidate.matchBreakdown, { subject: null, budget: null, mode: null, experience: null, schedule: 100 });
});
