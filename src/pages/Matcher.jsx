import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Heart,
  X,
  Star,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  Layers,
  MessageSquare,
  Calendar,
  MapPin,
  Clock,
  CheckCircle2,
  Briefcase,
  RotateCcw,
  Send,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  UserMinus,
  AlertCircle,
  Sparkle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { localizeMatchReason } from '../lib/serverCopy';
import UserAvatar from '../components/UserAvatar';
import {
  DAYS,
  LEVEL_LABELS,
  MODE_LABELS,
  WEIGHT_LABELS,
  fetchDiscover,
  fetchLikes,
  fetchMatches,
  fetchMe,
  formatDateVi,
  formatMatchScore,
  formatSlotLabel,
  formatVnd,
  presetLabel,
  sendInteraction,
  undoInteraction,
  unmatch,
} from '../lib/matchingApi';

function scoreBadgeStyle(score) {
  if (score >= 85) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (score >= 70) return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (score >= 50) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
}

function MatchScoreBreakdown({ breakdown }) {
  if (!breakdown) return null;
  return (
    <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
      <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
        Chi tiết điểm tương thích
      </div>
      {Object.entries(WEIGHT_LABELS).map(([key, meta]) => {
        const val = breakdown[key];
        return (
          <div key={key} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-600">{meta.label}</span>
              <span className="font-bold text-slate-800">{Number.isFinite(val) ? `${val}%` : 'Chưa có dữ liệu'}</span>
            </div>
            {Number.isFinite(val) && (
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    val >= 80 ? 'bg-emerald-500' : val >= 50 ? 'bg-indigo-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${val}%` }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const DEFAULT_FILTERS = {
  q: '',
  subjects: [],
  mode: 'all',
  maxRate: '',
  minExperience: '',
  minRating: '',
  minScore: '',
  sort: 'score',
  includeInteracted: false,
};

export default function Matcher() {
  const navigate = useNavigate();
  const { currentUser: account } = useAuth();
  const auth = useMemo(() => ({ getToken: () => account.getIdToken() }), [account]);

  const [currentUser, setCurrentUser] = useState(null);

  const [activeTab, setActiveTab] = useState('discover'); // 'discover' | 'likes' | 'matches'
  const [viewMode, setViewMode] = useState('deck'); // 'deck' | 'grid'
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const [candidates, setCandidates] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [hasPreference, setHasPreference] = useState(true);
  const [likesData, setLikesData] = useState({ incoming: [], outgoing: [] });
  const [matches, setMatches] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [expandedBreakdownId, setExpandedBreakdownId] = useState(null);
  const [lastPassedUser, setLastPassedUser] = useState(null);

  // Intro message modal state
  const [introModal, setIntroModal] = useState(null); // { candidate, action }
  const [introText, setIntroText] = useState('');

  // Match celebration modal
  const [matchModal, setMatchModal] = useState(null); // { partner, matchScore, conversationId }

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, discoverRes, likesRes, matchesRes] = await Promise.all([
        fetchMe(auth),
        fetchDiscover(auth, filters),
        fetchLikes(auth),
        fetchMatches(auth),
      ]);
      setCurrentUser(meRes.user);
      setCandidates(discoverRes.candidates || []);
      setAvailableSubjects(discoverRes.availableSubjects || []);
      setHasPreference(discoverRes.hasPreference);
      setLikesData(likesRes || { incoming: [], outgoing: [] });
      setMatches(matchesRes || []);
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu ghép đôi. Hãy đảm bảo server đang chạy.');
    } finally {
      setLoading(false);
    }
  }, [auth, filters]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAction = async (candidate, action, introMessage = '') => {
    setBusyId(candidate.id);
    setError('');
    try {
      const res = await sendInteraction(auth, {
        targetUserId: candidate.id,
        action,
        introMessage: introMessage.trim() || undefined,
      });

      if (action === 'pass') {
        setLastPassedUser(candidate);
        showToast(`Đã bỏ qua ${candidate.name}`);
      } else if (res.matched) {
        setLastPassedUser(null);
        setMatchModal({
          partner: res.partner || candidate,
          matchScore: res.matchScore,
          conversationId: res.conversationId,
        });
      } else {
        setLastPassedUser(null);
        showToast(
          action === 'superlike'
            ? `Đã gửi Siêu thích tới ${candidate.name}!`
            : `Đã gửi lượt thích tới ${candidate.name}`
        );
      }

      setIntroModal(null);
      setIntroText('');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Không thể xử lý thao tác');
    } finally {
      setBusyId(null);
    }
  };

  const handleUndo = async (targetUserId, name) => {
    setBusyId(targetUserId);
    setError('');
    try {
      await undoInteraction(auth, targetUserId);
      if (lastPassedUser?.id === targetUserId) setLastPassedUser(null);
      showToast(`Đã hoàn tác thao tác với ${name}`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Không thể hoàn tác');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnmatch = async (match) => {
    if (!window.confirm(`Bạn có chắc muốn hủy kết nối Match với ${match.partner.name}?`)) return;
    setBusyId(match.id);
    setError('');
    try {
      await unmatch(auth, match.id);
      showToast(`Đã hủy kết nối với ${match.partner.name}`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Hủy kết nối thất bại');
    } finally {
      setBusyId(null);
    }
  };

  const toggleFilterSubject = (subject) => {
    setFilters((prev) => {
      const exists = prev.subjects.includes(subject);
      return {
        ...prev,
        subjects: exists ? prev.subjects.filter((s) => s !== subject) : [...prev.subjects, subject],
      };
    });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.q.trim()) count++;
    if (filters.subjects.length) count++;
    if (filters.mode !== 'all') count++;
    if (filters.maxRate) count++;
    if (filters.minExperience) count++;
    if (filters.minRating) count++;
    if (filters.minScore) count++;
    if (filters.includeInteracted) count++;
    return count;
  }, [filters]);

  const isStudent = currentUser?.role !== 'tutor';
  const topCandidate = candidates[0] || null;

  const renderProfileCardContent = (item, compact = false) => {
    const tp = item.tutorProfile;
    const mp = item.menteePreference;
    const schedule = (isStudent ? tp : mp)?.weeklySchedule;
    const slots = isStudent ? tp?.availableSlots : mp?.preferredSlots;
    const subjects = (isStudent ? tp?.subjects : mp?.subjects) || [];
    const isExpanded = expandedBreakdownId === item.id;

    return (
      <div className="space-y-4">
        {/* Top identity + score */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <UserAvatar user={item} size={compact ? 56 : 72} showOnline />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className={`font-bold text-slate-900 truncate ${compact ? 'text-base' : 'text-xl'}`}>
                  {item.name}
                </h3>
                {tp?.isVerified && (
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" title="Gia sư đã xác minh" />
                )}
              </div>
              <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                {isStudent
                  ? tp?.headline || 'Gia sư MindMatch'
                  : `Học viên • Trình độ ${LEVEL_LABELS[mp?.level] || 'chưa cập nhật'}`}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
                {isStudent && tp && (
                  <>
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {tp.reviewCount ? Number(tp.rating).toFixed(1) + ' (' + tp.reviewCount + ')' : 'Chưa có đánh giá'}
                    </span>
                    <span>•</span>
                    <span className="font-bold text-slate-800">{formatVnd(tp.hourlyRate)}/giờ</span>
                    {tp.location && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" />
                          {tp.location}
                        </span>
                      </>
                    )}
                  </>
                )}
                {!isStudent && mp && (
                  <>
                    <span className="font-semibold text-indigo-700">
                      Ngân sách: {mp.maxBudget ? `${formatVnd(mp.maxBudget)}/giờ` : 'Linh hoạt'}
                    </span>
                    <span>•</span>
                    <span>{mp.sessionsPerWeek} buổi/tuần</span>
                    {mp.location && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" />
                          {mp.location}
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Match score pill */}
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            <div
              className={`px-3 py-1.5 rounded-2xl border text-center ${scoreBadgeStyle(item.matchScore)}`}
            >
              <div className={item.matchScore == null ? 'max-w-28 text-xs font-bold' : 'text-lg font-extrabold leading-none'}>
                {formatMatchScore(item.matchScore)}
              </div>
              {item.matchScore != null && <div className="text-[10px] font-semibold mt-0.5">Phù hợp</div>}
            </div>
            {item.likedMe && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 animate-pulse">
                <Heart className="w-3 h-3 fill-rose-500" />
                Đã thích bạn
              </span>
            )}
          </div>
        </div>

        {/* Incoming intro message if they liked me */}
        {item.incomingIntroMessage && (
          <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 text-xs text-rose-900">
            <span className="font-bold block mb-0.5">Lời nhắn từ {item.name}:</span>
            “{item.incomingIntroMessage}”
          </div>
        )}

        {/* Bio / Goal description */}
        <p className="text-sm text-slate-600 leading-relaxed">
          {isStudent
            ? tp?.bio || 'Chưa có mô tả chi tiết.'
            : mp?.goalDescription || 'Học viên đang tìm Gia sư phù hợp với lộ trình học tập.'}
        </p>

        {/* Subjects */}
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((sub) => {
            const isMatched = item.matchedSubjects?.includes(sub);
            return (
              <span
                key={sub}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                  isMatched
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                {presetLabel(sub)}
              </span>
            );
          })}
        </div>

        {/* Meta chips: mode, experience, schedule overlap */}
        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
          {isStudent && tp && (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100">
                <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                {tp.experienceYears != null ? tp.experienceYears + ' năm kinh nghiệm' : 'Kinh nghiệm chưa cập nhật'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100">
                {MODE_LABELS[tp.teachingMode] || 'Hình thức thỏa thuận'}
              </span>
            </>
          )}
          {!isStudent && mp && (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100">
                Hình thức: {MODE_LABELS[mp.preferredMode] || 'Chưa cập nhật'}
              </span>
              {mp.learningGoals?.map((g) => (
                <span
                  key={presetLabel(g)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-medium"
                >
                  {presetLabel(g)}
                </span>
              ))}
            </>
          )}
          {(isStudent ? tp : mp)?.languages?.length > 0 && (
            <span>Ngôn ngữ: {(isStudent ? tp : mp).languages.map(presetLabel).join(', ')}</span>
          )}
          {isStudent && tp?.levels?.length > 0 && <span>Trình độ hỗ trợ: {tp.levels.map(l => LEVEL_LABELS[l] || l).join(', ')}</span>}
          {!isStudent && mp?.minExperienceYears > 0 && <span>Kinh nghiệm tối thiểu: {mp.minExperienceYears} năm</span>}
          {schedule ? (
            <span>Lịch tuần: {schedule.weekdays.map(day => DAYS[day - 1].label).join(', ')} · {schedule.startTime}–{schedule.endTime}</span>
          ) : slots?.length > 0 && <span>Lịch rảnh: {slots.map(formatSlotLabel).join(', ')}</span>}
          {item.overlappingSlots?.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 font-medium">
              <Clock className="w-3.5 h-3.5" />
              Trùng {item.overlappingSlots.length} khung giờ (
              {item.overlappingSlots.slice(0, 2).map(formatSlotLabel).join(', ')})
            </span>
          )}
        </div>

        {/* Match Reasons */}
        {item.matchReasons?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.matchReasons.map((reason, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50/80 border border-emerald-100 px-2.5 py-0.5 rounded-full"
              >
                <Sparkle className="w-3 h-3" />
                {localizeMatchReason(reason, 'vi-VN')}
              </span>
            ))}
          </div>
        )}

        {/* Expandable Breakdown */}
        {item.matchScore != null && item.matchBreakdown ? (
          <div>
            <button
              type="button"
              onClick={() => setExpandedBreakdownId(isExpanded ? null : item.id)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{isExpanded ? 'Ẩn phân tích điểm' : 'Xem chi tiết điểm tương thích'}</span>
            </button>
            {isExpanded && <MatchScoreBreakdown breakdown={item.matchBreakdown} />}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">
            {isStudent
              ? 'Hãy thiết lập Nguyện vọng học tập (/preferences) để tính điểm tương thích chính xác.'
              : 'Học viên chưa thiết lập nguyện vọng nên chưa có bảng phân tích điểm.'}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {/* Top bar: Title + Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-indigo-600" />
              <span>{isStudent ? 'Khám phá & Ghép đôi Gia sư' : 'Tìm kiếm & Kết nối Học viên'}</span>
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {isStudent
                ? 'Gợi ý thông minh theo nguyện vọng, học phí và lịch rảnh của bạn'
                : 'Xem học viên phù hợp chuyên môn hoặc phản hồi lượt thích để Match ngay'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm self-start md:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'discover'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Khám phá</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  activeTab === 'discover' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {candidates.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('likes')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'likes'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              <span>Lượt thích</span>
              {likesData.incoming.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500 text-white font-bold">
                  {likesData.incoming.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'matches'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã Match</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  activeTab === 'matches' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {matches.length}
              </span>
            </button>
          </div>
        </div>

        {/* Prompt to set preferences if student hasn't set them */}
        {isStudent && !hasPreference && !loading && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-indigo-900">
              <strong className="block">Chưa thiết lập nguyện vọng học tập</strong>
              <span className="text-xs text-indigo-700">
                Thiết lập môn học, ngân sách và lịch rảnh để hệ thống chấm % Match chính xác hơn!
              </span>
            </div>
            <Link
              to={`/preferences`}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold text-center whitespace-nowrap"
            >
              Thiết lập ngay
            </Link>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {toast && (
          <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 text-sm font-medium flex items-center justify-between shadow-lg">
            <span>{toast}</span>
            {lastPassedUser && (
              <button
                type="button"
                onClick={() => handleUndo(lastPassedUser.id, lastPassedUser.name)}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-300 hover:text-indigo-200 ml-3"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Hoàn tác
              </button>
            )}
          </div>
        )}

        {/* ==================== TAB 1: DISCOVER ==================== */}
        {activeTab === 'discover' && (
          <div className="space-y-4">
            {/* Search & Controls Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filters.q}
                    onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
                    placeholder={
                      isStudent
                        ? 'Tìm theo tên Gia sư, kỹ năng (React, IELTS...), khu vực...'
                        : 'Tìm theo tên Học viên, môn học, mục tiêu...'
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowFilters((s) => !s)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    showFilters || activeFilterCount > 0
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Bộ lọc</span>
                  {activeFilterCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px]">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <select
                  value={filters.sort}
                  onChange={(e) => setFilters((prev) => ({ ...prev, sort: e.target.value }))}
                  className="text-xs font-semibold px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="score">Sắp xếp: Độ phù hợp cao nhất</option>
                  {isStudent && (
                    <>
                      <option value="rating">Sắp xếp: Đánh giá cao nhất</option>
                      <option value="price_asc">Sắp xếp: Học phí thấp → cao</option>
                      <option value="price_desc">Sắp xếp: Học phí cao → thấp</option>
                      <option value="experience">Sắp xếp: Kinh nghiệm nhiều nhất</option>
                    </>
                  )}
                </select>

                {/* Deck / Grid switch */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode('deck')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      viewMode === 'deck' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
                    }`}
                    title="Chế độ Thẻ vuốt"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Thẻ vuốt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      viewMode === 'grid' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
                    }`}
                    title="Chế độ Danh sách"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Danh sách</span>
                  </button>
                </div>
              </div>

              {/* Quick subject filter pills */}
              {availableSubjects.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {availableSubjects.slice(0, 12).map((sub) => {
                    const active = filters.subjects.includes(sub);
                    return (
                      <button
                        type="button"
                        key={sub}
                        onClick={() => toggleFilterSubject(sub)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        {presetLabel(sub)}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Expanded advanced filters */}
              {showFilters && (
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hình thức học</label>
                    <select
                      value={filters.mode}
                      onChange={(e) => setFilters((prev) => ({ ...prev, mode: e.target.value }))}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="all">Tất cả hình thức</option>
                      <option value="online">Online</option>
                      <option value="offline">Trực tiếp</option>
                      <option value="hybrid">Hybrid</option>
                    </select>
                  </div>

                  {isStudent && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Học phí tối đa (VND/h)
                        </label>
                        <input
                          type="number"
                          step={10000}
                          placeholder="vd: 250000"
                          value={filters.maxRate}
                          onChange={(e) => setFilters((prev) => ({ ...prev, maxRate: e.target.value }))}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Kinh nghiệm tối thiểu (năm)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          placeholder="vd: 3"
                          value={filters.minExperience}
                          onChange={(e) => setFilters((prev) => ({ ...prev, minExperience: e.target.value }))}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Đánh giá tối thiểu
                        </label>
                        <select
                          value={filters.minRating}
                          onChange={(e) => setFilters((prev) => ({ ...prev, minRating: e.target.value }))}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="">Mọi đánh giá</option>
                          <option value="4.5">Từ 4.5★ trở lên</option>
                          <option value="4.8">Từ 4.8★ trở lên</option>
                          <option value="4.9">Từ 4.9★ trở lên</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Độ phù hợp tối thiểu (%)
                    </label>
                    <select
                      value={filters.minScore}
                      onChange={(e) => setFilters((prev) => ({ ...prev, minScore: e.target.value }))}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="">Tất cả</option>
                      <option value="60">Từ 60% trở lên</option>
                      <option value="75">Từ 75% trở lên</option>
                      <option value="85">Từ 85% trở lên</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filters.includeInteracted}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, includeInteracted: e.target.checked }))
                        }
                        className="rounded accent-indigo-600"
                      />
                      Hiển thị cả những hồ sơ đã lướt qua / đã thích
                    </label>

                    <button
                      type="button"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Đặt lại bộ lọc
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Content area */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center text-slate-500 text-sm">
                Đang tính điểm tương thích và tải danh sách gợi ý...
              </div>
            ) : candidates.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Không còn hồ sơ mới phù hợp bộ lọc</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Bạn đã xem hết các gợi ý hiện tại hoặc bộ lọc đang quá chặt. Hãy thử mở rộng bộ lọc hoặc xem lại các hồ sơ đã lướt qua.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setFilters({ ...DEFAULT_FILTERS, includeInteracted: true })}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    Xem lại tất cả hồ sơ
                  </button>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                      className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                </div>
              </div>
            ) : viewMode === 'deck' ? (
              /* SWIPE DECK VIEW */
              <div className="max-w-2xl mx-auto space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                  <span>
                    Đang hiển thị gợi ý tốt nhất (#1 / {candidates.length} hồ sơ)
                  </span>
                  {lastPassedUser && (
                    <button
                      type="button"
                      onClick={() => handleUndo(lastPassedUser.id, lastPassedUser.name)}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Hoàn tác bỏ qua {lastPassedUser.name}
                    </button>
                  )}
                </div>

                {topCandidate && (
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-md p-6 sm:p-7 space-y-6">
                    {renderProfileCardContent(topCandidate, false)}

                    {/* Action buttons */}
                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                      <button
                        type="button"
                        disabled={busyId === topCandidate.id}
                        onClick={() => handleAction(topCandidate, 'pass')}
                        className="flex items-center gap-2 px-5 py-3 rounded-2xl border-2 border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-bold text-sm transition-all disabled:opacity-50"
                      >
                        <X className="w-5 h-5" />
                        <span>Bỏ qua</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === topCandidate.id}
                        onClick={() => {
                          setIntroModal({ candidate: topCandidate, action: 'superlike' });
                          setIntroText('');
                        }}
                        className="flex items-center gap-2 px-5 py-3 rounded-2xl border-2 border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold text-sm transition-all disabled:opacity-50"
                      >
                        <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                        <span>Siêu thích</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === topCandidate.id}
                        onClick={() => handleAction(topCandidate, 'like')}
                        className="flex items-center gap-2 px-7 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md transition-all disabled:opacity-50"
                      >
                        <Heart className="w-5 h-5 fill-white" />
                        <span>{topCandidate.likedMe ? 'Thích lại & Match ngay' : 'Thích'}</span>
                      </button>
                    </div>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setIntroModal({ candidate: topCandidate, action: 'like' });
                          setIntroText('');
                        }}
                        className="text-xs font-semibold text-slate-500 hover:text-indigo-600 inline-flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Gửi lượt thích kèm lời nhắn giới thiệu
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* GRID / LIST VIEW */
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {candidates.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4 hover:border-indigo-200 transition-all"
                  >
                    {renderProfileCardContent(item, true)}

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      {item.myAction && (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                          Đã chọn: {item.myAction}
                        </span>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleAction(item, 'pass')}
                          className="p-2.5 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-colors"
                          title="Bỏ qua"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => {
                            setIntroModal({ candidate: item, action: 'like' });
                            setIntroText('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Kèm lời nhắn
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleAction(item, 'like')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors"
                        >
                          <Heart className="w-3.5 h-3.5 fill-white" />
                          <span>{item.likedMe ? 'Match ngay' : 'Thích'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: LIKES ==================== */}
        {activeTab === 'likes' && (
          <div className="space-y-6">
            {/* Incoming Likes */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                  <span>Ai đã thích bạn ({likesData.incoming.length})</span>
                </h2>
                <span className="text-xs text-slate-500">Bấm Thích lại để Match & tự động mở đoạn chat</span>
              </div>

              {likesData.incoming.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Chưa có lượt thích mới nào đang chờ bạn phản hồi.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {likesData.incoming.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-rose-200/80 shadow-sm p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar user={item} size={52} showOnline />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="font-bold text-slate-900 truncate">{item.name}</h3>
                                {item.action === 'superlike' && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                    Siêu thích
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 line-clamp-1">
                                {item.tutorProfile?.headline ||
                                  item.menteePreference?.goalDescription ||
                                  (item.role === 'tutor' ? 'Gia sư' : 'Học viên')}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-extrabold px-2.5 py-1 rounded-xl border ${scoreBadgeStyle(item.matchScore)}`}
                          >
                            {formatMatchScore(item.matchScore)}
                          </span>
                        </div>

                        {item.introMessage && (
                          <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-900 border border-rose-100">
                            “{item.introMessage}”
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5">
                          {(item.tutorProfile?.subjects || item.menteePreference?.subjects || [])
                            .slice(0, 5)
                            .map((s) => (
                              <span
                                key={s}
                                className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700"
                              >
                                {presetLabel(s)}
                              </span>
                            ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleAction(item, 'pass')}
                          className="flex-1 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold"
                        >
                          Bỏ qua
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleAction(item, 'like')}
                          className="flex-[2] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <Heart className="w-3.5 h-3.5 fill-white" />
                          <span>Thích lại & Match ngay</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Outgoing Likes */}
            <section className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                Bạn đã thích — đang chờ phản hồi ({likesData.outgoing.length})
              </h2>
              {likesData.outgoing.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Bạn chưa có lượt thích nào đang chờ phản hồi.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {likesData.outgoing.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar user={item} size={46} showOnline />
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-slate-900 truncate">{item.name}</h3>
                          <p className="text-xs text-slate-500 truncate">
                            {item.introMessage ||
                              item.tutorProfile?.headline ||
                              'Đang chờ đối phương phản hồi'}
                          </p>
                          <span className="text-[11px] font-semibold text-indigo-600">
                            Độ phù hợp: {formatMatchScore(item.matchScore)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleUndo(item.id, item.name)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-rose-200 hover:text-rose-600 text-xs font-semibold text-slate-600 whitespace-nowrap"
                      >
                        Hoàn tác
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== TAB 3: MATCHES ==================== */}
        {activeTab === 'matches' && (
          <div className="space-y-4">
            {matches.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-indigo-400 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">Chưa có cặp Match nào</h3>
                <p className="text-sm text-slate-500">
                  Hãy chuyển sang tab Khám phá hoặc Lượt thích để kết nối với người phù hợp nhé!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <UserAvatar user={m.partner} size={56} showOnline />
                        <div className="min-w-0">
                          <h3 className="font-bold text-base text-slate-900 truncate">{m.partner.name}</h3>
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {m.partner.tutorProfile?.headline ||
                              (m.partner.menteePreference?.subjects?.length
                                ? `Quan tâm: ${m.partner.menteePreference.subjects.map(presetLabel).join(', ')}`
                                : m.partner.tutorProfile?.subjects?.map(presetLabel).join(', '))}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                            <span>Match ngày {formatDateVi(m.matchedAt)}</span>
                            <span>•</span>
                            <span className="font-semibold text-emerald-600">Tiến độ {m.progress}%</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-xl border ${scoreBadgeStyle(m.matchScore)}`}
                      >
                        {formatMatchScore(m.matchScore)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => navigate(`/messages`)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Nhắn tin</span>
                      </button>

                      {!isStudent ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/my-mentees`)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                          <span>Quản lý</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(`/sessions`)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Đặt lịch</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleUnmatch(m)}
                        className="p-2 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                        title="Hủy kết nối Match"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== MODAL: INTRO MESSAGE ==================== */}
      {introModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                {introModal.action === 'superlike' ? (
                  <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                ) : (
                  <Heart className="w-5 h-5 text-indigo-600 fill-indigo-600" />
                )}
                <span>
                  {introModal.action === 'superlike' ? 'Gửi Siêu thích' : 'Gửi lời mời kết nối'} tới{' '}
                  {introModal.candidate.name}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIntroModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={introText}
              onChange={(e) => setIntroText(e.target.value)}
              placeholder="Viết lời giới thiệu ngắn để gây ấn tượng (không bắt buộc)..."
              className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIntroModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={busyId === introModal.candidate.id}
                onClick={() => handleAction(introModal.candidate, introModal.action, introText)}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: IT'S A MATCH! ==================== */}
      {matchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl text-center space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ghép đôi thành công • {formatMatchScore(matchModal.matchScore, ' tương thích')}</span>
            </div>

            <div className="flex items-center justify-center gap-4">
              <UserAvatar user={currentUser} size={72} />
              <div className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md">
                <Heart className="w-5 h-5 fill-white" />
              </div>
              <UserAvatar user={matchModal.partner} size={72} />
            </div>

            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">It’s a Match!</h2>
              <p className="text-sm text-slate-600 mt-1">
                Bạn và <strong>{matchModal.partner?.name}</strong> đã thích nhau! Cuộc trò chuyện đã được mở sẵn để hai bạn trao đổi lộ trình học.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMatchModal(null);
                  navigate(`/messages`);
                }}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Nhắn tin ngay</span>
              </button>
              <button
                type="button"
                onClick={() => setMatchModal(null)}
                className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs"
              >
                Tiếp tục khám phá
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
