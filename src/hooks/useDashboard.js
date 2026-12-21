import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/chatApi';
import { fetchDiscover, fetchMatches } from '../lib/matchingApi';
import { recentConversations, summarizeBookings } from '../lib/dashboardUtils';

function list(value) {
  if (!Array.isArray(value) || value.some(item => !item?.id)) throw new Error('Dữ liệu không hợp lệ');
  return value;
}

async function identity(auth) {
  const { user } = await apiFetch('/api/bookings/me', { auth });
  if (!user?.id || !['student', 'tutor', 'admin'].includes(user.role)) throw new Error('Không rõ vai trò');
  return user;
}

const bookings = async auth => list(await apiFetch('/api/bookings/', { auth }));
async function matches(auth) {
  const rows = list(await fetchMatches(auth));
  if (rows.some(row => !row.partner?.id)) throw new Error('Thiếu thông tin kết nối');
  return rows;
}
const chats = async auth => recentConversations(list(await apiFetch('/api/conversations', { auth })));
const suggestions = async auth => list((await fetchDiscover(auth)).candidates).slice(0, 3);

function useSection(auth, load) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    if (!auth) return;
    let active = true;
    let busy = false;
    async function refresh() {
      if (!active || busy || globalThis.document?.hidden) return;
      busy = true;
      try {
        const data = await load(auth);
        if (active) setState({ data, auth, attempt });
      } catch {
        if (active) setState({ error: true, auth, attempt });
      } finally {
        busy = false;
      }
    }
    // Avoid duplicate initial requests during React StrictMode's setup/cleanup.
    Promise.resolve().then(refresh);
    const timer = setInterval(refresh, 30000);
    globalThis.document?.addEventListener('visibilitychange', refresh);
    globalThis.window?.addEventListener?.('online', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      globalThis.document?.removeEventListener('visibilitychange', refresh);
      globalThis.window?.removeEventListener?.('online', refresh);
    };
  }, [auth, attempt, load]);
  const loading = state.auth !== auth || state.attempt !== attempt;
  return loading ? { loading } : { ...state, retry: () => setAttempt(n => n + 1) };
}

export default function useDashboard(account) {
  const auth = useMemo(() => ({ getToken: () => account.getIdToken() }), [account]);
  const me = useSection(auth, identity);
  const role = me.data?.role;
  // Invalidate all participant data when the effective role changes.
  const participant = useMemo(() => role && role !== 'admin' ? { ...auth } : null, [auth, role]);
  const schedule = useSection(participant, bookings);
  const connections = useSection(participant, matches);
  const messages = useSection(participant, chats);
  const tutors = useSection(role === 'student' ? participant : null, suggestions);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 30000);
    globalThis.document?.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      globalThis.document?.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const summary = useMemo(() => schedule.data && summarizeBookings(schedule.data, now), [schedule.data, now]);
  return { me, schedule, connections, messages, tutors, summary, now };
}
