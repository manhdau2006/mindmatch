import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sliders,
  Sparkles,
  Check,
  Plus,
  X,
  Clock,
  Wallet,
  Target,
  BookOpen,
  RotateCcw,
  Save,
  ArrowRight,
  AlertCircle,
  Globe,
  MapPin,
} from 'lucide-react';
import MatchingUserBar from '../components/MatchingUserBar';
import {
  DAYS,
  GOAL_OPTIONS,
  LANGUAGE_OPTIONS,
  LEVEL_OPTIONS,
  MODE_OPTIONS,
  PERIODS,
  SUBJECT_OPTIONS,
  WEIGHT_LABELS,
  fetchMe,
  fetchPreferences,
  formatVnd,
  getActiveUserId,
  savePreferences,
  setActiveUserId,
} from '../lib/matchingApi';

const DEFAULT_WEIGHTS = {
  subject: 35,
  budget: 20,
  schedule: 20,
  mode: 15,
  experience: 10,
};

const WEIGHT_COLORS = {
  subject: 'bg-indigo-500',
  budget: 'bg-emerald-500',
  schedule: 'bg-amber-500',
  mode: 'bg-sky-500',
  experience: 'bg-violet-500',
};

function computeNormalizedWeights(raw) {
  const keys = Object.keys(DEFAULT_WEIGHTS);
  const total = keys.reduce((s, k) => s + Math.max(0, Number(raw?.[k]) || 0), 0);
  if (total <= 0) return { ...DEFAULT_WEIGHTS };
  const result = {};
  let acc = 0;
  keys.forEach((k, idx) => {
    if (idx === keys.length - 1) {
      result[k] = Math.max(0, 100 - acc);
    } else {
      const pct = Math.round(((Math.max(0, Number(raw?.[k]) || 0)) / total) * 100);
      result[k] = pct;
      acc += pct;
    }
  });
  return result;
}

export default function MenteePreferences() {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeUserId, setActiveUserIdState] = useState(() => getActiveUserId(location.search));

  const auth = useMemo(() => ({ userId: activeUserId }), [activeUserId]);

  const [currentUser, setCurrentUser] = useState(null);
  const [demoUsers, setDemoUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [customSubject, setCustomSubject] = useState('');

  const [form, setForm] = useState({
    subjects: [],
    level: 'beginner',
    learningGoals: [],
    goalDescription: '',
    preferredMode: 'any',
    location: '',
    maxBudget: 250000,
    unlimitedBudget: false,
    minExperienceYears: 0,
    languages: ['Tiếng Việt'],
    preferredSlots: [],
    sessionsPerWeek: 2,
    weights: { ...DEFAULT_WEIGHTS },
  });

  useEffect(() => {
    const fromQuery = getActiveUserId(location.search);
    if (fromQuery !== activeUserId) {
      setActiveUserIdState(fromQuery);
    }
  }, [location.search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    Promise.all([fetchMe(auth), fetchPreferences(auth)])
      .then(([meData, pref]) => {
        if (cancelled) return;
        setCurrentUser(meData.user);
        setDemoUsers(meData.demoUsers || []);
        setForm({
          subjects: pref.subjects || [],
          level: pref.level || 'beginner',
          learningGoals: pref.learningGoals || [],
          goalDescription: pref.goalDescription || '',
          preferredMode: pref.preferredMode || 'any',
          location: pref.location || '',
          maxBudget: pref.maxBudget || 250000,
          unlimitedBudget: !pref.maxBudget && !pref.isDefault,
          minExperienceYears: pref.minExperienceYears ?? 0,
          languages: pref.languages?.length ? pref.languages : ['Tiếng Việt'],
          preferredSlots: pref.preferredSlots || [],
          sessionsPerWeek: pref.sessionsPerWeek || 2,
          weights: pref.weights || { ...DEFAULT_WEIGHTS },
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Không tải được dữ liệu nguyện vọng');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [auth]);

  const normalizedWeights = useMemo(() => computeNormalizedWeights(form.weights), [form.weights]);

  const toggleArrayItem = (field, value) => {
    setForm((prev) => {
      const list = prev[field];
      const exists = list.includes(value);
      return {
        ...prev,
        [field]: exists ? list.filter((item) => item !== value) : [...list, value],
      };
    });
  };

  const handleAddCustomSubject = (e) => {
    e.preventDefault();
    const trimmed = customSubject.trim();
    if (!trimmed) return;
    if (!form.subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setForm((prev) => ({ ...prev, subjects: [...prev.subjects, trimmed] }));
    }
    setCustomSubject('');
  };

  const applySlotPreset = (slots) => {
    setForm((prev) => ({ ...prev, preferredSlots: slots }));
  };

  const handleSave = async (redirectToMatcher = false) => {
    setSaving(true);
    setError('');
    setToast('');
    try {
      const payload = {
        subjects: form.subjects,
        level: form.level,
        learningGoals: form.learningGoals,
        goalDescription: form.goalDescription,
        preferredMode: form.preferredMode,
        location: form.location,
        maxBudget: form.unlimitedBudget ? null : Number(form.maxBudget),
        minExperienceYears: Number(form.minExperienceYears),
        languages: form.languages,
        preferredSlots: form.preferredSlots,
        sessionsPerWeek: Number(form.sessionsPerWeek),
        weights: normalizedWeights,
      };
      await savePreferences(auth, payload);
      setToast('Đã lưu nguyện vọng ghép đôi thành công!');
      if (redirectToMatcher) {
        navigate(`/matcher?as=${activeUserId}`);
      } else {
        setTimeout(() => setToast(''), 3500);
      }
    } catch (err) {
      setError(err.message || 'Lưu nguyện vọng thất bại');
    } finally {
      setSaving(false);
    }
  };

  const completeness = useMemo(() => {
    const checks = [
      form.subjects.length > 0,
      form.learningGoals.length > 0,
      form.unlimitedBudget || Number(form.maxBudget) > 0,
      form.preferredSlots.length > 0,
      form.goalDescription.trim().length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form]);

  const firstStudent = demoUsers.find((u) => u.role === 'student');

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <MatchingUserBar
        currentUser={currentUser}
        demoUsers={demoUsers}
        activeUserId={activeUserId}
        onSwitchUser={setActiveUserIdState}
      />

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-6 text-white shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 px-3 py-1 rounded-full mb-2">
                <Sliders className="w-3.5 h-3.5" />
                <span>Cá nhân hóa thuật toán Smart Matching</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight">Nguyện vọng & Tiêu chí Học tập</h1>
              <p className="text-indigo-100 text-sm mt-1 max-w-2xl">
                Thiết lập môn học, mục tiêu, ngân sách và lịch rảnh để hệ thống tự động tính điểm tương thích (% Match Score) và gợi ý Gia sư phù hợp nhất.
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-2xl p-4 min-w-[160px] text-center">
              <div className="text-xs text-indigo-100 font-medium">Độ hoàn thiện hồ sơ</div>
              <div className="text-3xl font-extrabold mt-0.5">{completeness}%</div>
              <div className="w-full h-1.5 bg-white/25 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-300"
                  style={{ width: `${completeness}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Notice when viewing as Tutor */}
        {currentUser?.role === 'tutor' && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900">
                <p className="font-semibold">Bạn đang xem dưới tài khoản Gia sư ({currentUser.name})</p>
                <p className="text-amber-800 text-xs mt-0.5">
                  Trang Nguyện vọng dành riêng cho Học viên (Mentee). Bạn có thể chuyển nhanh sang tài khoản Học viên để trải nghiệm đầy đủ.
                </p>
              </div>
            </div>
            {firstStudent && (
              <button
                onClick={() => {
                  setActiveUserId(firstStudent.id);
                  setActiveUserIdState(firstStudent.id);
                  navigate(`/preferences?as=${firstStudent.id}`, { replace: true });
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Chuyển sang {firstStudent.name}
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {toast && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl p-4 text-sm flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 flex-shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
            Đang tải cài đặt nguyện vọng...
          </div>
        ) : (
          <div className="space-y-6">
            {/* 1. Môn học / Lĩnh vực */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">1. Lĩnh vực & Môn học quan tâm</h2>
                    <p className="text-xs text-slate-500">Chọn các kỹ năng/môn học bạn đang tìm kiếm Gia sư</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                  Đã chọn {form.subjects.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {Array.from(new Set([...SUBJECT_OPTIONS, ...form.subjects])).map((subject) => {
                  const selected = form.subjects.includes(subject);
                  return (
                    <button
                      type="button"
                      key={subject}
                      onClick={() => toggleArrayItem('subjects', subject)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        selected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                      <span>{subject}</span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleAddCustomSubject} className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="Thêm môn học hoặc kỹ năng khác (vd: Flutter, AWS...)"
                  className="flex-1 text-sm px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm</span>
                </button>
              </form>
            </section>

            {/* 2. Trình độ & Mục tiêu */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">2. Trình độ hiện tại & Mục tiêu học tập</h2>
                  <p className="text-xs text-slate-500">Giúp Gia sư nắm bắt đúng xuất phát điểm và kỳ vọng của bạn</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {LEVEL_OPTIONS.map((opt) => {
                  const active = form.level === opt.value;
                  return (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setForm((prev) => ({ ...prev, level: opt.value }))}
                      className={`text-left p-4 rounded-xl border-2 transition-all ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/60'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900">{opt.label}</span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Mục tiêu chính</label>
                <div className="flex flex-wrap gap-2">
                  {GOAL_OPTIONS.map((goal) => {
                    const selected = form.learningGoals.includes(goal);
                    return (
                      <button
                        type="button"
                        key={goal}
                        onClick={() => toggleArrayItem('learningGoals', goal)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          selected
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mô tả chi tiết mong muốn của bạn
                </label>
                <textarea
                  rows={3}
                  value={form.goalDescription}
                  onChange={(e) => setForm((prev) => ({ ...prev, goalDescription: e.target.value }))}
                  placeholder="Ví dụ: Mình muốn học React & Node.js trong 2 tháng để hoàn thành đồ án tốt nghiệp và luyện phỏng vấn Fresher..."
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </section>

            {/* 3. Ngân sách, Kinh nghiệm & Hình thức */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">3. Ngân sách, Hình thức & Yêu cầu Gia sư</h2>
                  <p className="text-xs text-slate-500">Điều chỉnh các tiêu chí thực tế cho quá trình học</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Ngân sách */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Ngân sách tối đa / giờ</span>
                    <span className="text-sm font-bold text-indigo-600">
                      {form.unlimitedBudget ? 'Không giới hạn' : `${formatVnd(form.maxBudget)}/giờ`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100000}
                    max={600000}
                    step={10000}
                    disabled={form.unlimitedBudget}
                    value={form.maxBudget}
                    onChange={(e) => setForm((prev) => ({ ...prev, maxBudget: Number(e.target.value) }))}
                    className="w-full accent-indigo-600 disabled:opacity-40"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>100.000đ</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 font-medium">
                      <input
                        type="checkbox"
                        checked={form.unlimitedBudget}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, unlimitedBudget: e.target.checked }))
                        }
                        className="rounded accent-indigo-600"
                      />
                      Không giới hạn ngân sách
                    </label>
                    <span>600.000đ</span>
                  </div>
                </div>

                {/* Kinh nghiệm */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Kinh nghiệm Mentor tối thiểu</span>
                    <span className="text-sm font-bold text-indigo-600">
                      {form.minExperienceYears === 0
                        ? 'Không yêu cầu'
                        : `${form.minExperienceYears}+ năm`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={form.minExperienceYears}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, minExperienceYears: Number(e.target.value) }))
                    }
                    className="w-full accent-indigo-600"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Mọi cấp độ</span>
                    <span>3 năm</span>
                    <span>5 năm</span>
                    <span>10+ năm</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Hình thức học</label>
                  <select
                    value={form.preferredMode}
                    onChange={(e) => setForm((prev) => ({ ...prev, preferredMode: e.target.value }))}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {MODE_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    Khu vực / Thành phố
                  </label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                    placeholder="Hà Nội, TP.HCM, Đà Nẵng..."
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tần suất mong muốn (buổi/tuần)
                  </label>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        type="button"
                        key={n}
                        onClick={() => setForm((prev) => ({ ...prev, sessionsPerWeek: n }))}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                          form.sessionsPerWeek === n
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  Ngôn ngữ giao tiếp
                </label>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const selected = form.languages.includes(lang);
                    return (
                      <button
                        type="button"
                        key={lang}
                        onClick={() => toggleArrayItem('languages', lang)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          selected
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 4. Lịch rảnh mong muốn */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">4. Khung giờ có thể học</h2>
                    <p className="text-xs text-slate-500">
                      Chọn các khung giờ bạn rảnh ({form.preferredSlots.length} khung giờ đã chọn)
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applySlotPreset(['mon_evening', 'wed_evening', 'fri_evening'])}
                    className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                  >
                    Tối 2-4-6
                  </button>
                  <button
                    type="button"
                    onClick={() => applySlotPreset(['tue_evening', 'thu_evening', 'sat_morning'])}
                    className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                  >
                    Tối 3-5 + Sáng T7
                  </button>
                  <button
                    type="button"
                    onClick={() => applySlotPreset(['sat_morning', 'sat_afternoon', 'sun_morning', 'sun_afternoon'])}
                    className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                  >
                    Cuối tuần
                  </button>
                  <button
                    type="button"
                    onClick={() => applySlotPreset([])}
                    className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-medium inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    Xóa
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1.5 text-center">
                  <thead>
                    <tr>
                      <th className="text-left text-xs font-semibold text-slate-500 px-2 py-1">Buổi</th>
                      {DAYS.map((d) => (
                        <th key={d.key} className="text-xs font-bold text-slate-700 py-1">
                          {d.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PERIODS.map((p) => (
                      <tr key={p.key}>
                        <td className="text-left text-xs font-semibold text-slate-600 px-2 whitespace-nowrap">
                          {p.label}
                        </td>
                        {DAYS.map((d) => {
                          const slotKey = `${d.key}_${p.key}`;
                          const active = form.preferredSlots.includes(slotKey);
                          return (
                            <td key={slotKey}>
                              <button
                                type="button"
                                onClick={() => toggleArrayItem('preferredSlots', slotKey)}
                                className={`w-full py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                                  active
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                    : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
                                }`}
                              >
                                {active ? <Check className="w-3.5 h-3.5 mx-auto" /> : '—'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 5. Trọng số Smart Matching */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">5. Bộ trọng số ưu tiên (Smart Matching)</h2>
                    <p className="text-xs text-slate-500">
                      Tùy chỉnh mức độ quan trọng của từng tiêu chí khi hệ thống tính % tương thích
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, weights: { ...DEFAULT_WEIGHTS } }))}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-200"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Đặt lại mặc định
                </button>
              </div>

              {/* Stacked bar visualization */}
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100">
                {Object.entries(normalizedWeights).map(([key, pct]) => (
                  <div
                    key={key}
                    style={{ width: `${pct}%` }}
                    className={`${WEIGHT_COLORS[key]} transition-all duration-200`}
                    title={`${WEIGHT_LABELS[key].label}: ${pct}%`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(WEIGHT_LABELS).map(([key, meta]) => (
                  <div key={key} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${WEIGHT_COLORS[key]}`} />
                        {meta.label}
                      </span>
                      <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                        {normalizedWeights[key]}%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mb-2">{meta.desc}</p>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={5}
                      value={form.weights[key]}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          weights: { ...prev.weights, [key]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition-all disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>Lưu & Xem gợi ý ghép đôi</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
