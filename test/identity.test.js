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
    socket = { auth, on() {}, disconnect() { this.closed = true; } };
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
