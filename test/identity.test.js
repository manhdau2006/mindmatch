import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

test('frontend identity boundaries', async (t) => {
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    ssr: { noExternal: ['socket.io-client'] }, optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'identity-fixtures', enforce: 'pre',
      resolveId(id) {
        if (id.endsWith('/context/AuthContext')) return '\0auth';
        if (id === 'socket.io-client') return '\0socket';
      },
      load(id) {
        if (id === '\0auth') return 'export const useAuth = () => ({currentUser: globalThis.account})';
        if (id === '\0socket') return 'export const io = (_, opts) => globalThis.newSocket(opts)';
      },
    }],
  });
  globalThis.window = { location: { hostname: 'localhost', protocol: 'http:' } };
  globalThis.document = { addEventListener() {}, removeEventListener() {} };
  let root;
  t.after(async () => {
    act(() => root?.unmount());
    await server.close();
    for (const key of ['window', 'document', 'account', 'newSocket']) delete globalThis[key];
  });
  const { default: Booking } = await server.ssrLoadModule('/src/pages/BookingPayment.jsx');
  const { default: Messages } = await server.ssrLoadModule('/src/pages/Messages/Messages.jsx');
  let socket;
  globalThis.newSocket = ({ auth }) => {
    socket = { auth, on() {}, off() {}, disconnect() { this.closed = true; } };
    return socket;
  };
  const render = async (Page, user) => {
    globalThis.account = user;
    const tree = React.createElement(MemoryRouter, { initialEntries: ['/?as=999'],
      future: { v7_startTransition: true, v7_relativeSplatPath: true } }, React.createElement(Page));
    await act(async () => { if (root) root.update(tree); else root = create(tree); });
  };
  const html = () => JSON.stringify(root.toJSON());
  const user = uid => ({ uid, getIdToken: async () => uid });

  await t.test('Booking clears admin state on switch and logout and ignores late responses', async t => {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
      const name = headers.Authorization.split(' ')[1];
      if (name === 'late') await pending;
      if (name === 'denied') return Response.json({ error: 'Denied' }, { status: 403 });
      if (url.endsWith('/me')) return Response.json({ user: { id: 1, name, role: 'admin' } });
      if (url.endsWith('/admin')) return Response.json({ config: { acceptanceFeeVnd: 54321 }, transactions: [] });
      return Response.json(url.endsWith('/config') ? {} : []);
    });
    await render(Booking, user('private-A'));
    assert.match(html(), /private-A/);
    assert.match(html(), /54321/);
    await render(Booking, user('late'));
    assert.doesNotMatch(html(), /private-A|54321/);
    await render(Booking, user('denied'));
    await act(async () => { release(); });
    assert.match(html(), /Denied/);
    assert.doesNotMatch(html(), /private-A|late|54321/);
    await render(Booking, user('private-B'));
    assert.match(html(), /private-B/);
    await render(Booking, null);
    assert.doesNotMatch(html(), /private-B|54321/);
  });

  await t.test('a completed class without a transaction accepts one review and retains the draft', async t => {
    const student = { id: 1, name: 'An', role: 'student' };
    const booking = {
      id: 'class-1', kind: 'recurring_class', status: 'completed', transaction: null,
      recurrenceWeekdays: [2, 4], recurrenceStart: '2026-10-06', startTime: '19:00', endTime: '20:30',
      match: { student, tutor: { id: 2, name: 'Tuan' } },
    };
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (url.endsWith('/me')) return Response.json({ user: student });
      if (url.endsWith('/config')) return Response.json({});
      if (url.endsWith('/matches')) return Response.json([]);
      if (url.endsWith('/reviews')) {
        assert.equal(options.method, 'POST');
        booking.review = JSON.parse(options.body);
        return Response.json(booking.review, { status: 201 });
      }
      return Response.json([booking]);
    });
    await render(Booking, user('student'));
    const reviewButton = () => root.root.findAllByType('button')
      .find(button => button.children.includes('Đánh giá gia sư ★'));
    act(() => reviewButton().props.onClick());
    act(() => root.root.findByType('textarea').props.onChange({ target: { value: 'Helpful' } }));
    assert.equal(root.root.findByType('textarea').props.value, 'Helpful');
    await act(async () => root.root.findByType('form').props.onSubmit({ preventDefault() {} }));
    assert.deepEqual(booking.review, { bookingId: 'class-1', tutorId: 2, rating: 5, comment: 'Helpful' });
    assert.equal(reviewButton(), undefined);
    assert.match(html(), /Đã đánh giá/);
  });

  await t.test('Chat ignores query identity for signed-in users and refreshes tokens on reconnect', async t => {
    let token = 'first';
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
      requests.push({ url, headers });
      return Response.json({ id: 42 });
    });
    await render(Messages, { uid: 'firebase-user', getIdToken: async () => token });
    assert.match(requests[0].url, /conversations\/me$/);
    assert.equal(requests[0].headers.Authorization, 'Bearer first');
    assert.equal(requests[0].headers['x-user-id'], undefined);
    assert.deepEqual(await new Promise(socket.auth), { token: 'first' });
    token = 'renewed';
    assert.deepEqual(await new Promise(socket.auth), { token: 'renewed' });
  });
});

test('verified claims, administrator access and profile isolation across sign-ins', async t => {
  const { Routes, Route } = await import('react-router-dom');
  const listeners = new Map();
  const fixture = globalThis.accountFixture = {
    listen(uid, options, callback) {
      listeners.set(uid, callback);
      return () => listeners.delete(uid);
    },
  };
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'account-fixtures', enforce: 'pre',
      transform(code, id) {
        if (id.includes('/src/')) return code.replace(/'firebase\/(auth|firestore)'/g, "'./firebase'");
      },
      resolveId(id) {
        if (['../lib/firebase', './firebase'].includes(id)) {
          return '\0account-fixture';
        }
      },
      load(id) {
        if (id !== '\0account-fixture') return;
        return `
          const fixture = globalThis.accountFixture;
          export const auth = {}, db = {}, useEmulators = false;
          export const onIdTokenChanged = (_, cb) => {
            fixture.change = cb;
            return () => delete fixture.change;
          };
          export const getIdTokenResult = user => user.result;
          export const doc = (_, collection, uid) => uid;
          export const onSnapshot = fixture.listen;
          export const reload = async user => { user.emailVerified = true };
          export const getIdToken = async (user, force) => { fixture.refresh = [user, force] };
          export const signOut = () => fixture.change(null);
          export const signInWithEmailAndPassword = null, createUserWithEmailAndPassword = null,
            sendEmailVerification = null, runTransaction = null, serverTimestamp = null;
        `;
      },
    }],
  });
  let root, session;
  globalThis.window = { location: { protocol: 'http:', hostname: 'localhost' }, addEventListener() {}, removeEventListener() {} };
  t.after(async () => {
    act(() => root?.unmount());
    await server.close();
    delete globalThis.accountFixture;
    delete globalThis.window;
  });
  const { AuthProvider, useAuth } = await server.ssrLoadModule('/src/context/AuthContext.jsx');
  const { default: Guard } = await server.ssrLoadModule('/src/components/RequireAccount.jsx');
  const { default: Verification } = await server.ssrLoadModule('/src/pages/EmailVerification.jsx');
  function Probe() {
    session = useAuth();
    return null;
  }
  const h = React.createElement;
  await act(async () => {
    root = create(h(MemoryRouter, { initialEntries: ['/admin/tutors'],
      future: { v7_startTransition: true, v7_relativeSplatPath: true } },
      h(AuthProvider, null, h(Probe), h(Routes, null,
        h(Route, { element: h(Guard, { admin: true }) },
          h(Route, { path: '/admin/tutors', element: 'PRIVATE REVIEW' })),
        h(Route, { path: '/verify-email', element: h(Verification) }),
        h(Route, { path: '/login', element: 'SIGNED OUT' })))));
  });
  const change = user => act(async () => { await fixture.change(user); });
  const html = () => JSON.stringify(root.toJSON());
  const alice = { uid: 'alice', result: { claims: { admin: true, email_verified: false } } };
  await change(alice);
  assert.equal(listeners.size, 0);
  assert.equal(session.isAdmin, false);
  assert.doesNotMatch(html(), /PRIVATE REVIEW/);
  const check = root.root.findAllByType('button').find(b => b.children.join('').includes('Tôi đã xác thực'));
  await act(async () => { await check.props.onClick(); });
  assert.deepEqual(fixture.refresh, [alice, true]);
  assert.doesNotMatch(html(), /PRIVATE REVIEW/);
  alice.result = { claims: { admin: true, email_verified: true } };
  await change(alice);
  assert.match(html(), /PRIVATE REVIEW/);
  assert.equal(session.currentUser, alice);
  let refresh;
  alice.result = new Promise(resolve => { refresh = resolve; });
  await act(async () => { void fixture.change(alice); });
  assert.doesNotMatch(html(), /PRIVATE REVIEW/);
  assert.equal(session.isAdmin, false);
  await act(async () => { refresh({ claims: { email_verified: true, admin: false } }); });
  assert.doesNotMatch(html(), /PRIVATE REVIEW/);
  alice.result = { claims: { email_verified: true, admin: true } };
  await change(alice);
  assert.match(html(), /PRIVATE REVIEW/);
  const stale = listeners.get('alice');
  act(() => stale({ data: () => ({ fullName: 'Alice' }) }));
  assert.equal(session.userProfile.fullName, 'Alice');
  let finish;
  await act(async () => {
    void fixture.change({ uid: 'late', result: new Promise(resolve => { finish = resolve; }) });
  });
  assert.equal(session.userProfile, null);
  assert.equal(listeners.has('alice'), false);
  const bob = { uid: 'bob', result: { claims: { admin: 'true', email_verified: true } } };
  await change(bob);
  await act(async () => {
    listeners.get('bob')({ data: () => ({ fullName: 'Bob' }) });
    stale({ data: () => ({ fullName: 'Alice' }) });
    finish(alice.result);
  });
  assert.equal(session.currentUser, bob);
  assert.equal(session.userProfile.fullName, 'Bob');
  assert.equal(session.isAdmin, false);
  assert.doesNotMatch(html(), /PRIVATE REVIEW/);
  let calls = 0, complete, signal;
  bob.getIdToken = async () => 'bob-token';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.endsWith('/api/auth/provision'));
    assert.equal(options.headers.Authorization, 'Bearer bob-token');
    calls++;
    if (calls === 3) {
      signal = options.signal;
      return new Promise(resolve => { complete = resolve; });
    }
    return calls === 1 ? Response.json({ error: 'Conflict' }, { status: 409 }) : Response.json({ id: 7 });
  });
  await act(async () => listeners.get('bob')({ data: () => ({ onboardingComplete: true }) }));
  assert.equal(session.provisionError.message, 'Conflict');
  await act(async () => session.retryProvision());
  assert.equal(calls, 2);
  assert.equal(session.provisioning, false);
  assert.equal(session.provisionError, null);
  await act(async () => listeners.get('bob')({ data: () => ({ onboardingComplete: true }) }));
  assert.equal(session.provisioning, true);
  await act(async () => { await session.logout(); });
  assert.equal(signal.aborted, true);
  await act(async () => complete(Response.json({ error: 'Late' }, { status: 409 })));
  assert.equal(session.provisionError, null);
  assert.equal(session.provisioning, false);
  assert.equal(session.userProfile, null);
  assert.equal(listeners.size, 0);
  assert.match(html(), /SIGNED OUT/);
});

test('Booking demo initializes Firebase without live account credentials', async t => {
  const { deleteApp } = await import('firebase/app');
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  Object.assign(server.config.env, {
    VITE_BOOKING_DEMO: 'true', VITE_USE_FIREBASE_EMULATORS: 'false',
    VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_PROJECT_ID: '', VITE_FIREBASE_DATABASE_URL: '',
  });
  const firebase = await server.ssrLoadModule('/src/lib/firebase.js');
  t.after(() => deleteApp(firebase.default));
  assert.equal(firebase.default.options.projectId, 'demo-mindmatch');
  assert.ok(firebase.auth && firebase.db);
  assert.equal(firebase.firebaseConfigured, false);
  assert.equal(firebase.useEmulators, false);
});
