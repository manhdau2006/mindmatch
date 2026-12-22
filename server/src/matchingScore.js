export const DEFAULT_WEIGHTS = {
  subject: 35,
  budget: 20,
  schedule: 20,
  mode: 15,
  experience: 10,
};

const WEIGHT_KEYS = ['subject', 'budget', 'schedule', 'mode', 'experience'];

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeWeights(raw) {
  const source = raw && typeof raw === 'object' ? raw : DEFAULT_WEIGHTS;
  const parsed = {};
  let sum = 0;

  for (const key of WEIGHT_KEYS) {
    const val = Number(source[key]);
    const clean = Number.isFinite(val) && val >= 0 ? val : DEFAULT_WEIGHTS[key];
    parsed[key] = clean;
    sum += clean;
  }

  if (sum <= 0) return { ...DEFAULT_WEIGHTS };

  return Object.fromEntries(WEIGHT_KEYS.map(key => [key, parsed[key] * 100 / sum]));
}

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')}đ`;
}

function scoreSubjects(prefSubjects, tutorSubjects) {
  const wanted = (prefSubjects || []).filter(normalizeText);
  const offered = (tutorSubjects || []).filter(normalizeText);
  if (!wanted.length || !offered.length) {
    return { score: null, matched: [], reason: null };
  }

  const offeredNorm = offered.map((s) => ({ raw: s, norm: normalizeText(s) }));
  let points = 0;
  const matched = [];

  for (const w of wanted) {
    const wNorm = normalizeText(w);
    const exact = offeredNorm.find((o) => o.norm === wNorm);
    if (exact) {
      points += 1;
      matched.push(exact.raw);
      continue;
    }
    const partial = offeredNorm.find((o) => o.norm.includes(wNorm) || wNorm.includes(o.norm));
    if (partial) {
      points += 0.75;
      matched.push(partial.raw);
    }
  }

  const score = Math.min(100, Math.round((points / wanted.length) * 100));
  const uniqueMatched = [...new Set(matched)];
  const reason = uniqueMatched.length
    ? `Khớp ${uniqueMatched.length}/${wanted.length} môn (${uniqueMatched.slice(0, 2).join(', ')})`
    : null;

  return { score, matched: uniqueMatched, reason };
}

function scoreBudget(maxBudget, hourlyRate) {
  if (!Number.isFinite(maxBudget) || maxBudget <= 0 || !Number.isFinite(hourlyRate) || hourlyRate < 0) {
    return { score: null, reason: null };
  }
  if (hourlyRate <= maxBudget) {
    return { score: 100, reason: `Học phí ${formatVnd(hourlyRate)}/giờ trong ngân sách` };
  }
  const overRatio = (hourlyRate - maxBudget) / maxBudget;
  if (overRatio >= 0.4) {
    return { score: 0, reason: null };
  }
  const score = Math.round(100 * (1 - overRatio / 0.4));
  return { score, reason: overRatio <= 0.15 ? 'Học phí gần sát ngân sách' : null };
}

function scoreSchedule(preference, profile) {
  const { preferredSlots, weeklySchedule: wanted } = preference;
  const { availableSlots, weeklySchedule: offered } = profile;
  if (wanted && offered && (wanted.endTime <= offered.startTime || offered.endTime <= wanted.startTime)) {
    return { score: 0, overlap: [], reason: null };
  }
  const pref = (preferredSlots || []).filter(Boolean);
  const avail = new Set((availableSlots || []).filter(Boolean));
  if (!pref.length || !avail.size) {
    return { score: null, overlap: [], reason: null };
  }

  const overlap = pref.filter((slot) => avail.has(slot));
  const raw = (overlap.length / pref.length) * 100;
  const boosted = overlap.length >= 2 ? Math.min(100, raw * 1.15) : raw;
  const score = Math.round(boosted);
  const reason = overlap.length ? `Trùng ${overlap.length} khung giờ rảnh` : null;

  return { score, overlap, reason };
}

function scoreModeAndLocation(mode, prefLocation, tMode, tutorLocation) {
  const sameLocation =
    prefLocation &&
    tutorLocation &&
    (normalizeText(prefLocation).includes(normalizeText(tutorLocation)) ||
      normalizeText(tutorLocation).includes(normalizeText(prefLocation)));

  if (!mode || mode === 'any') {
    if (!prefLocation || !tutorLocation) return { score: null, reason: null };
    return { score: sameLocation ? 100 : 90, reason: sameLocation ? `Cùng khu vực ${tutorLocation}` : null };
  }
  if (!tMode) return { score: null, reason: null };

  if (mode === 'online') {
    if (tMode === 'online' || tMode === 'hybrid') {
      return { score: 100, reason: 'Hỗ trợ học Online' };
    }
    return { score: 25, reason: null };
  }

  if (mode === 'offline') {
    if (tMode === 'offline' || tMode === 'hybrid') {
      if (!prefLocation || !tutorLocation || sameLocation) {
        return {
          score: 100,
          reason: tutorLocation ? `Học trực tiếp tại ${tutorLocation}` : 'Hỗ trợ học trực tiếp',
        };
      }
      return { score: 50, reason: null };
    }
    return { score: 20, reason: null };
  }

  // hybrid
  if (tMode === 'hybrid') {
    return { score: 100, reason: 'Linh hoạt Online & trực tiếp' };
  }
  return { score: 75, reason: null };
}

function scoreExperienceAndLanguages(minExp, prefLanguages, tutorExp, tutorLanguages, rating) {
  const hasExp = minExp > 0 && Number.isFinite(tutorExp) && tutorExp >= 0;
  const expScore = hasExp ? Math.min(100, Math.round(tutorExp / minExp * 100)) : null;
  const reqLangs = (prefLanguages || []).map(normalizeText).filter(Boolean);
  const availLangs = new Set((tutorLanguages || []).map(normalizeText).filter(Boolean));
  const langScore = reqLangs.length && availLangs.size
    ? Math.round(reqLangs.filter(l => availLangs.has(l)).length / reqLangs.length * 100)
    : null;
  const score = expScore !== null && langScore !== null
    ? Math.round(expScore * 0.65 + langScore * 0.35)
    : expScore ?? langScore;
  let reason = null;
  if (hasExp && tutorExp >= Math.max(2, minExp)) {
    reason = `${tutorExp} năm kinh nghiệm${rating ? ` • ${Number(rating).toFixed(1)}★` : ''}`;
  }
  return { score, reason };
}

/**
 * Tính điểm tương thích (0–100) giữa nguyện vọng Mentee và hồ sơ Tutor.
 */
export function calculateMatchScore(preference, tutorProfile) {
  const pref = preference?.isDefault ? {} : preference || {};
  const profile = tutorProfile || {};
  const weights = normalizeWeights(pref.weights);

  const subjectRes = scoreSubjects(pref.subjects, profile.subjects);
  const budgetRes = scoreBudget(pref.maxBudget, profile.hourlyRate);
  const scheduleRes = scoreSchedule(pref, profile);
  const modeRes = scoreModeAndLocation(
    pref.preferredMode,
    pref.location,
    profile.teachingMode,
    profile.location
  );
  const expRes = scoreExperienceAndLanguages(
    pref.minExperienceYears,
    pref.languages,
    profile.experienceYears,
    profile.languages,
    profile.rating
  );

  // Level belongs to the existing subject/teaching-fit criterion.
  const levelScore = pref.level && profile.levels?.length
    ? (profile.levels.includes(pref.level) ? 100 : 0) : null;
  const teachingFit = [subjectRes.score, levelScore].filter(value => value !== null);
  const breakdown = {
    subject: teachingFit.length ? Math.round(teachingFit.reduce((a, b) => a + b) / teachingFit.length) : null,
    budget: budgetRes.score,
    schedule: scheduleRes.score,
    mode: modeRes.score,
    experience: expRes.score,
  };

  const available = WEIGHT_KEYS.filter(key => breakdown[key] !== null);
  const totalWeight = available.reduce((sum, key) => sum + weights[key], 0);
  const effectiveWeights = Object.fromEntries(WEIGHT_KEYS.map(key => [
    key, totalWeight && breakdown[key] !== null ? weights[key] / totalWeight * 100 : 0,
  ]));
  const score = totalWeight
    ? Math.round(available.reduce((sum, key) => sum + breakdown[key] * weights[key], 0) / totalWeight)
    : null;
  const reasons = [subjectRes.reason, budgetRes.reason, scheduleRes.reason, modeRes.reason, expRes.reason]
    .filter(Boolean)
    .slice(0, 4);

  if (!reasons.length && profile.headline) {
    reasons.push(profile.headline);
  }

  return {
    score,
    weights: effectiveWeights,
    breakdown,
    matchedSubjects: subjectRes.matched,
    overlappingSlots: scheduleRes.overlap,
    reasons,
  };
}
