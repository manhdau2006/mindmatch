import { getUser, toId } from './store.js';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { AuthError, provision } from './provision.js';

// dev: client gửi thẳng userId (header `x-user-id` / socket auth `{ userId }`) để test.
// token: xác minh Firebase ID token và tra ánh xạ User.firebaseUid.
export const AUTH_MODE = process.env.AUTH_MODE === 'dev' &&
  [undefined, 'development', 'test'].includes(process.env.NODE_ENV) ? 'dev' : 'token';

async function verifyToken(token) {
  const { FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST, NODE_ENV } = process.env;
  if ((FIREBASE_AUTH_EMULATOR_HOST || FIRESTORE_EMULATOR_HOST) &&
      (NODE_ENV === 'production' || !FIREBASE_AUTH_EMULATOR_HOST || !FIRESTORE_EMULATOR_HOST)) {
    throw new AuthError('Cấu hình Firebase Emulator không hợp lệ', 503);
  }
  if (!getApps().length) initializeApp({ credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID });
  try {
    return await getAuth().verifyIdToken(token, true);
  } catch {
    throw new AuthError('Phiên đăng nhập không hợp lệ');
  }
}

async function resolveUser({ token, devUserId, tokenOnly = false }) {
  if (token) {
    const claims = await verifyToken(token);
    try {
      return await provision(claims);
    } catch (error) {
      if (error instanceof AuthError) throw error;
      console.error('Identity sync failed', error.code);
      throw new AuthError('Không thể đồng bộ tài khoản', 503);
    }
  }
  if (tokenOnly || AUTH_MODE !== 'dev' || !devUserId) throw new AuthError('Chưa đăng nhập');
  const id = toId(devUserId);
  const user = id && (await getUser(id));
  if (!user) throw new AuthError('Tài khoản không tồn tại');
  if (user.isBanned) throw new AuthError('Tài khoản đã bị khoá', 403);
  return user;
}

export function provisionAccount(req, res) {
  return authenticate(req, res, () => res.json({ id: req.user.id, role: req.user.role }), true);
}

export function requireFirebaseAuth(req, res, next) {
  return authenticate(req, res, next, true);
}

export function requireAuth(req, res, next) {
  return authenticate(req, res, next, false);
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Chỉ Admin mới có quyền thực hiện thao tác này' });
  }
  next();
}

async function authenticate(req, res, next, tokenOnly) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    req.user = await resolveUser({ token, tokenOnly, devUserId: req.headers['x-user-id'] });
    req.userId = req.user.id;
    next();
  } catch (err) {
    res.status(err.status || 401).json({ error: err.message });
  }
}

export async function socketAuth(socket, next) {
  try {
    const { token, userId } = socket.handshake.auth || {};
    socket.data.user = await resolveUser({ token, devUserId: userId });
    socket.data.userId = socket.data.user.id;
    next();
  } catch (err) {
    next(new Error(err.message));
  }
}
