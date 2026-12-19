// Loaded only by the isolated production-mode test child. Keep real DB mapping and auth middleware.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

getAuth(initializeApp({ projectId: "test-only" })).verifyIdToken = async (token, checkRevoked) => {
  if (!checkRevoked || token !== process.env.TEST_UID) throw new Error("Invalid test token");
  return { uid: token };
};
