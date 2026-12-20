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

  const normalized = {};
  let running = 0;
  WEIGHT_KEYS.forEach((key, idx) => {
    if (idx === WEIGHT_KEYS.length - 1) {
      normalized[key] = Math.max(0, 100 - running);
    } else {
      const pct = Math.round((parsed[key] / sum) * 100);
      normalized[key] = pct;
      running += pct;
    }
  });
  return normalized;
}

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')}đ`;
}

function scoreSubjects(prefSubjects, tutorSubjects) {
  const wanted = (prefSubjects || []).filter(Boolean);
  const offered = (tutorSubjects || []).filter(Boolean);
  if (!wanted.length) {
    return { score: 75, matched: [], reason: null };
  }
  if (!offered.length) {
    return { score: 0, matched: [], reason: null };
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
  if (!maxBudget || maxBudget <= 0) {
    return { score: 85, reason: hourlyRate ? `Học phí ${formatVnd(hourlyRate)}/giờ` : null };
  }
  if (!hourlyRate) return { score: 50, reason: null };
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

function scoreSchedule(preferredSlots, availableSlots) {
  const pref = (preferredSlots || []).filter(Boolean);
  const avail = new Set((availableSlots || []).filter(Boolean));
  if (!pref.length) {
    return { score: 75, overlap: [], reason: null };
  }
  if (!avail.size) {
    return { score: 45, overlap: [], reason: null };
  }

  const overlap = pref.filter((slot) => avail.has(slot));
  const raw = (overlap.length / pref.length) * 100;
  const boosted = overlap.length >= 2 ? Math.min(100, raw * 1.15) : raw;
  const score = Math.round(boosted);
  const reason = overlap.length ? `Trùng ${overlap.length} khung giờ rảnh` : null;

  return { score, overlap, reason };
}

function scoreModeAndLocation(prefMode, prefLocation, tutorMode, tutorLocation) {
  const mode = prefMode || 'any';
  const tMode = tutorMode || 'online';
  const sameLocation =
    prefLocation &&
    tutorLocation &&
    (normalizeText(prefLocation).includes(normalizeText(tutorLocation)) ||
      normalizeText(tutorLocation).includes(normalizeText(prefLocation)));

  if (mode === 'any') {
    return {
      score: sameLocation ? 100 : 90,
      reason: sameLocation ? `Cùng khu vực ${tutorLocation}` : null,
    };
  }

  if (mode === 'online') {
    if (tMode === 'online' || tMode === 'hybrid') {
      return { score: 100, reason: 'Hỗ trợ học Online' };
    }
    return { score: 25, reason: null };
  }

  if (mode === 'offline') {
    if (tMode === 'offline' || tMode === 'hybrid') {
      if (!prefLocation || sameLocation) {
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
  const reqExp = Number(minExp) || 0;
  const actualExp = Number(tutorExp) || 0;
  const expScore = reqExp <= 0 || actualExp >= reqExp ? 100 : Math.round((actualExp / reqExp) * 100);

  const reqLangs = (prefLanguages || []).map(normalizeText).filter(Boolean);
  const availLangs = new Set((tutorLanguages || []).map(normalizeText).filter(Boolean));
  let langScore = 100;
  if (reqLangs.length) {
    const hits = reqLangs.filter((l) => availLangs.has(l)).length;
    langScore = Math.round((hits / reqLangs.length) * 100);
  }

  const score = Math.round(expScore * 0.65 + langScore * 0.35);
  let reason = null;
  if (actualExp >= Math.max(2, reqExp)) {
    reason = `${actualExp} năm kinh nghiệm${rating ? ` • ${Number(rating).toFixed(1)}★` : ''}`;
  }
  return { score, reason };
}

/**
 * Tính điểm tương thích (0–100) giữa nguyện vọng Mentee và hồ sơ Tutor.
 */
export function calculateMatchScore(preference, tutorProfile) {
  if (!tutorProfile) {
    return {
      score: 50,
      weights: { ...DEFAULT_WEIGHTS },
      breakdown: { subject: 50, budget: 50, schedule: 50, mode: 50, experience: 50 },
      matchedSubjects: [],
      overlappingSlots: [],
      reasons: ['Hồ sơ đang cập nhật'],
    };
  }

  const pref = preference || {};
  const weights = normalizeWeights(pref.weights);

  const subjectRes = scoreSubjects(pref.subjects, tutorProfile.subjects);
  const budgetRes = scoreBudget(pref.maxBudget, tutorProfile.hourlyRate);
  const scheduleRes = scoreSchedule(pref.preferredSlots, tutorProfile.availableSlots);
  const modeRes = scoreModeAndLocation(
    pref.preferredMode,
    pref.location,
    tutorProfile.teachingMode,
    tutorProfile.location
  );
  const expRes = scoreExperienceAndLanguages(
    pref.minExperienceYears,
    pref.languages,
    tutorProfile.experienceYears,
    tutorProfile.languages,
    tutorProfile.rating
  );

  const breakdown = {
    subject: subjectRes.score,
    budget: budgetRes.score,
    schedule: scheduleRes.score,
    mode: modeRes.score,
    experience: expRes.score,
  };

  const weighted =
    (breakdown.subject * weights.subject +
      breakdown.budget * weights.budget +
      breakdown.schedule * weights.schedule +
      breakdown.mode * weights.mode +
      breakdown.experience * weights.experience) /
    100;

  const score = Math.max(0, Math.min(100, Math.round(weighted)));
  const reasons = [subjectRes.reason, budgetRes.reason, scheduleRes.reason, modeRes.reason, expRes.reason]
    .filter(Boolean)
    .slice(0, 4);

  if (!reasons.length && tutorProfile.headline) {
    reasons.push(tutorProfile.headline);
  }

  return {
    score,
    weights,
    breakdown,
    matchedSubjects: subjectRes.matched,
    overlappingSlots: scheduleRes.overlap,
    reasons,
  };
}
