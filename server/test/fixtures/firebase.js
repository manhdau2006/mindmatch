// Loaded only by the isolated production-mode test child. Keep real DB mapping and auth middleware.
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

getAuth(initializeApp({ projectId: "test-only" })).verifyIdToken = async (token, checkRevoked) => {
  if (!checkRevoked || token !== process.env.TEST_UID) throw new Error("Invalid test token");
  return { uid: token, email_verified: true, email: `support-${token}-2@test.invalid` };
};

getFirestore().collection = collection => ({
  doc: uid => ({
    get: async () => ({
      data: () => collection === 'users'
        ? { uid, onboardingComplete: true, fullName: 'Support test tutor', role: 'mentor' }
        : { status: 'approved', reviewedAt: Timestamp.now(), reviewerUid: 'reviewer' },
    }),
  }),
});
