import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  getIdTokenResult,
  onIdTokenChanged,
  signOut,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { apiFetch } from '../lib/chatApi';
import { auth, db } from '../lib/firebase';

const AuthContext = createContext(null);
const invalidSessionCodes = new Set([
  'auth/invalid-user-token',
  'auth/user-token-expired',
  'auth/user-disabled',
  'auth/user-not-found',
]);
const signedOut = {
  currentUser: null,
  emailVerified: false,
  isAdmin: false,
  checkingSession: false,
  authError: null,
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(signedOut);
  const [loading, setLoading] = useState(Boolean(auth));
  const [profile, setProfile] = useState(null);
  const [profileAttempt, setProfileAttempt] = useState(0);

  useEffect(() => {
    if (!auth) return;

    let latest = 0;
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const request = ++latest;

      if (!user) {
        setSession(signedOut);
        setLoading(false);
        return;
      }

      setSession((previous) =>
        previous.currentUser === user
          ? (previous.isAdmin ? { ...previous, checkingSession: true, isAdmin: false } : previous)
          : { ...signedOut, currentUser: user, checkingSession: true },
      );

      try {
        const { claims } = await getIdTokenResult(user);
        if (latest !== request) return;
        setSession({
          currentUser: user,
          emailVerified: claims.email_verified === true,
          isAdmin: claims.email_verified === true && claims.admin === true,
          checkingSession: false,
          authError: null,
        });
      } catch (error) {
        if (latest !== request) return;

        if (auth.currentUser === user && invalidSessionCodes.has(error.code)) {
          try {
            await signOut(auth);
            return;
          } catch {
            if (latest !== request) return;
          }
        }

        setSession({ ...signedOut, currentUser: user, authError: error });
      } finally {
        if (latest === request) setLoading(false);
      }
    });

    return () => {
      latest++;
      unsubscribe();
    };
  }, []);

  const uid = session.emailVerified ? session.currentUser.uid : null;

  useEffect(() => {
    if (!uid) {
      setProfile(null);
      return;
    }

    let active = true;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid), { includeMetadataChanges: true },
      (snapshot) => {
        if (active && !snapshot.metadata?.hasPendingWrites) {
          setProfile({ uid, data: snapshot.data() ?? null, error: null });
        }
      },
      (error) => active && setProfile({ uid, data: null, error }),
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [uid, profileAttempt]);

  const [sync, setSync] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const user = session.currentUser;
  const ready = uid && profile?.uid === uid && profile.data?.onboardingComplete === true;
  useEffect(() => {
    if (!ready) {
      setSync(null);
      return;
    }
    const controller = new AbortController();
    const finish = (error, id) => {
      if (!controller.signal.aborted) setSync({ user, profile, error, id });
    };
    apiFetch('/api/auth/provision', {
      method: 'POST', auth: { getToken: () => user.getIdToken() }, signal: controller.signal,
    }).then(result => finish(null, result.id), finish);
    return () => controller.abort();
  }, [ready, profile, user, attempt]);

  const synced = sync?.user === user && sync?.profile === profile;
  return (
    <AuthContext.Provider value={{
      ...session,
      backendId: synced && !sync.error ? sync.id : null,
      provisioning: Boolean(ready && !synced),
      provisionError: synced ? sync.error : null,
      retryProvision: () => {
        setSync(null);
        setAttempt(value => value + 1);
      },
      loading,
      userProfile: uid && profile?.uid === uid ? profile.data : null,
      profileLoading: Boolean(uid && profile?.uid !== uid),
      profileError: uid && profile?.uid === uid ? profile.error : null,
      retryProfile: () => {
        setProfile(null);
        setProfileAttempt((attempt) => attempt + 1);
      },
      login: (email, password) => signInWithEmailAndPassword(auth, email, password),
      register: (email, password) => createUserWithEmailAndPassword(auth, email, password),
      logout: () => signOut(auth),
    }}>
      {loading ? (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-medium text-gray-600">Đang khởi tạo phiên đăng nhập...</p>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

// Custom hook để sử dụng AuthContext một cách thuận tiện
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
};
