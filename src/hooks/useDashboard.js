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
    // Defer until after StrictMode's initial setup/cleanup cycle.
    Promise.resolve().then(async () => {
      if (!active) return;
      try {
        const data = await load(auth);
        if (active) setState({ data, auth, attempt });
      } catch {
        if (active) setState({ error: true, auth, attempt });
      }
    });
    return () => { active = false; };
  }, [auth, attempt, load]);
  const loading = state.auth !== auth || state.attempt !== attempt;
  return loading ? { loading } : { ...state, retry: () => setAttempt(n => n + 1) };
}

export default function useDashboard(account) {
  const auth = useMemo(() => ({ getToken: () => account.getIdToken() }), [account]);
  const me = useSection(auth, identity);
  const role = me.data?.role;
  const participant = role && role !== 'admin' ? auth : null;
  const schedule = useSection(participant, bookings);
  const connections = useSection(participant, matches);
  const messages = useSection(participant, chats);
  const tutors = useSection(role === 'student' ? auth : null, suggestions);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const summary = useMemo(() => schedule.data && summarizeBookings(schedule.data, now), [schedule.data, now]);
  return { me, schedule, connections, messages, tutors, summary, now };
}
