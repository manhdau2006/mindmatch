import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export const accountRoles = { mentor: 'Gia sư', mentee: 'Học viên' };

export const reviewStatuses = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
};

export function getAccountPath({ emailVerified, isAdmin, userProfile }) {
  if (!emailVerified) return '/verify-email';
  if (isAdmin) return '/admin/tutors';
  return userProfile?.onboardingComplete ? '/profile' : '/onboarding';
}

export function authErrorMessage(error, fallback) {
  const messages = {
    'auth/email-already-in-use': 'Email này đã được đăng ký. Bạn có thể đăng nhập hoặc đặt lại mật khẩu.',
    'auth/invalid-email': 'Vui lòng nhập địa chỉ email hợp lệ.',
    'auth/invalid-credential': 'Email hoặc mật khẩu chưa đúng.',
    'auth/wrong-password': 'Mật khẩu chưa đúng.',
    'auth/invalid-login-credentials': 'Email hoặc mật khẩu chưa đúng.',
    'auth/user-not-found': 'Email hoặc mật khẩu chưa đúng.',
    'auth/missing-password': 'Vui lòng nhập mật khẩu.',
    'auth/weak-password': 'Mật khẩu phải có ít nhất 6 ký tự.',
    'auth/password-does-not-meet-requirements': 'Mật khẩu chưa đáp ứng yêu cầu của dự án.',
    'auth/too-many-requests': 'Bạn đã thử quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.',
    'auth/network-request-failed': 'Không thể kết nối với Firebase. Vui lòng kiểm tra kết nối rồi thử lại.',
    'auth/operation-not-allowed': 'Phương thức Email/Mật khẩu cần được bật trong Firebase Authentication.',
    'auth/user-disabled': 'Tài khoản này đã bị vô hiệu hóa.',
  };

  return messages[error?.code] ?? fallback;
}

export function profileSkills(skills) {
  return Array.isArray(skills) ? skills.filter((skill) => typeof skill === 'string') : [];
}

function sameProfile(left, right) {
  if (!left || !right) return !left && !right;
  return ['role', 'fullName', 'bio', 'experience', 'onboardingComplete'].every(
    key => left[key] === right[key],
  ) && JSON.stringify(left.skills) === JSON.stringify(right.skills);
}

export async function saveProfile(user, fields, original) {
  const ref = doc(db, 'users', user.uid);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    // A form may have been open while another tab updated or created the profile.
    if (original !== undefined && !sameProfile(snapshot.data(), original)) {
      throw new Error('Hồ sơ đã thay đổi. Vui lòng tải lại trang để xem bản mới nhất.');
    }
    const details = { ...fields, onboardingComplete: true, updatedAt: serverTimestamp() };

    if (snapshot.exists()) {
      if (snapshot.data().role !== fields.role) {
        throw new Error('Vai trò của hồ sơ đã thay đổi. Vui lòng tải lại trang.');
      }
      // Patch legacy documents in place, retaining avatar, createdAt and other metadata.
      delete details.role;
      transaction.update(ref, details);
    } else {
      transaction.set(ref, {
        ...details,
        uid: user.uid,
        email: user.email,
        createdAt: serverTimestamp(),
      });
    }
  });
  return { ...fields, onboardingComplete: true };
}

export function tutorApplicationRef(uid) {
  return doc(db, 'tutorApplications', uid);
}

export async function submitTutorApplication(uid, saved) {
  const ref = tutorApplicationRef(uid);

  await runTransaction(db, async (transaction) => {
    const profile = (await transaction.get(doc(db, 'users', uid))).data();
    const existing = (await transaction.get(ref)).data();

    if (saved && !sameProfile(profile, saved)) {
      throw new Error('Hồ sơ đã thay đổi. Vui lòng kiểm tra lại trước khi gửi.');
    }
    if (profile?.role !== 'mentor' || !profile.onboardingComplete) {
      throw new Error('Vui lòng hoàn tất hồ sơ gia sư trước khi gửi.');
    }
    if (existing && existing.status !== 'rejected') {
      throw new Error('Hồ sơ này đã được gửi.');
    }

    const { fullName, email, skills, bio, experience } = profile;
    transaction.set(ref, {
      status: 'pending',
      profile: { fullName, email, skills, bio, experience },
      submittedAt: serverTimestamp(),
      reviewedAt: null,
      reviewerUid: null,
      reviewNote: '',
    });
  });
}

export async function reviewTutorApplication(application, reviewerUid, status, reviewNote) {
  const ref = tutorApplicationRef(application.id);

  await runTransaction(db, async (transaction) => {
    const current = (await transaction.get(ref)).data();
    if (current?.status !== 'pending' || !current.submittedAt.isEqual(application.submittedAt)) {
      throw new Error('Hồ sơ đã thay đổi. Vui lòng mở lại bản mới nhất.');
    }

    transaction.update(ref, {
      status,
      reviewNote,
      reviewerUid,
      reviewedAt: serverTimestamp(),
    });
  });
}
