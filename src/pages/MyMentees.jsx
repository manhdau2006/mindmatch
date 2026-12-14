import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Search,
  MessageSquare,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Save,
  TrendingUp,
  Users,
  Award,
  Clock,
  FileText,
  Target,
  AlertCircle,
  Sparkles,
  Calendar,
} from 'lucide-react';
import MatchingUserBar from '../components/MatchingUserBar';
import UserAvatar from '../components/UserAvatar';
import {
  LEVEL_LABELS,
  MODE_LABELS,
  addMenteeGoal,
  deleteMenteeGoal,
  fetchMatches,
  fetchMe,
  fetchMyMentees,
  formatDateVi,
  getActiveUserId,
  setActiveUserId,
  updateMenteeGoal,
  updateMenteeMatch,
} from '../lib/matchingApi';

const STATUS_META = {
  active: { label: 'Đang đồng hành', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  paused: { label: 'Tạm dừng', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  completed: { label: 'Hoàn thành', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

export default function MyMentees() {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeUserId, setActiveUserIdState] = useState(() => getActiveUserId(location.search));
  const auth = useMemo(() => ({ userId: activeUserId }), [activeUserId]);

  const [currentUser, setCurrentUser] = useState(null);
  const [demoUsers, setDemoUsers] = useState([]);

  const [mentees, setMentees] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    paused: 0,
    completed: 0,
    avgProgress: 0,
    totalGoals: 0,
    completedGoals: 0,
  });
  const [studentMatches, setStudentMatches] = useState([]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState(null);

  const [notesDraft, setNotesDraft] = useState('');
  const [progressDraft, setProgressDraft] = useState(0);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalDate, setNewGoalDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const fromQuery = getActiveUserId(location.search);
    if (fromQuery !== activeUserId) {
      setActiveUserIdState(fromQuery);
    }
  }, [location.search]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const meRes = await fetchMe(auth);
      setCurrentUser(meRes.user);
      setDemoUsers(meRes.demoUsers || []);

      if (meRes.user.role === 'tutor') {
        const res = await fetchMyMentees(auth, { status: statusFilter, q: searchQuery });
        setMentees(res.mentees || []);
        setSummary(res.summary || summary);
        setSelectedMatchId((prev) => {
          if (prev && res.mentees.some((m) => m.id === prev)) return prev;
          return res.mentees[0]?.id || null;
        });
      } else {
        const list = await fetchMatches(auth);
        setStudentMatches(list || []);
        setMentees([]);
      }
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu Mentee');
    } finally {
      setLoading(false);
    }
  }, [auth, statusFilter, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedMentee = useMemo(
    () => mentees.find((m) => m.id === selectedMatchId) || null,
    [mentees, selectedMatchId]
  );

  useEffect(() => {
    if (selectedMentee) {
      setNotesDraft(selectedMentee.mentorNotes || '');
      setProgressDraft(selectedMentee.progress ?? 0);
    }
  }, [selectedMentee?.id, selectedMentee?.mentorNotes, selectedMentee?.progress]);

  const handleSaveNotesAndProgress = async () => {
    if (!selectedMentee) return;
    setSaving(true);
    setError('');
    try {
      await updateMenteeMatch(auth, selectedMentee.id, {
        mentorNotes: notesDraft,
        progress: Number(progressDraft),
      });
      showToast('Đã lưu ghi chú & tiến độ học viên');
      await loadData();
    } catch (err) {
      setError(err.message || 'Lưu thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedMentee) return;
    setSaving(true);
    setError('');
    try {
      await updateMenteeMatch(auth, selectedMentee.id, { status: newStatus });
      showToast(`Đã chuyển trạng thái sang "${STATUS_META[newStatus].label}"`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Cập nhật trạng thái thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    if (!selectedMentee || !newGoalTitle.trim()) return;
    setSaving(true);
    setError('');
    try {
      await addMenteeGoal(auth, selectedMentee.id, {
        title: newGoalTitle.trim(),
        targetDate: newGoalDate || undefined,
      });
      setNewGoalTitle('');
      setNewGoalDate('');
      showToast('Đã thêm mục tiêu mới');
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể thêm mục tiêu');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleGoal = async (goal) => {
    if (!selectedMentee) return;
    setError('');
    try {
      await updateMenteeGoal(auth, selectedMentee.id, goal.id, { completed: !goal.completed });
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể cập nhật mục tiêu');
    }
  };

  const handleDeleteGoal = async (goalId) => {
    if (!selectedMentee) return;
    setError('');
    try {
      await deleteMenteeGoal(auth, selectedMentee.id, goalId);
      showToast('Đã xóa mục tiêu');
      await loadData();
    } catch (err) {
      setError(err.message || 'Không thể xóa mục tiêu');
    }
  };

  const firstTutor = demoUsers.find((u) => u.role === 'tutor');

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <MatchingUserBar
        currentUser={currentUser}
        demoUsers={demoUsers}
        activeUserId={activeUserId}
        onSwitchUser={setActiveUserIdState}
      />

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-indigo-600" />
              <span>Quản lý Mentee của tôi</span>
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Theo dõi danh sách học viên đã Match, quản lý mục tiêu học tập, tiến độ và ghi chú riêng tư
            </p>
          </div>
          <Link
            to={`/matcher?as=${activeUserId}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm self-start sm:self-auto"
          >
            <Sparkles className="w-4 h-4" />
            <span>Tìm thêm kết nối</span>
          </Link>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {toast && (
          <div className="bg-emerald-600 text-white rounded-2xl px-4 py-3 text-sm font-medium shadow-md">
            {toast}
          </div>
        )}

        {/* If currently viewing as Student */}
        {!loading && currentUser?.role !== 'tutor' ? (
          <div className="space-y-5">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-amber-900">
                  <p className="font-bold">Trang My Mentees dành cho Gia sư / Mentor</p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Bạn đang đăng nhập tài khoản Học viên ({currentUser?.name}). Chuyển sang tài khoản Gia sư (vd: Thầy Hoàng Tuấn) để trải nghiệm đầy đủ tính năng quản lý học viên!
                  </p>
                </div>
              </div>
              {firstTutor && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveUserId(firstTutor.id);
                    setActiveUserIdState(firstTutor.id);
                    navigate(`/my-mentees?as=${firstTutor.id}`, { replace: true });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap"
                >
                  Chuyển sang {firstTutor.name}
                </button>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Các Gia sư đang đồng hành cùng bạn ({studentMatches.length})
              </h2>
              {studentMatches.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Bạn chưa Match với Gia sư nào. Hãy vào trang Ghép đôi để tìm Gia sư phù hợp!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {studentMatches.map((m) => (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar user={m.partner} size={48} showOnline />
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-slate-900 truncate">{m.partner.name}</h3>
                          <p className="text-xs text-slate-500 truncate">
                            {m.partner.tutorProfile?.headline}
                          </p>
                          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                            Tiến độ học tập: {m.progress}%
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/messages?as=${activeUserId}`)}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                      >
                        Nhắn tin
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ==================== MENTOR WORKSPACE ==================== */
          <>
            {/* Stats Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Tổng Mentee</span>
                  <Users className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">{summary.total}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {summary.active} đang học • {summary.paused} tạm dừng
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Đang đồng hành</span>
                  <Clock className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="text-2xl font-extrabold text-emerald-600 mt-1">{summary.active}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Lộ trình đang hoạt động</div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Tiến độ trung bình</span>
                  <TrendingUp className="w-4 h-4 text-sky-500" />
                </div>
                <div className="text-2xl font-extrabold text-indigo-600 mt-1">{summary.avgProgress}%</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {summary.completedGoals}/{summary.totalGoals} mục tiêu hoàn thành
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Đã hoàn thành</span>
                  <Award className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">{summary.completed}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Học viên tốt nghiệp lộ trình</div>
              </div>
            </div>

            {/* Filter + Search bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: 'all', label: `Tất cả (${summary.total})` },
                  { key: 'active', label: `Đang học (${summary.active})` },
                  { key: 'paused', label: `Tạm dừng (${summary.paused})` },
                  { key: 'completed', label: `Hoàn thành (${summary.completed})` },
                ].map((tab) => (
                  <button
                    type="button"
                    key={tab.key}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      statusFilter === tab.key
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên Mentee, môn học..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Master - Detail Workspace */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
                Đang tải danh sách Mentee...
              </div>
            ) : mentees.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
                <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">Không tìm thấy Mentee nào</h3>
                <p className="text-sm text-slate-500">
                  Hãy kiểm tra bộ lọc hoặc vào trang Ghép đôi để chấp nhận lượt thích từ học viên mới.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Mentee List */}
                <div className="lg:col-span-4 space-y-2.5">
                  {mentees.map((item) => {
                    const isSelected = item.id === selectedMentee?.id;
                    const doneGoals = item.goals.filter((g) => g.completed).length;
                    const st = STATUS_META[item.status] || STATUS_META.active;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setSelectedMatchId(item.id)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all ${
                          isSelected
                            ? 'bg-indigo-50/70 border-indigo-500 shadow-sm ring-1 ring-indigo-500'
                            : 'bg-white border-slate-200 hover:border-indigo-200'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <UserAvatar user={item.student} size={46} showOnline />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-bold text-sm text-slate-900 truncate">
                                {item.student.name}
                              </h3>
                              <span className="text-[11px] font-extrabold text-indigo-600">
                                {item.matchScore}%
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.badge}`}
                              >
                                {st.label}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {doneGoals}/{item.goals.length} mục tiêu
                              </span>
                            </div>

                            <div className="mt-2.5">
                              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                                <span>Tiến độ</span>
                                <span className="font-bold text-slate-700">{item.progress}%</span>
                              </div>
                              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-indigo-600 rounded-full transition-all"
                                  style={{ width: `${item.progress}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right: Selected Mentee Detail Workspace */}
                {selectedMentee && (
                  <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
                    {/* Detail Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                      <div className="flex items-center gap-3.5">
                        <UserAvatar user={selectedMentee.student} size={60} showOnline />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-lg font-bold text-slate-900">
                              {selectedMentee.student.name}
                            </h2>
                            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Match {selectedMentee.matchScore}%
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {selectedMentee.student.email} • Kết nối từ{' '}
                            {formatDateVi(selectedMentee.matchedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <select
                          aria-label="Trạng thái đồng hành"
                          value={selectedMentee.status}
                          disabled={saving}
                          onChange={(e) => handleStatusChange(e.target.value)}
                          className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="active">Đang đồng hành</option>
                          <option value="paused">Tạm dừng</option>
                          <option value="completed">Hoàn thành</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => navigate(`/messages?as=${activeUserId}`)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Nhắn tin</span>
                        </button>
                      </div>
                    </div>

                    {/* Mentee Preference Overview */}
                    {selectedMentee.student.menteePreference && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Nhu cầu & Nguyện vọng của học viên
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(selectedMentee.student.menteePreference.subjects || []).map((s) => (
                            <span
                              key={s}
                              className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-white border border-indigo-200 text-indigo-700"
                            >
                              {s}
                            </span>
                          ))}
                          <span className="text-xs px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600">
                            Trình độ: {LEVEL_LABELS[selectedMentee.student.menteePreference.level] || 'Cơ bản'}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600">
                            {MODE_LABELS[selectedMentee.student.menteePreference.preferredMode]}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600">
                            {selectedMentee.student.menteePreference.sessionsPerWeek} buổi/tuần
                          </span>
                        </div>
                        {selectedMentee.student.menteePreference.goalDescription && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            “{selectedMentee.student.menteePreference.goalDescription}”
                          </p>
                        )}
                      </div>
                    )}

                    {/* Goals Checklist */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Target className="w-4 h-4 text-emerald-600" />
                          <span>Mục tiêu học tập ({selectedMentee.goals.filter((g) => g.completed).length}/{selectedMentee.goals.length})</span>
                        </h3>
                        <span className="text-xs font-extrabold text-indigo-600">
                          Tiến độ: {progressDraft}%
                        </span>
                      </div>

                      {/* Progress slider */}
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300"
                            style={{ width: `${progressDraft}%` }}
                          />
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={progressDraft}
                          onChange={(e) => setProgressDraft(Number(e.target.value))}
                          className="w-24 accent-indigo-600"
                          title="Điều chỉnh thủ công % tiến độ"
                        />
                      </div>

                      {/* Checklist items */}
                      <div className="space-y-2">
                        {selectedMentee.goals.length === 0 ? (
                          <p className="text-xs text-slate-400 italic py-2">
                            Chưa có mục tiêu nào. Hãy thêm mục tiêu đầu tiên cho học viên bên dưới.
                          </p>
                        ) : (
                          selectedMentee.goals.map((goal) => (
                            <div
                              key={goal.id}
                              className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                                goal.completed
                                  ? 'bg-emerald-50/50 border-emerald-200/80'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleGoal(goal)}
                                className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                              >
                                {goal.completed ? (
                                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                                ) : (
                                  <Circle className="w-5 h-5 text-slate-300 hover:text-indigo-500 flex-shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <span
                                    className={`text-sm font-medium block truncate ${
                                      goal.completed ? 'line-through text-slate-400' : 'text-slate-800'
                                    }`}
                                  >
                                    {goal.title}
                                  </span>
                                  {goal.targetDate && (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                      <Calendar className="w-3 h-3" />
                                      Hạn: {formatDateVi(goal.targetDate)}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteGoal(goal.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Xóa mục tiêu"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Add Goal Form */}
                      <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={newGoalTitle}
                          onChange={(e) => setNewGoalTitle(e.target.value)}
                          placeholder="Thêm mục tiêu mới (vd: Hoàn thành module REST API)..."
                          className="flex-1 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <input
                          type="date"
                          value={newGoalDate}
                          onChange={(e) => setNewGoalDate(e.target.value)}
                          className="text-xs px-3 py-2.5 rounded-xl border border-slate-200 text-slate-600"
                        />
                        <button
                          type="submit"
                          disabled={saving || !newGoalTitle.trim()}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Thêm mục tiêu</span>
                        </button>
                      </form>
                    </div>

                    {/* Private Mentor Notes */}
                    <div className="space-y-2.5 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-indigo-600" />
                          <span>Ghi chú Mentoring riêng tư</span>
                        </h3>
                        <span className="text-[11px] text-slate-400">Chỉ mình bạn nhìn thấy</span>
                      </div>
                      <textarea
                        rows={4}
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        placeholder="Ghi lại nhận xét sau buổi học, điểm mạnh/yếu, tài liệu cần gửi ở buổi tiếp theo..."
                        className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleSaveNotesAndProgress}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                        >
                          <Save className="w-4 h-4" />
                          <span>{saving ? 'Đang lưu...' : 'Lưu ghi chú & tiến độ'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
