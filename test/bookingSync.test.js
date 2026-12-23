import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';

test('booking retries failed submissions, prevents duplicates, and refreshes on events and reconnects', async t => {
  const sockets = [];
  let token = 'first-token';
  let root;
  let list = [];
  let reads = 0;
  let posts = 0;
  let respond;
  const tutor = { id: 2, name: 'Tutor', weeklySchedule: {
    weekdays: [1, 2, 3, 4, 5, 6, 7], sessionsPerWeek: 2, startTime: '19:00', endTime: '20:00',
  }};
  globalThis.bookingFixture = {
    user: { uid: 'student-firebase', getIdToken: async () => token },
    io: (_, { auth }) => {
      const listeners = new Map();
      const socket = {
        auth, listeners,
        on: (event, fn) => listeners.set(event, fn),
        off: (event) => listeners.delete(event),
        disconnect: () => { socket.disconnected = true; },
      };
      sockets.push(socket);
      return socket;
    },
  };
  t.after(() => {
    act(() => root?.unmount());
    delete globalThis.bookingFixture;
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    if (url.endsWith('/requests')) {
      posts++;
      assert.equal(JSON.parse(options.body).matchId, 3);
      return new Promise(resolve => { respond = resolve; });
    }
    if (url.endsWith('/me')) return Response.json({ user: { id: 1, role: 'student', name: 'Student' } });
    if (url.endsWith('/config')) return Response.json({ paymentMode: 'disabled', acceptanceFeeVnd: 20000 });
    if (url.endsWith('/matches')) return Response.json([{ id: 3, tutor }]);
    reads++;
    return Response.json(list);
  });

  const bundle = await build({
    entryPoints: ['src/pages/BookingPayment.jsx'], bundle: true, write: false, platform: 'node',
    external: ['react', 'react-router-dom', 'lucide-react'], loader: { '.css': 'empty' },
    define: { 'import.meta.env': JSON.stringify({ VITE_API_URL: 'http://fixture.invalid' }) },
    plugins: [{ name: 'booking-fixtures', setup(builder) {
      builder.onResolve({ filter: /AuthContext$|^socket.io-client$/ }, ({ path }) => ({ path, namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({
        contents: path === 'socket.io-client' ? 'export const io = globalThis.bookingFixture.io'
          : 'export const useAuth = () => ({ currentUser: globalThis.bookingFixture.user })',
      }));
    }}],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    createRequire(import.meta.url), module, module.exports,
  );
  await act(async () => { root = create(React.createElement(MemoryRouter, {
    future: { v7_startTransition: true, v7_relativeSplatPath: true },
  }, React.createElement(module.exports.default))); });
  const button = string => root.root.findAllByType('button').find(node => node.children.includes(string));
  await act(async () => button('Chọn lịch định kỳ').props.onClick());
  const submit = () => root.root.findByProps({ className: 'recurring-request-form' }).props.onSubmit({ preventDefault() {} });
  await act(async () => root.root.findByProps({ type: 'checkbox', required: true }).props.onChange({ target: { checked: true } }));
  await act(async () => { submit(); submit(); });
  assert.equal(posts, 1);
  assert.equal(button('Đang gửi yêu cầu...').props.disabled, true);
  await act(async () => respond(Response.json({ error: 'Retry this request' }, { status: 409 })));
  assert.match(JSON.stringify(root.toJSON()), /Retry this request/);
  assert.equal(button('Gửi yêu cầu đặt chỗ').props.disabled, false);

  await act(async () => { submit(); });
  await act(async () => respond(Response.json({ id: 'saved', status: 'pending_tutor' }, { status: 201 })));
  assert.equal(root.root.findByProps({ className: 'request-sent' }).props.disabled, true);
  await act(async () => { submit(); });
  assert.equal(posts, 2);

  const socket = sockets[0];
  const booking = {
    id: 'saved', kind: 'recurring_class', status: 'pending_tutor', expiresAt: '2099-01-01T00:00:00Z',
    recurrenceWeekdays: [1], recurrenceStart: '2098-12-31', startTime: '19:00', endTime: '20:00',
    match: { tutor, student: { id: 1, name: 'Student' } }, transaction: { status: 'pending', amount: 20000 },
  };
  let previousReads = reads;
  list = [booking];
  await act(async () => socket.listeners.get('booking_updated')());
  assert.ok(reads > previousReads);
  assert.match(JSON.stringify(root.toJSON()), /Chờ gia sư/);

  token = 'refreshed-token';
  assert.deepEqual(await new Promise(socket.auth), { token });
  previousReads = reads;
  list = [{ ...booking, status: 'rejected', rejectionReason: 'Schedule changed' }];
  await act(async () => socket.listeners.get('connect')());
  assert.ok(reads > previousReads);
  assert.match(JSON.stringify(root.toJSON()), /Schedule changed/);
  act(() => root.unmount());
  root = null;
  assert.equal(socket.disconnected, true);
  assert.equal(socket.listeners.size, 0);
});
