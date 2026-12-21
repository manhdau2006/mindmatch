import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createServer } from 'vite';
import { summarizeBookings, recentConversations, time, greeting } from '../src/lib/dashboardUtils.js';

const now = Date.parse('2026-12-21T01:00:00Z'); // Monday 08:00 in Vietnam
const rule = {
  id: 'weekly', status: 'confirmed', kind: 'recurring_class', recurrenceWeekdays: [1, 7],
  recurrenceStart: '2026-01-01', startTime: '09:00', endTime: '10:00',
};
const single = { id: 'single', status: 'confirmed', slot: { startsAt: '2026-12-21T01:30:00Z' } };

test('upcoming occurrences interleave with slots and count each agreement once', () => {
  const stats = summarizeBookings([rule, single], now);
  assert.equal(stats.upcoming, 2);
  assert.equal(stats.today, 2);
  assert.deepEqual(stats.sessions.map(s => time(s.start)), ['08:30', '09:00', '09:00']);
  assert.equal(new Date(stats.sessions[2].start).getUTCDay(), 0);
  assert.equal(greeting(now), 'Chào buổi sáng');
});

test('Vietnam dates, inclusive boundaries, later starts and next week', () => {
  const dates = patch => summarizeBookings([{ ...rule, ...patch }], now).sessions
    .map(s => new Date(s.start).toISOString());
  assert.deepEqual(dates({ recurrenceEnd: '2026-12-20' }), []);
  assert.deepEqual(dates({ recurrenceStart: '2027-01-01', recurrenceEnd: '2027-01-03' }), ['2027-01-03T02:00:00.000Z']);
  assert.equal(dates({ recurrenceWeekdays: [1], startTime: '06:00' })[0], '2026-12-27T23:00:00.000Z');
  assert.deepEqual(dates({ recurrenceWeekdays: [] }), []);
});

test('ignore stale holds, history and cancellations, count completed bookings only once', () => {
  const stats = summarizeBookings([
    ...['held', 'cancelled', 'rejected', 'expired', 'completed'].map(status => ({ ...rule, status })),
    { ...single, status: 'completed' }, { ...single, slot: { startsAt: '2025-12-21' } },
    { status: 'pending_tutor', expiresAt: '2026-12-20' },
    { status: 'pending_tutor', expiresAt: '2026-12-22' },
  ], now);
  assert.equal(stats.pending, 1);
  assert.equal(stats.completed, 2);
  assert.equal(stats.upcoming, 0);
  assert.equal(stats.sessions.length, 0);
});

test('recent conversations use latest message and fall back to activity', () => {
  assert.deepEqual(recentConversations([
    { id: 1 }, { id: 2, updatedAt: '2026-01-02' }, { id: 3, lastMessage: { createdAt: '2026-01-03' } },
    { id: 4, updatedAt: '2026-01-01' },
  ]).map(c => c.id), [3, 2, 4]);
});

test('dashboard route and account isolation', async t => {
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'dashboard-fixtures', enforce: 'pre',
      resolveId(id) {
        if (id === './useChat') return '\0chat';
        if (id === './Messages.css' || /\/(ReportModal|ReviewModal|TutorReviewsPanel|AuthStateCard)$/.test(id)) return '\0stub';
        if (id.endsWith('/context/AuthContext')) return '\0auth';
        if (id.endsWith('/firebase')) return '\0firebase';
      },
      load(id) {
        if (id === '\0chat') return 'export default () => globalThis.chatFixture';
        if (id === '\0stub') return 'export default () => null; export const AccountBannedCard=()=>null, LoginRequiredCard=()=>null, SessionStatusCard=()=>null';
        if (id === '\0auth') return 'export const useAuth = () => globalThis.session';
        if (id === '\0firebase') return 'export const useEmulators=false, db=null';
      },
    }],
  });
  const events = new EventTarget();
  globalThis.document = events;
  globalThis.window = { location: { hostname: 'localhost', protocol: 'http:' } };
  let root;
  t.after(async () => {
    act(() => root?.unmount());
    await server.close();
    delete globalThis.document;
    delete globalThis.chatFixture;
    delete globalThis.window;
    delete globalThis.session;
  });
  const Dashboard = (await server.ssrLoadModule('/src/pages/Dashboard.jsx')).default;
  const Guard = (await server.ssrLoadModule('/src/components/RequireAccount.jsx')).default;
  const h = React.createElement;
  const calls = [];
  let failedChat = false;
  let release;
  const late = new Promise(resolve => { release = resolve; });
  t.mock.method(globalThis, 'fetch', async (url, { headers, method }) => {
    calls.push([url, method]);
    const uid = headers.Authorization.slice(7);
    if (url.endsWith('/conversations/me')) return Response.json({ id: 1, role: 'student' });
    if (url.endsWith('/me')) return Response.json({ user: {
      id: 1, name: uid === 'empty' ? null : uid, role: ['admin', 'tutor'].includes(uid) ? uid : 'student',
    } });
    if (uid === 'late') await late;
    if (url.endsWith('/discover')) return Response.json({ candidates: [] });
    if (url.endsWith('/matches') && uid !== 'badMatches') return Response.json([]);
    const chat = url.endsWith('/conversations');
    if (uid === 'badMatches' && url.endsWith('/matches')) return Response.json([{ id: 1 }]);
    if (chat && uid === 'badChat' && !failedChat) {
      failedChat = true;
      return Response.json({}, { status: 503 });
    }
    if (!chat && uid === 'badBooking') return Response.json({}, { status: 503 });
    if (uid === 'empty') return Response.json([]);
    return Response.json(chat ? [{ id: 1, partner: { name: 'Chat-' + uid } }] :
      [{ ...single, slot: { startsAt: '2099-01-01T12:00:00Z' }, match: { tutor: { id: 42, name: 'Teacher' }, student: { name: 'Learner' } } }]);
  });
  async function render(uid, patch = {}, reset = false) {
    globalThis.session = { currentUser: uid && { uid, getIdToken: async () => uid },
      emailVerified: true, userProfile: { onboardingComplete: true }, ...patch };
    const tree = h(MemoryRouter, { initialEntries: ['/dashboard'], future: { v7_startTransition: true, v7_relativeSplatPath: true } },
      h(Routes, null, h(Route, { element: h(Guard, { backend: true }) },
        h(Route, { path: '/dashboard', element: h(Dashboard) })),
      ...['login', 'onboarding', 'verify-email'].map(path => h(Route, { key: path, path: '/' + path, element: path }))));
    await act(async () => {
      if (reset) { root?.unmount(); root = null; }
      if (root) root.update(tree);
      else root = create(tree);
    });
    return JSON.stringify(root.toJSON());
  }
  assert.match(await render(null), /login/);
  assert.match(await render('new', { userProfile: {} }, true), /onboarding/);
  assert.match(await render('new', { emailVerified: false }, true), /verify-email/);
  assert.match(await render('expired', { authError: { code: 'auth/user-token-expired' } }, true), /Đăng nhập lại/);
  assert.match(await render('banned', { provisionError: { message: 'Tài khoản đã bị khoá' } }), /bị khoá/);
  assert.equal(calls.length, 0);
  assert.match(await render('admin', { isAdmin: true }), /admin\/reports/);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(await render('admin'), /admin\/reports/);
  const student = await render('student');
  assert.match(student, /Teacher/);
  assert.ok(student.includes('/messages?partnerId=42'));
  assert.ok(student.includes('/messages?conversationId=1'));
  await act(async () => { root.unmount(); root = null; });
  const timers = new Set();
  const interval = t.mock.method(globalThis, 'setInterval', (fn, ms) => {
    assert.equal(ms, 30000);
    timers.add(fn);
    return fn;
  });
  const clear = t.mock.method(globalThis, 'clearInterval', fn => timers.delete(fn));
  await render('refresh', {}, true);
  const beforeRefresh = calls.length;
  await act(async () => { for (const fn of timers) { fn(); fn(); } });
  assert.equal(calls.length, beforeRefresh + 5);
  const afterTick = calls.length;
  events.hidden = true;
  await act(async () => events.dispatchEvent(new Event('visibilitychange')));
  assert.equal(calls.length, afterTick);
  events.hidden = false;
  await act(async () => events.dispatchEvent(new Event('visibilitychange')));
  assert.equal(calls.length, afterTick + 5);
  await act(async () => { root.unmount(); root = null; });
  assert.equal(timers.size, 0);
  interval.mock.restore();
  clear.mock.restore();
  assert.match(student, /Chat-student/);
  assert.match(student, /Gia sư gợi ý/);
  assert.match(await render('badBooking'), /Không thể tải.*lịch học/u);
  const failed = await render('badChat');
  assert.match(failed, /Không thể tải/);
  assert.match(failed, /Teacher/);
  const requestCount = calls.length;
  await act(async () => root.root.findByType('button').props.onClick());
  assert.equal(calls.length, requestCount + 1);
  assert.match(JSON.stringify(root.toJSON()), /Chat-badChat/);
  assert.match(await render('badMatches'), /Thử lại/);
  const empty = await render('empty');
  assert.match(empty, /Bạn chưa có cuộc trò chuyện/);
  assert.match(empty, /Bạn chưa có/);
  await render('late');
  const tutor = await render('tutor');
  assert.match(tutor, /Learner/);
  assert.doesNotMatch(tutor, /Gia sư gợi ý/);
  await act(async () => release());
  assert.doesNotMatch(JSON.stringify(root.toJSON()), /Chat-late/);
  assert.ok(calls.every(([, method]) => !method || method === 'GET'));

  const Messages = (await server.ssrLoadModule('/src/pages/Messages/Messages.jsx')).default;
  const opened = [];
  globalThis.chatFixture = {
    conversations: [{ id: 7, partner: { id: 42, name: 'Teacher' } }],
    loadingList: true, openConversation: id => opened.push(id),
  };
  async function visit(query) {
    await act(async () => root.update(h(MemoryRouter, {
      key: query, initialEntries: ['/messages?' + query],
      future: { v7_startTransition: true, v7_relativeSplatPath: true },
    }, h(Messages))));
  }
  await visit('partnerId=42');
  assert.deepEqual(opened, []);
  globalThis.chatFixture.loadingList = false;
  await visit('partnerId=42');
  await visit('partnerId=42');
  assert.deepEqual(opened, [7]);
  await visit('conversationId=7');
  await visit('conversationId=999');
  assert.match(JSON.stringify(root.toJSON()), /Không tìm thấy cuộc trò chuyện/);
  await visit('');
  assert.deepEqual(opened, [7, 7]);
  const afterUnmount = calls.length;
  await act(async () => events.dispatchEvent(new Event('visibilitychange')));
  assert.equal(calls.length, afterUnmount);
});
