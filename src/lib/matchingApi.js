import { apiFetch } from './chatApi';

export function formatMatchScore(score, suffix = '') {
  return Number.isFinite(score) ? `${score}%${suffix}` : 'Chưa đủ dữ liệu để đánh giá';
}

export const SUBJECT_OPTIONS = [
  'React',
  'Frontend',
  'Node.js',
  'Backend',
  'TypeScript',
  'JavaScript',
  'Python',
  'AI/ML',
  'Data Science',
  'UI/UX',
  'Figma',
  'IELTS',
  'Tiếng Anh giao tiếp',
  'TOEIC',
  'Writing',
  'Thuật toán',
  'C++',
  'Toán cao cấp',
  'PostgreSQL',
  'System Design',
];

export const GOAL_OPTIONS = [
  'Làm đồ án tốt nghiệp',
  'Chuẩn bị phỏng vấn',
  'Chuyển ngành',
  'Xây dựng Portfolio',
  'Nâng band IELTS',
  'Củng cố nền tảng',
  'Nghiên cứu AI',
  'Thi học bổng',
];

export const LANGUAGE_OPTIONS = ['Tiếng Việt', 'Tiếng Anh', 'Tiếng Nhật', 'Tiếng Hàn'];

const presetLabels = {
  'Tiếng Anh giao tiếp': 'Tiếng Anh giao tiếp',
  'Toán cao cấp': 'Toán cao cấp',
  'Thuật toán': 'Thuật toán',
  'Làm đồ án tốt nghiệp': 'Làm đồ án tốt nghiệp',
  'Chuẩn bị phỏng vấn': 'Chuẩn bị phỏng vấn',
  'Chuyển ngành': 'Chuyển ngành',
  'Xây dựng Portfolio': 'Xây dựng Portfolio',
  'Nâng band IELTS': 'Nâng band IELTS',
  'Củng cố nền tảng': 'Củng cố nền tảng',
  'Nghiên cứu AI': 'Nghiên cứu AI',
  'Thi học bổng': 'Thi học bổng',
  'Tiếng Việt': 'Tiếng Việt',
  'Tiếng Anh': 'Tiếng Anh',
  'Tiếng Nhật': 'Tiếng Nhật',
  'Tiếng Hàn': 'Tiếng Hàn',
};
export const presetLabel = value => Object.hasOwn(presetLabels, value) ? presetLabels[value] : value;

export const LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Mới bắt đầu', desc: 'Cần lộ trình bài bản từ gốc' },
  { value: 'intermediate', label: 'Trung cấp', desc: 'Đã có nền tảng, muốn làm dự án thực tế' },
  { value: 'advanced', label: 'Nâng cao', desc: 'Tối ưu sâu, luyện phỏng vấn & chuyên môn' },
];

export const MODE_OPTIONS = [
  { value: 'any', label: 'Linh hoạt tất cả' },
  { value: 'online', label: 'Học Online' },
  { value: 'offline', label: 'Học trực tiếp' },
  { value: 'hybrid', label: 'Kết hợp (Hybrid)' },
];

export const MODE_LABELS = {
  online: 'Online',
  offline: 'Trực tiếp',
  hybrid: 'Online & Trực tiếp',
  any: 'Linh hoạt',
};

export const LEVEL_LABELS = {
  beginner: 'Mới bắt đầu',
  intermediate: 'Trung cấp',
  advanced: 'Nâng cao',
};

export const DAYS = [
  { key: 'mon', label: 'T2' },
  { key: 'tue', label: 'T3' },
  { key: 'wed', label: 'T4' },
  { key: 'thu', label: 'T5' },
  { key: 'fri', label: 'T6' },
  { key: 'sat', label: 'T7' },
  { key: 'sun', label: 'CN' },
];

export const PERIODS = [
  { key: 'morning', label: 'Sáng' },
  { key: 'afternoon', label: 'Chiều' },
  { key: 'evening', label: 'Tối' },
];

export const WEIGHT_LABELS = {
  subject: { label: 'Chuyên môn / Môn học', desc: 'Mức độ phù hợp về môn học và trình độ' },
  budget: { label: 'Học phí & Ngân sách', desc: 'Mức học phí phù hợp ngân sách' },
  schedule: { label: 'Lịch rảnh phù hợp', desc: 'Trùng khung giờ có thể học' },
  mode: { label: 'Hình thức & Khu vực', desc: 'Online / Trực tiếp & thành phố' },
  experience: { label: 'Kinh nghiệm & Ngôn ngữ', desc: 'Số năm kinh nghiệm & ngôn ngữ' },
};

export function formatVnd(amount) {
  if (!amount && amount !== 0) return 'Thỏa thuận';
  return `${Number(amount).toLocaleString('vi-VN')}đ`;
}

export function formatSlotLabel(slotKey) {
  const [dayKey, periodKey] = String(slotKey || '').split('_');
  const day = DAYS.find((d) => d.key === dayKey)?.label || dayKey;
  const period = PERIODS.find((p) => p.key === periodKey)?.label || periodKey;
  return `${period} ${day}`;
}

export function formatDateVi(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ---------- API Calls ----------

export function fetchMe(auth) {
  return apiFetch('/api/matching/me', { auth });
}

export function fetchPreferences(auth) {
  return apiFetch('/api/matching/preferences', { auth });
}

export function savePreferences(auth, payload) {
  return apiFetch('/api/matching/preferences', {
    auth,
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchDiscover(auth, filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, val]) => {
    if (val === undefined || val === null || val === '' || val === 'all') return;
    if (Array.isArray(val)) {
      if (val.length) params.set(key, val.join(','));
      return;
    }
    params.set(key, String(val));
  });
  const qs = params.toString();
  return apiFetch(`/api/matching/discover${qs ? `?${qs}` : ''}`, { auth });
}

export function sendInteraction(auth, { targetUserId, action, introMessage }) {
  return apiFetch('/api/matching/interactions', {
    auth,
    method: 'POST',
    body: JSON.stringify({ targetUserId, action, introMessage }),
  });
}

export function undoInteraction(auth, targetUserId) {
  return apiFetch(`/api/matching/interactions/${targetUserId}`, {
    auth,
    method: 'DELETE',
  });
}

export function fetchLikes(auth) {
  return apiFetch('/api/matching/likes', { auth });
}

export function fetchMatches(auth) {
  return apiFetch('/api/matching/matches', { auth });
}

export function unmatch(auth, matchId) {
  return apiFetch(`/api/matching/matches/${matchId}`, {
    auth,
    method: 'DELETE',
  });
}

export function fetchMyMentees(auth, { status, q } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'all') params.set('status', status);
  if (q && q.trim()) params.set('q', q.trim());
  const qs = params.toString();
  return apiFetch(`/api/matching/my-mentees${qs ? `?${qs}` : ''}`, { auth });
}

export function updateMenteeMatch(auth, matchId, payload) {
  return apiFetch(`/api/matching/my-mentees/${matchId}`, {
    auth,
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function addMenteeGoal(auth, matchId, payload) {
  return apiFetch(`/api/matching/my-mentees/${matchId}/goals`, {
    auth,
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMenteeGoal(auth, matchId, goalId, payload) {
  return apiFetch(`/api/matching/my-mentees/${matchId}/goals/${goalId}`, {
    auth,
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteMenteeGoal(auth, matchId, goalId) {
  return apiFetch(`/api/matching/my-mentees/${matchId}/goals/${goalId}`, {
    auth,
    method: 'DELETE',
  });
}

export function fetchMatchingStats(auth) {
  return apiFetch('/api/matching/stats', { auth });
}
