// Run against a local Firestore emulator started with this repository's rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer,
  getFirestore, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { createServer } from 'vite';

const host = process.env.FIRESTORE_EMULATOR_HOST;
test('legacy onboarding, verified ownership and tutor review permissions', { skip: !host }, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const projectId = 'demo-mindmatch';
  const uid = randomUUID();
  const email = uid + '@example.test';
  const apps = [];
  function client(sub, claims = {}) {
    const app = initializeApp({ projectId }, randomUUID());
    apps.push(app);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]), {
      mockUserToken: { sub, email: sub + '@example.test', email_verified: true, ...claims },
    });
    return db;
  }
  const owner = client(uid);
  const other = client(randomUUID());
  const unverified = client(uid, { email_verified: false, admin: true });
  const reviewer = randomUUID();
  const admin = client(reviewer, { admin: true });
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'emulated-account-db', enforce: 'pre',
      resolveId(id) { if (id === './firebase') return '\0emulated-db'; },
      load(id) {
        if (id === '\0emulated-db') return 'export let db; export function use(dbClient) { db = dbClient }';
      },
    }],
  });
  t.after(async () => {
    await server.close();
    await Promise.all(apps.map(deleteApp));
  });
  const { use } = await server.ssrLoadModule('\0emulated-db');
  const account = await server.ssrLoadModule('/src/lib/account.js');
  const profile = db => doc(db, 'users', uid);
  const application = db => doc(db, 'tutorApplications', uid);
  const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
  // Seed only this unique legacy fixture, using the emulator's owner token.
  const seed = await fetch('http://' + host + '/v1/projects/' + projectId +
    '/databases/(default)/documents/users/' + uid, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: {
      uid: { stringValue: uid }, email: { stringValue: email }, role: { stringValue: 'mentor' },
      avatar: { stringValue: 'legacy.png' }, createdAt: { timestampValue: '2025-01-01T00:00:00Z' },
    } }),
  });
  assert.equal(seed.status, 200);
  await denied(getDocFromServer(profile(unverified)));
  await denied(getDocFromServer(profile(other)));
  use(owner);
  const fields = { role: 'mentor', fullName: 'Tutor', bio: 'Math', skills: ['Math'], experience: '2 years' };
  const legacy = (await getDocFromServer(profile(owner))).data();
  const updated = await account.saveProfile({ uid, email }, fields, legacy);
  await assert.rejects(account.saveProfile({ uid, email }, fields, legacy), /đã thay đổi/);
  await assert.rejects(account.submitTutorApplication(uid, legacy), /đã thay đổi/);
  await account.saveProfile({ uid, email }, fields, updated);
  const saved = (await getDocFromServer(profile(owner))).data();
  assert.equal(saved.avatar, 'legacy.png');
  assert.equal(saved.createdAt.toMillis(), Date.parse('2025-01-01T00:00:00Z'));
  assert.equal(saved.onboardingComplete, true);
  await denied(updateDoc(profile(owner), { role: 'mentee', updatedAt: serverTimestamp() }));
  for (const invalid of [{ fullName: '   ' }, { fullName: '\u00a0\ufeff' }, { bio: '  ' }, { experience: '\n' },
    { skills: [42] }, { skills: ['a'.repeat(241)] }, { skills: Array(11).fill('Math') },
    { skills: [...Array(9).fill('Math'), null] }, { skills: ['Math', ' '] }]) {
    await denied(updateDoc(profile(owner), { ...invalid, updatedAt: serverTimestamp() }));
  }
  await account.submitTutorApplication(uid, updated);
  const read = async () => ({ id: uid, ...(await getDocFromServer(application(owner))).data() });
  const pending = await read();
  assert.equal(pending.status, 'pending');
  await denied(getDocFromServer(application(other)));
  await denied(getDocsFromServer(collection(owner, 'tutorApplications')));
  await denied(getDocsFromServer(collection(unverified, 'tutorApplications')));
  assert.ok((await getDocsFromServer(collection(admin, 'tutorApplications'))).docs.some(d => d.id === uid));
  await denied(account.reviewTutorApplication(pending, uid, 'approved', ''));
  use(client(uid, { admin: true }));
  await denied(account.reviewTutorApplication(pending, uid, 'approved', ''));
  await denied(account.reviewTutorApplication(pending, uid, 'rejected', 'Self review'));
  use(admin);
  await denied(account.reviewTutorApplication(pending, reviewer, 'rejected', '   '));
  await denied(account.reviewTutorApplication(pending, reviewer, 'rejected', ''));
  await account.reviewTutorApplication(pending, reviewer, 'rejected', 'Update experience');
  use(owner);
  await account.submitTutorApplication(uid);
  use(admin);
  await account.reviewTutorApplication(await read(), reviewer, 'approved', '');
  const approved = await read();
  assert.equal(approved.status, 'approved');
  await denied(setDoc(application(owner), { ...pending, submittedAt: serverTimestamp() }));
  const learner = randomUUID();
  const mentee = client(learner);
  use(mentee);
  await account.saveProfile({ uid: learner, email: learner + '@example.test' }, { ...fields, role: 'mentee' });
  await denied(setDoc(doc(mentee, 'tutorApplications', learner), {
    ...pending, profile: { ...pending.profile, email: learner + '@example.test' }, submittedAt: serverTimestamp(),
  }));
});
