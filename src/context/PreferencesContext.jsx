import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { io } from 'socket.io-client';
import { Link } from 'react-router-dom';
import { db } from '../lib/firebase';
import { API_URL, socketAuth } from '../lib/chatApi';
import { preferenceDefaults, readPreferences, notificationFor, notificationTypes } from '../lib/accountPreferences';
import { useAuth } from './AuthContext';

const Context = createContext(null);
export const usePreferences = () => useContext(Context);
const appearanceEnabled = false;
const notices = {
  messages: ['Bạn có tin nhắn mới', 'You have a new message'],
  matches: ['Bạn có kết nối mới', 'You have a new match'],
  bookings: ['Lịch học vừa được cập nhật', 'Your booking has been updated'],
};

function AccountPreferences({ uid, children }) {
  const { currentUser, backendId } = useAuth();
  const [preferences, setPreferences] = useState(preferenceDefaults);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [alerts, setAlerts] = useState([]);
  const [latest, setLatest] = useState(null);
  const seq = useRef(0);
  const active = useRef(preferences);
  active.current = preferences;

  useEffect(() => {
    if (!uid) return;
    setFailed(false);
    return onSnapshot(doc(db, 'accountSettings', uid), { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return;
      setPreferences(readPreferences(snap.data()));
      setReady(true);
    }, () => { setFailed(true); setReady(false); });
  }, [uid, attempt]);

  useLayoutEffect(() => {
    document.documentElement.lang = preferences.language;
    if (!appearanceEnabled) {
      document.documentElement.dataset.theme = 'light';
      return;
    }
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = preferences.appearance === 'system'
        ? (system.matches ? 'dark' : 'light') : preferences.appearance;
    };
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [preferences.language, preferences.appearance]);

  useEffect(() => {
    if (!ready || !backendId || !uid) return;
    const socket = io(API_URL, { auth: socketAuth({ getToken: () => currentUser.getIdToken() }) });
    for (const event of Object.keys(notificationTypes)) {
      socket.on(event, data => {
        const type = notificationFor(event, data, active.current, backendId);
        if (!type) return;
        const notice = { ...type, id: ++seq.current };
        setAlerts(list => [notice, ...list].slice(0, 30));
        setLatest(notice);
      });
    }
    return () => socket.disconnect();
  }, [uid, currentUser, ready, backendId]);

  useEffect(() => {
    if (!latest) return;
    const timer = setTimeout(() => setLatest(null), 6000);
    return () => clearTimeout(timer);
  }, [latest]);

  const label = key => notices[key][preferences.language === 'en' ? 1 : 0];
  const save = (key, value) => setDoc(doc(db, 'accountSettings', uid), { [key]: value }, { merge: true });
  return <Context.Provider value={{ preferences, save, ready, failed, retry: () => setAttempt(n => n + 1), alerts, label }}>
    {children}
    {latest && preferences[latest.key] && <div role="status" className="fixed top-4 right-4 z-50 account-card">
      <Link to={latest.path} onClick={() => setLatest(null)}>{label(latest.key)}</Link>
    </div>}
  </Context.Provider>;
}

export function PreferencesProvider({ children }) {
  const { emailVerified, currentUser } = useAuth();
  const uid = emailVerified ? currentUser.uid : null;
  return <AccountPreferences key={uid ?? 'guest'} uid={uid}>{children}</AccountPreferences>;
}
