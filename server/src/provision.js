import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { prisma } from './db.js';

export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

const conflict = () => new AuthError('Email đã được sử dụng. Liên hệ hỗ trợ để xác minh tài khoản.', 409);

export function isApprovedTutor(uid, review) {
  return Boolean(review?.status === 'approved' && review.reviewedAt instanceof Timestamp &&
    typeof review.reviewerUid === 'string' && review.reviewerUid && review.reviewerUid !== uid);
}

export async function provision({ uid, email, email_verified }) {
  if (email_verified !== true || typeof email !== 'string' || !email.trim()) {
    throw new AuthError('Vui lòng xác minh email', 403);
  }
  if (!uid || uid.includes('/')) throw new AuthError('UID không hợp lệ');
  email = email.trim().toLowerCase();
  const db = getFirestore();
  const profile = (await db.collection('users').doc(uid).get()).data();
  if (profile?.uid !== uid || profile.onboardingComplete !== true ||
      !['mentee', 'mentor'].includes(profile.role) ||
      typeof profile.fullName !== 'string' || !profile.fullName.trim() ||
      [...profile.fullName].length > 100) {
    throw new AuthError('Vui lòng hoàn tất hồ sơ', 403);
  }

  const name = profile.fullName.trim();
  let role = 'student';
  if (profile.role === 'mentor') {
    const review = (await db.collection('tutorApplications').doc(uid).get()).data();
    // Firestore rules reserve this transition for a different verified admin.
    if (isApprovedTutor(uid, review)) {
      role = 'tutor';
    }
  }

  try {
    return await prisma.$transaction(async tx => {
      // Serialize first logins across server processes without holding a lock during Firebase I/O.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${uid}, 0))`;
      const user = await tx.user.findUnique({ where: { firebaseUid: uid } });
      if (user?.isBanned) throw new AuthError('Tài khoản đã bị khoá', 403);
      const effectiveRole = user?.role === 'admin' ? 'admin' : role;
      if (user?.email === email && user.name === name && user.role === effectiveRole) return user;
      if (user?.email !== email && await tx.user.findFirst({
        where: {
          email: { equals: email, mode: 'insensitive' },
          ...(user && { id: { not: user.id } }),
        },
        select: { id: true },
      })) throw conflict();

      const data = { email, name, role: effectiveRole };
      return user
        ? tx.user.update({ where: { id: user.id, firebaseUid: uid, role: user.role, isBanned: false }, data })
        : tx.user.create({ data: { ...data, firebaseUid: uid } });
    });
  } catch (error) {
    if (error.code === 'P2002') throw conflict();
    throw error;
  }
}
