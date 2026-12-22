import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { act, create } from 'react-test-renderer';

test('learner consent is required again after changing the schedule and success stays visible', async () => {
  const bundle = await build({
    entryPoints: ['src/pages/BookingPayment.jsx'], bundle: true, write: false, platform: 'node',
    external: ['react', 'react-router-dom', 'lucide-react', 'socket.io-client'],
    loader: { '.css': 'empty' },
    define: { 'import.meta.env': JSON.stringify({ VITE_API_URL: 'http://fixture.invalid' }) },
    plugins: [{ name: 'mock-auth', setup(builder) {
      builder.onResolve({ filter: /AuthContext$/ }, ({ path }) => ({ path, namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export const useAuth = () => ({})' }));
    }}],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    createRequire(import.meta.url), module, module.exports,
  );
  const { RecurringRequestForm } = module.exports;
  const sent = [];
  const root = create(React.createElement(RecurringRequestForm, {
    match: { id: 3, tutor: { id: 2, name: 'Tutor', weeklySchedule: { weekdays: [1], startTime: '19:00', endTime: '21:00' } } },
    learner: { id: 1, name: 'Learner' },
    config: { acceptanceFeeVnd: 100000 },
    request: async (path, method, body) => sent.push({ path, method, body }),
    onAction: task => task(),
  }));
  const submit = () => root.root.findByType('form').props.onSubmit({ preventDefault() {} });
  const button = () => root.root.findByType('button');
  const consent = () => root.root.findAllByType('input').find(input => input.props.required && input.props.type === 'checkbox');
  try {
    assert.equal(button().props.disabled, true);
    await act(submit);
    assert.deepEqual(sent, []);
    act(() => consent().props.onChange({ target: { checked: true } }));
    assert.equal(button().props.disabled, false);
    act(() => root.root.findAllByType('input').find(input => input.props.type === 'time')
      .props.onChange({ target: { value: '19:30' } }));
    assert.equal(consent().props.checked, false);
    assert.equal(button().props.disabled, true);
    act(() => consent().props.onChange({ target: { checked: true } }));
    await act(submit);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].body.agreementAccepted, true);
    assert.equal(sent[0].body.agreementVersion, '1');
    assert.equal(sent[0].body.startTime, '19:30');
    assert.equal(button().props.className, 'request-sent');
    assert.equal(button().props.disabled, true);
  } finally {
    act(() => root.unmount());
  }
});
