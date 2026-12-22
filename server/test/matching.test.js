import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { calculateMatchScore, DEFAULT_WEIGHTS, normalizeWeights } from '../src/matchingScore.js';

// ==================== 1. UNIT TESTS: MATCHING SCORE ====================

test('normalizeWeights luôn chuẩn hóa tổng bằng 100', () => {
  const w1 = normalizeWeights({ subject: 50, budget: 50, schedule: 0, mode: 0, experience: 0 });
  assert.equal(Object.values(w1).reduce((a, b) => a + b, 0), 100);
  assert.equal(w1.subject, 50);
  assert.equal(w1.budget, 50);

  const wZero = normalizeWeights({ subject: 0, budget: 0, schedule: 0, mode: 0, experience: 0 });
  assert.deepEqual(wZero, DEFAULT_WEIGHTS);
});

test('calculateMatchScore trả về 100 khi mọi tiêu chí khớp hoàn toàn', () => {
  const pref = {
    subjects: ['React', 'Node.js'],
    maxBudget: 250000,
    preferredMode: 'online',
    location: 'Hà Nội',
    minExperienceYears: 3,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    preferredSlots: ['mon_evening', 'wed_evening'],
    weights: DEFAULT_WEIGHTS,
  };
  const tutor = {
    subjects: ['React', 'Node.js', 'TypeScript'],
    hourlyRate: 200000,
    teachingMode: 'online',
    location: 'Hà Nội',
    experienceYears: 5,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['mon_evening', 'wed_evening', 'fri_evening'],
    rating: 4.9,
  };

  const res = calculateMatchScore(pref, tutor);
  assert.equal(res.score, 100);
  assert.deepEqual(res.matchedSubjects, ['React', 'Node.js']);
  assert.equal(res.overlappingSlots.length, 2);
  assert.ok(res.reasons.length >= 2);
});

test('calculateMatchScore phản ánh trọng số tùy chỉnh và phạt vượt ngân sách', () => {
  const tutor = {
    subjects: ['React'],
    hourlyRate: 400000, // vượt > 40% so với 200k -> budget score = 0
    teachingMode: 'online',
    experienceYears: 5,
    languages: ['Tiếng Việt'],
    availableSlots: ['mon_evening'],
  };

  const budgetHeavy = calculateMatchScore(
    {
      subjects: ['React'],
      maxBudget: 200000,
      preferredMode: 'online',
      preferredSlots: ['mon_evening'],
      weights: { subject: 10, budget: 80, schedule: 5, mode: 5, experience: 0 },
    },
    tutor
  );

  const subjectHeavy = calculateMatchScore(
    {
      subjects: ['React'],
      maxBudget: 200000,
      preferredMode: 'online',
      preferredSlots: ['mon_evening'],
      weights: { subject: 80, budget: 10, schedule: 5, mode: 5, experience: 0 },
    },
    tutor
  );

  assert.equal(budgetHeavy.breakdown.budget, 0);
  assert.equal(subjectHeavy.breakdown.subject, 100);
  assert.ok(subjectHeavy.score > budgetHeavy.score + 50);
});

test('calculateMatchScore xử lý an toàn khi thiếu preference hoặc tutorProfile', () => {
  const noTutor = calculateMatchScore({ subjects: ['React'] }, null);
  assert.equal(noTutor.score, null);

  const noPref = calculateMatchScore(null, {
    subjects: ['IELTS'],
    hourlyRate: 200000,
    teachingMode: 'online',
    experienceYears: 4,
    languages: ['Tiếng Việt'],
    availableSlots: ['sat_morning'],
  });
  assert.equal(noPref.score, null);
  assert.ok(Object.values(noPref.breakdown).every(score => score === null));
});

test('partial preferences normalize only comparable criteria, including real zeroes', () => {
  const pref = { subjects: ['React'], maxBudget: 100, preferredMode: 'any' };
  const profile = { subjects: ['React'], hourlyRate: 150 };
  const result = calculateMatchScore(pref, profile);
  assert.equal(result.score, 64); // 35 / (35 + 20)
  assert.deepEqual(result.breakdown, { subject: 100, budget: 0, schedule: null, mode: null, experience: null });
  assert.equal(calculateMatchScore(pref, { hourlyRate: 150 }).score, 0);
  assert.equal(calculateMatchScore({ preferredMode: 'any', minExperienceYears: 0 }, profile).score, null);
  assert.equal(calculateMatchScore({ ...pref, weights: { ...DEFAULT_WEIGHTS, subject: 0, budget: 0 } }, profile).score, null);
});

test('experience and language contribute independently when only one can be compared', () => {
  const pref = { minExperienceYears: 4, languages: ['Tiếng Anh'] };
  assert.equal(calculateMatchScore(pref, { experienceYears: 0 }).score, 0);
  assert.equal(calculateMatchScore(pref, { experienceYears: 2 }).score, 50);
  assert.equal(calculateMatchScore(pref, { languages: ['Tiếng Việt'] }).score, 0);
  assert.equal(calculateMatchScore(pref, {}).score, null);
});

// ==================== 2. INTEGRATION TESTS: API + PRISMA ====================

test('Integration: Preferences -> Discover -> Mutual Like -> Auto Match & Chat -> MyMentees', async (t) => {
  if (process.env.RUN_MATCHING_DB_TEST !== 'true') {
    t.skip('Requires an isolated local test database');
    return;
  }

  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
  assert.match(url.pathname, /^\/(?:mindmatch_matching_test|mindmatch_anhthai_test(?:_\d+)?)$/);
  const { initializeApp, deleteApp } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
  const firebase = initializeApp({ projectId: 'demo-mindmatch' });
  t.after(() => deleteApp(firebase));
  const accounts = new Map();
  t.mock.method(getAuth(), 'verifyIdToken', async token => {
    const user = accounts.get(token);
    return { uid: user.firebaseUid, email: user.email, email_verified: true };
  });
  const review = { status: 'approved', reviewedAt: Timestamp.now(), reviewerUid: 'admin' };
  t.mock.method(getFirestore(), 'collection', name => ({
    doc: uid => ({ get: async () => ({ data: () => {
      const u = [...accounts.values()].find(item => item.firebaseUid === uid);
      return name === 'users' ? { uid, fullName: u.name, onboardingComplete: true,
        role: u.role === 'student' ? 'mentee' : 'mentor' } : review;
    } }) }),
  }));
  t.mock.method(getFirestore(), 'getAll', async (...refs) => refs.map(() => ({ data: () => review })));
  const { prisma } = await import('../src/db.js');
  assert.equal((await prisma.$queryRaw`SELECT current_database() AS db`)[0].db, url.pathname.slice(1));
  const { matchingRoutes } = await import('../src/routes/matching.js');

  // Khởi tạo Express app test trên cổng ephemeral
  const app = express();
  app.use(express.json());
  app.use('/api/matching', matchingRoutes(null));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/matching`;

  const reqJson = async (path, { userId, method = 'GET', body } = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(userId ? { Authorization: 'Bearer ' + userId } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  };

  // Tạo cặp user tạm riêng cho test để không ảnh hưởng dữ liệu seed
  const stamp = Date.now();
  const testStudent = await prisma.user.create({
    data: {
      firebaseUid: 'student-' + stamp,
      name: `Test Student ${stamp}`,
      email: `test.student.${stamp}@mindmatch.test`,
      role: 'student',
    },
  });
  const testTutor = await prisma.user.create({
    data: {
      firebaseUid: 'tutor-' + stamp,
      name: `Test Tutor ${stamp}`,
      email: `test.tutor.${stamp}@mindmatch.test`,
      role: 'tutor',
      tutorProfile: {
        create: {
          headline: 'Test React Mentor',
          bio: 'Chuyên React và Node.js',
          subjects: ['React', 'Node.js'],
          levels: ['beginner', 'intermediate'],
          teachingMode: 'online',
          location: 'Hà Nội',
          hourlyRate: 200000,
          experienceYears: 5,
          languages: ['Tiếng Việt'],
          availableSlots: ['mon_evening', 'wed_evening'],
          rating: 4.9,
          reviewCount: 10,
        },
      },
    },
  });

  accounts.set(String(testStudent.id), testStudent);
  accounts.set(String(testTutor.id), testTutor);
  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await prisma.conversation.deleteMany({
      where: { studentId: testStudent.id, tutorId: testTutor.id },
    });
    await prisma.match.deleteMany({ where: { studentId: testStudent.id, tutorId: testTutor.id } });
    await prisma.user.deleteMany({ where: { id: { in: [testStudent.id, testTutor.id] } } });
    await prisma.$disconnect();
  });

  // 1. Lưu & đọc MenteePreferences
  const putPref = await reqJson('/preferences', {
    userId: testStudent.id,
    method: 'PUT',
    body: {
      subjects: ['React', 'Node.js'],
      level: 'intermediate',
      learningGoals: ['Làm đồ án tốt nghiệp'],
      goalDescription: 'Cần mentor kèm React/Node.js',
      preferredMode: 'online',
      location: 'Hà Nội',
      maxBudget: 250000,
      minExperienceYears: 3,
      languages: ['Tiếng Việt'],
      preferredSlots: ['mon_evening', 'wed_evening'],
      sessionsPerWeek: 2,
      weights: { subject: 40, budget: 20, schedule: 20, mode: 10, experience: 10 },
    },
  });
  assert.equal(putPref.status, 200);
  assert.deepEqual(putPref.data.subjects, ['React', 'Node.js']);

  // 2. Discover + Filter
  const discover = await reqJson(`/discover?q=${encodeURIComponent(`Test Tutor ${stamp}`)}&maxRate=220000`, {
    userId: testStudent.id,
  });
  assert.equal(discover.status, 200);
  assert.equal(discover.data.candidates.length, 1);
  assert.equal(discover.data.candidates[0].id, testTutor.id);
  assert.equal(discover.data.candidates[0].matchScore, 100);

  // 3. Student Like Tutor (1 chiều -> chưa match)
  const like1 = await reqJson('/interactions', {
    userId: testStudent.id,
    method: 'POST',
    body: { targetUserId: testTutor.id, action: 'like', introMessage: 'Em chào thầy!' },
  });
  assert.equal(like1.status, 200);
  assert.equal(like1.data.matched, false);

  // Tutor thấy Student trong incoming likes
  const tutorLikes = await reqJson('/likes', { userId: testTutor.id });
  assert.equal(tutorLikes.status, 200);
  assert.ok(tutorLikes.data.incoming.some((u) => u.id === testStudent.id));

  // 4. Tutor Like lại Student -> Match + tự tạo Conversation + tin nhắn mở đầu
  const like2 = await reqJson('/interactions', {
    userId: testTutor.id,
    method: 'POST',
    body: { targetUserId: testStudent.id, action: 'like' },
  });
  assert.equal(like2.status, 201);
  assert.equal(like2.data.matched, true);
  assert.ok(like2.data.match.id);
  assert.ok(like2.data.conversationId);

  const convMessages = await prisma.message.findMany({
    where: { conversationId: like2.data.conversationId },
  });
  assert.equal(convMessages.length, 1);
  assert.equal(convMessages[0].content, 'Em chào thầy!');

  // 5. My Mentees: Student bị 403, Tutor quản lý goals + notes thành công
  const forbidden = await reqJson('/my-mentees', { userId: testStudent.id });
  assert.equal(forbidden.status, 403);

  const myMentees = await reqJson('/my-mentees', { userId: testTutor.id });
  assert.equal(myMentees.status, 200);
  assert.equal(myMentees.data.mentees.length, 1);
  const matchId = myMentees.data.mentees[0].id;

  const addedGoal = await reqJson(`/my-mentees/${matchId}/goals`, {
    userId: testTutor.id,
    method: 'POST',
    body: { title: 'Hoàn thành REST API' },
  });
  assert.equal(addedGoal.status, 201);
  assert.equal(addedGoal.data.progress, 0);

  const toggled = await reqJson(`/my-mentees/${matchId}/goals/${addedGoal.data.goal.id}`, {
    userId: testTutor.id,
    method: 'PATCH',
    body: { completed: true },
  });
  assert.equal(toggled.status, 200);
  assert.equal(toggled.data.progress, 100);

  const updatedMatch = await reqJson(`/my-mentees/${matchId}`, {
    userId: testTutor.id,
    method: 'PATCH',
    body: { mentorNotes: 'Học viên tiến bộ tốt', status: 'completed' },
  });
  assert.equal(updatedMatch.status, 200);
  assert.equal(updatedMatch.data.mentorNotes, 'Học viên tiến bộ tốt');
  assert.equal(updatedMatch.data.status, 'completed');

  // 6. Stats endpoint cho Dashboard
  const stats = await reqJson('/stats', { userId: testStudent.id });
  assert.equal(stats.status, 200);
  assert.equal(stats.data.matchCount, 1);
  assert.equal(stats.data.preferenceCompleteness, 100);

  await t.test('concurrent mutual likes emit one match and reuse one conversation', async () => {
    for (let i = 0; i < 5; i++) {
      const removed = await reqJson(`/matches/${matchId}`, { method: 'DELETE', userId: testStudent.id });
      assert.equal(removed.status, 200);
      const results = await Promise.all([testStudent, testTutor].map((user, index) =>
        reqJson('/interactions', {
          method: 'POST', userId: user.id,
          body: { action: 'like', targetUserId: index ? testStudent.id : testTutor.id },
        })
      ));
      assert.deepEqual(results.map(r => r.status).sort(), [200, 201]);
      assert.equal(results.find(r => r.data.matched).data.conversationId, like2.data.conversationId);
      const where = { studentId: testStudent.id, tutorId: testTutor.id };
      assert.equal(await prisma.conversation.count({ where }), 1);
      assert.equal(await prisma.match.count({ where: { ...where, active: true } }), 1);
    }
  });
});

test('weekly schedules override legacy slots and respect exact local time boundaries', async () => {
  const { withWeeklySchedule } = await import('../src/matchingFields.js');
  const schedule = { weekdays: [1], startTime: '11:30', endTime: '12:30', sessionsPerWeek: 1 };
  const student = withWeeklySchedule({ preferredSlots: ['fri_evening'] }, schedule, 'preferredSlots');
  assert.deepEqual(student.preferredSlots, ['mon_morning', 'mon_afternoon']);
  const tutor = withWeeklySchedule(null, { ...schedule, startTime: '12:30', endTime: '13:30' }, 'availableSlots');
  assert.equal(calculateMatchScore(student, tutor).score, 0);
  assert.equal(calculateMatchScore(student, withWeeklySchedule(null, schedule, 'availableSlots')).score, 100);
  assert.equal(calculateMatchScore(student, { availableSlots: ['mon_morning'] }).score, 50);
  assert.equal(calculateMatchScore({ level: 'advanced' }, { levels: ['beginner'] }).score, 0);
  assert.equal(calculateMatchScore({ level: 'advanced' }, {}).score, null);
});
