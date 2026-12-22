import { getFirestore } from 'firebase-admin/firestore';
import { isApprovedTutor } from './provision.js';
import { prisma } from './db.js';
import { isOnline } from './presence.js';
import { createConversation, toId } from './store.js';
import { calculateMatchScore, DEFAULT_WEIGHTS, normalizeWeights } from './matchingScore.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  role: true,
  avatar: true,
  lastActiveAt: true,
  createdAt: true,
};

const PARTNER_SELECT = { ...USER_PUBLIC_SELECT, firebaseUid: true, isBanned: true };

const ALLOWED_ACTIONS = new Set(['like', 'pass', 'superlike']);
const ALLOWED_PREFERRED_MODES = new Set(['online', 'offline', 'hybrid', 'any']);
const ALLOWED_MENTORING_STATUS = new Set(['active', 'paused', 'completed']);

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function cleanStringArray(value, maxItems = 20) {
  if (!Array.isArray(value)) return [];
  const unique = [];
  const seen = new Set();
  for (const item of value) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(trimmed.slice(0, 60));
    }
    if (unique.length >= maxItems) break;
  }
  return unique;
}

export function buildDefaultPreference(userId) {
  return {
    userId,
    subjects: [],
    level: 'beginner',
    learningGoals: [],
    goalDescription: '',
    preferredMode: 'any',
    location: '',
    maxBudget: 250000,
    minExperienceYears: 0,
    languages: ['Tiếng Việt'],
    preferredSlots: [],
    sessionsPerWeek: 2,
    weights: { ...DEFAULT_WEIGHTS },
    isDefault: true,
  };
}

// Role synchronization runs on login. Recheck reviews for offline tutors too.
async function eligiblePartners(users, role) {
  const mapped = users.filter(u => u?.firebaseUid && !u.isBanned && u.role === role);
  if (role === 'student' || !mapped.length) return mapped;
  const db = getFirestore();
  const refs = mapped.map(u => db.collection('tutorApplications').doc(u.firebaseUid));
  const reviews = await db.getAll(...refs);
  return mapped.filter((u, i) => {
    const review = reviews[i].data();
    if (!isApprovedTutor(u.firebaseUid, review)) return false;
    u.tutorProfile = {
      subjects: review.profile?.skills || [],
      bio: review.profile?.bio || '',
      availableSlots: [], languages: [], levels: [],
      ...u.tutorProfile,
      isVerified: true,
    };
    return true;
  });
}

function publicPartner({ firebaseUid, isBanned, ...partner }) {
  return partner;
}

async function currentTutorProfile(user) {
  const tutorProfile = await prisma.tutorProfile.findUnique({ where: { userId: user.id } });
  const [tutor] = await eligiblePartners([{ ...user, tutorProfile }], 'tutor');
  return tutor?.tutorProfile;
}

export async function getMenteePreference(userId) {
  const pref = await prisma.menteePreference.findUnique({ where: { userId } });
  if (!pref) return buildDefaultPreference(userId);
  return {
    ...pref,
    weights: normalizeWeights(pref.weights),
    isDefault: false,
  };
}

export async function upsertMenteePreference(userId, body = {}) {
  const subjects = cleanStringArray(body.subjects, 15);
  const learningGoals = cleanStringArray(body.learningGoals, 10);
  const languages = cleanStringArray(body.languages, 6);
  const preferredSlots = cleanStringArray(body.preferredSlots, 21);

  const level = ['beginner', 'intermediate', 'advanced'].includes(body.level)
    ? body.level
    : 'beginner';
  const preferredMode = ALLOWED_PREFERRED_MODES.has(body.preferredMode)
    ? body.preferredMode
    : 'any';
  const location = typeof body.location === 'string' ? body.location.trim().slice(0, 80) : null;
  const goalDescription =
    typeof body.goalDescription === 'string' ? body.goalDescription.trim().slice(0, 500) : '';

  const maxBudgetRaw = body.maxBudget === null || body.maxBudget === '' ? null : Number(body.maxBudget);
  const maxBudget =
    maxBudgetRaw !== null && Number.isFinite(maxBudgetRaw) && maxBudgetRaw > 0
      ? Math.min(Math.round(maxBudgetRaw), 5000000)
      : null;

  const minExpRaw = Number(body.minExperienceYears);
  const minExperienceYears =
    Number.isFinite(minExpRaw) && minExpRaw >= 0 ? Math.min(Math.round(minExpRaw), 30) : 0;

  const sessionsRaw = Number(body.sessionsPerWeek);
  const sessionsPerWeek =
    Number.isFinite(sessionsRaw) && sessionsRaw >= 1 && sessionsRaw <= 7 ? Math.round(sessionsRaw) : 2;

  const weights = normalizeWeights(body.weights);

  const data = {
    subjects,
    level,
    learningGoals,
    goalDescription,
    preferredMode,
    location: location || null,
    maxBudget,
    minExperienceYears,
    languages,
    preferredSlots,
    sessionsPerWeek,
    weights,
  };

  const saved = await prisma.menteePreference.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  });

  return { ...saved, weights: normalizeWeights(saved.weights), isDefault: false };
}

function formatCandidate(candidate, matchResult, extra = {}) {
  return {
    id: candidate.id,
    name: candidate.name,
    role: candidate.role,
    avatar: candidate.avatar,
    lastActiveAt: candidate.lastActiveAt,
    isOnline: isOnline(candidate.id),
    tutorProfile: candidate.tutorProfile || null,
    menteePreference: candidate.menteePreference
      ? {
          ...candidate.menteePreference,
          weights: normalizeWeights(candidate.menteePreference.weights),
        }
      : null,
    matchScore: matchResult.score,
    matchBreakdown: matchResult.breakdown,
    matchReasons: matchResult.reasons,
    matchedSubjects: matchResult.matchedSubjects,
    overlappingSlots: matchResult.overlappingSlots,
    ...extra,
  };
}

export async function discoverCandidates(user, filters = {}) {
  const isStudent = user.role === 'student';
  const targetRole = isStudent ? 'tutor' : 'student';

  const [myPref, myTutorProfile, rawCandidates, sent, received, activeMatches] = await Promise.all([
    isStudent ? prisma.menteePreference.findUnique({ where: { userId: user.id } }) : null,
    !isStudent ? currentTutorProfile(user) : null,
    prisma.user.findMany({
      where: { role: targetRole, firebaseUid: { not: null }, isBanned: false, id: { not: user.id } },
      select: {
        ...PARTNER_SELECT,
        tutorProfile: true,
        menteePreference: true,
      },
    }),
    prisma.matchInteraction.findMany({ where: { fromUserId: user.id } }),
    prisma.matchInteraction.findMany({
      where: { toUserId: user.id, action: { in: ['like', 'superlike'] } },
    }),
    prisma.match.findMany({
      where: {
        active: true,
        ...(isStudent ? { studentId: user.id } : { tutorId: user.id }),
      },
      select: { studentId: true, tutorId: true },
    }),
  ]);

  const candidates = await eligiblePartners(rawCandidates, targetRole);
  const sentMap = new Map(sent.map((i) => [i.toUserId, i]));
  const receivedMap = new Map(received.map((i) => [i.fromUserId, i]));
  const matchedIds = new Set(activeMatches.map((m) => (isStudent ? m.tutorId : m.studentId)));

  const includeInteracted = filters.includeInteracted === 'true' || filters.includeInteracted === true;

  const subjectSet = new Set();
  for (const c of candidates) {
    const subs = isStudent ? c.tutorProfile?.subjects : c.menteePreference?.subjects;
    (subs || []).forEach((s) => subjectSet.add(s));
  }

  const enriched = [];
  for (const candidate of candidates) {
    if (matchedIds.has(candidate.id)) continue;

    const myInteraction = sentMap.get(candidate.id);
    if (!includeInteracted && myInteraction) continue;

    const matchResult = isStudent
      ? calculateMatchScore(myPref, candidate.tutorProfile)
      : calculateMatchScore(candidate.menteePreference, myTutorProfile);

    const incoming = receivedMap.get(candidate.id);
    enriched.push(
      formatCandidate(candidate, matchResult, {
        likedMe: !!incoming,
        likedMeAction: incoming?.action || null,
        incomingIntroMessage: incoming?.introMessage || null,
        myAction: myInteraction?.action || null,
      })
    );
  }

  // Lọc đa tiêu chí
  const qNorm = normalizeText(filters.q);
  const filterSubjects = (
    Array.isArray(filters.subjects)
      ? filters.subjects
      : typeof filters.subjects === 'string' && filters.subjects.trim()
        ? filters.subjects.split(',')
        : []
  )
    .map(normalizeText)
    .filter(Boolean);

  const modeFilter = filters.mode && filters.mode !== 'all' ? String(filters.mode) : null;
  const maxRate = filters.maxRate ? Number(filters.maxRate) : null;
  const minExperience = filters.minExperience ? Number(filters.minExperience) : null;
  const minRating = filters.minRating ? Number(filters.minRating) : null;
  const minScore = filters.minScore == null || filters.minScore === '' ? null : Number(filters.minScore);

  const filtered = enriched.filter((item) => {
    const tp = item.tutorProfile;
    const mp = item.menteePreference;
    const itemSubjects = (isStudent ? tp?.subjects : mp?.subjects) || [];

    if (qNorm) {
      const haystack = normalizeText(
        [
          item.name,
          tp?.headline,
          tp?.bio,
          tp?.location,
          mp?.goalDescription,
          mp?.location,
          ...itemSubjects,
          ...(mp?.learningGoals || []),
        ]
          .filter(Boolean)
          .join(' ')
      );
      if (!haystack.includes(qNorm)) return false;
    }

    if (filterSubjects.length) {
      const normSubs = itemSubjects.map(normalizeText);
      const hasAny = filterSubjects.some((fs) =>
        normSubs.some((ns) => ns.includes(fs) || fs.includes(ns))
      );
      if (!hasAny) return false;
    }

    if (modeFilter) {
      const cMode = isStudent ? tp?.teachingMode : mp?.preferredMode;
      if (cMode !== 'hybrid' && cMode !== 'any' && cMode !== modeFilter) {
        return false;
      }
    }

    if (isStudent && tp) {
      if (Number.isFinite(maxRate) && maxRate > 0 && !(tp.hourlyRate <= maxRate)) return false;
      if (Number.isFinite(minExperience) && minExperience > 0 && !(tp.experienceYears >= minExperience)) {
        return false;
      }
      if (Number.isFinite(minRating) && minRating > 0 && !(tp.rating >= minRating)) return false;
    }

    if (Number.isFinite(minScore) && minScore >= 0 && (item.matchScore === null || item.matchScore < minScore)) return false;

    return true;
  });

  // Sắp xếp
  const sort = filters.sort || 'score';
  filtered.sort((a, b) => {
    if (sort === 'price_asc') {
      return (a.tutorProfile?.hourlyRate ?? 0) - (b.tutorProfile?.hourlyRate ?? 0);
    }
    if (sort === 'price_desc') {
      return (b.tutorProfile?.hourlyRate ?? 0) - (a.tutorProfile?.hourlyRate ?? 0);
    }
    if (sort === 'rating') {
      return (b.tutorProfile?.rating ?? 0) - (a.tutorProfile?.rating ?? 0);
    }
    if (sort === 'experience') {
      return (b.tutorProfile?.experienceYears ?? 0) - (a.tutorProfile?.experienceYears ?? 0);
    }
    // default: score desc, likedMe desc, rating desc
    if (b.matchScore !== a.matchScore) return (b.matchScore ?? -1) - (a.matchScore ?? -1);
    if (a.likedMe !== b.likedMe) return a.likedMe ? -1 : 1;
    return (b.tutorProfile?.rating ?? 0) - (a.tutorProfile?.rating ?? 0);
  });

  return {
    candidates: filtered,
    totalCandidates: candidates.length,
    availableSubjects: [...subjectSet].sort((a, b) => a.localeCompare(b, 'vi')),
    hasPreference: isStudent ? !!myPref : !!myTutorProfile,
  };
}

export async function recordInteraction({ fromUser, toUserId, action, introMessage }) {
  const targetId = toId(toUserId);
  if (!targetId || targetId === fromUser.id) {
    throw Object.assign(new Error('Người dùng mục tiêu không hợp lệ'), { status: 400 });
  }
  if (!ALLOWED_ACTIONS.has(action)) {
    throw Object.assign(new Error('Hành động phải là like, pass hoặc superlike'), { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: {
      ...PARTNER_SELECT,
      tutorProfile: true,
      menteePreference: true,
    },
  });
  const expectedRole = fromUser.role === 'student' ? 'tutor' : 'student';
  if (!(await eligiblePartners([target], expectedRole)).length) {
    throw Object.assign(new Error('Không tìm thấy người dùng mục tiêu'), { status: 404 });
  }

  const cleanIntro =
    typeof introMessage === 'string' && introMessage.trim()
      ? introMessage.trim().slice(0, 300)
      : null;

  const pair = fromUser.role === 'student'
    ? { studentId: fromUser.id, tutorId: targetId }
    : { studentId: targetId, tutorId: fromUser.id };
  // Keep Firebase reads outside the transaction. Serialize both directions of a pair
  // so only the second like creates the match and triggers notifications.
  const tutorProf = action === 'pass' ? null
    : fromUser.role === 'tutor' ? await currentTutorProfile(fromUser) : target.tutorProfile;
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${pair.studentId}::int, ${pair.tutorId}::int)`;
    if (await tx.match.findFirst({ where: { ...pair, active: true } })) {
      throw Object.assign(new Error('Đã kết nối'), { status: 409 });
    }

    const interaction = await tx.matchInteraction.upsert({
      where: { fromUserId_toUserId: { fromUserId: fromUser.id, toUserId: targetId } },
      update: { action, introMessage: cleanIntro },
      create: { fromUserId: fromUser.id, toUserId: targetId, action, introMessage: cleanIntro },
    });

    if (action === 'pass') {
      return { interaction, matched: false, match: null, conversation: null, partner: null };
    }

    // Kiểm tra xem đối phương đã Like mình chưa
    const reverse = await tx.matchInteraction.findUnique({
      where: { fromUserId_toUserId: { fromUserId: targetId, toUserId: fromUser.id } },
    });

    const isMutual = reverse && (reverse.action === 'like' || reverse.action === 'superlike');
    if (!isMutual) {
      return { interaction, matched: false, match: null, conversation: null, partner: null };
    }

    const { studentId, tutorId } = pair;

    const studentPref = await tx.menteePreference.findUnique({ where: { userId: studentId } });
    const scoreRes = calculateMatchScore(studentPref, tutorProf);

    const match = await tx.match.upsert({
      where: { studentId_tutorId: { studentId, tutorId } },
      update: { active: true, status: 'active', matchScore: scoreRes.score, matchedAt: new Date() },
      create: {
        studentId,
        tutorId,
        active: true,
        source: 'matcher',
        status: 'active',
        matchScore: scoreRes.score,
      },
    });

    // Tự động tạo phòng chat khi Match thành công
    const conversation = await createConversation(studentId, tutorId, tx);

    // Nếu phòng chat chưa có tin nhắn và có lời giới thiệu, gửi tin nhắn mở đầu
    const existingMsgCount = await tx.message.count({ where: { conversationId: conversation.id } });
    const initialText = cleanIntro || reverse.introMessage;
    if (conversation.status === 'active' && existingMsgCount === 0 && initialText) {
      const senderId = cleanIntro ? fromUser.id : target.id;
      await tx.message.create({ data: {
        conversationId: conversation.id,
        senderId,
        content: initialText,
        messageType: 'text',
      } });
      await tx.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
    }

    return {
      interaction,
      matched: true,
      match,
      conversation,
      studentId,
      tutorId,
      matchScore: scoreRes.score,
      partner: {
        id: target.id,
        name: target.name,
        role: target.role,
        avatar: target.avatar,
        tutorProfile: target.tutorProfile,
        menteePreference: target.menteePreference,
      },
    };
  });
}

export async function undoInteraction(fromUserId, targetUserId) {
  const targetId = toId(targetUserId);
  if (!targetId) {
    throw Object.assign(new Error('targetUserId không hợp lệ'), { status: 400 });
  }

  const activeMatch = await prisma.match.findFirst({
    where: {
      active: true,
      OR: [
        { studentId: fromUserId, tutorId: targetId },
        { studentId: targetId, tutorId: fromUserId },
      ],
    },
  });
  if (activeMatch) {
    throw Object.assign(new Error('Hai bạn đã Match, hãy hủy kết nối ở mục Đã Match'), { status: 409 });
  }

  await prisma.matchInteraction.deleteMany({
    where: { fromUserId, toUserId: targetId },
  });
  return { ok: true };
}

export async function getLikesOverview(user) {
  const isStudent = user.role === 'student';

  const [myPref, myTutorProfile, incomingRows, outgoingRows, activeMatches, myPassedRows] =
    await Promise.all([
      isStudent ? prisma.menteePreference.findUnique({ where: { userId: user.id } }) : null,
      !isStudent ? currentTutorProfile(user) : null,
      prisma.matchInteraction.findMany({
        where: { toUserId: user.id, action: { in: ['like', 'superlike'] } },
        orderBy: { updatedAt: 'desc' },
        include: {
          fromUser: {
            select: { ...PARTNER_SELECT, tutorProfile: true, menteePreference: true },
          },
        },
      }),
      prisma.matchInteraction.findMany({
        where: { fromUserId: user.id, action: { in: ['like', 'superlike'] } },
        orderBy: { updatedAt: 'desc' },
        include: {
          toUser: {
            select: { ...PARTNER_SELECT, tutorProfile: true, menteePreference: true },
          },
        },
      }),
      prisma.match.findMany({
        where: {
          active: true,
          ...(isStudent ? { studentId: user.id } : { tutorId: user.id }),
        },
        select: { studentId: true, tutorId: true },
      }),
      prisma.matchInteraction.findMany({
        where: { fromUserId: user.id, action: 'pass' },
        select: { toUserId: true },
      }),
    ]);

  const matchedIds = new Set(activeMatches.map((m) => (isStudent ? m.tutorId : m.studentId)));
  const passedIds = new Set(myPassedRows.map((p) => p.toUserId));

  const eligible = new Set(await eligiblePartners([
    ...incomingRows.map(row => row.fromUser),
    ...outgoingRows.map(row => row.toUser),
  ], isStudent ? 'tutor' : 'student'));
  const incoming = incomingRows
    .filter(row => eligible.has(row.fromUser))
    .filter((row) => !matchedIds.has(row.fromUserId) && !passedIds.has(row.fromUserId))
    .map((row) => {
      const scoreRes = isStudent
        ? calculateMatchScore(myPref, row.fromUser.tutorProfile)
        : calculateMatchScore(row.fromUser.menteePreference, myTutorProfile);
      return formatCandidate(row.fromUser, scoreRes, {
        interactionId: row.id,
        action: row.action,
        introMessage: row.introMessage,
        interactedAt: row.updatedAt,
      });
    });

  const outgoing = outgoingRows
    .filter(row => eligible.has(row.toUser))
    .filter((row) => !matchedIds.has(row.toUserId))
    .map((row) => {
      const scoreRes = isStudent
        ? calculateMatchScore(myPref, row.toUser.tutorProfile)
        : calculateMatchScore(row.toUser.menteePreference, myTutorProfile);
      return formatCandidate(row.toUser, scoreRes, {
        interactionId: row.id,
        action: row.action,
        introMessage: row.introMessage,
        interactedAt: row.updatedAt,
      });
    });

  return { incoming, outgoing };
}

export async function listMatchesForUser(user) {
  const isStudent = user.role === 'student';

  const matches = await prisma.match.findMany({
    where: {
      active: true,
      ...(isStudent ? { studentId: user.id } : { tutorId: user.id }),
    },
    orderBy: { matchedAt: 'desc' },
    include: {
      student: { select: { ...PARTNER_SELECT, menteePreference: true } },
      tutor: { select: { ...PARTNER_SELECT, tutorProfile: true } },
      goals: { orderBy: [{ completed: 'asc' }, { id: 'asc' }] },
    },
  });

  const conversations = await prisma.conversation.findMany({
    where: { OR: [{ studentId: user.id }, { tutorId: user.id }] },
    select: { id: true, studentId: true, tutorId: true },
  });
  const convKey = (sId, tId) => `${sId}:${tId}`;
  const convMap = new Map(conversations.map((c) => [convKey(c.studentId, c.tutorId), c.id]));

  const side = isStudent ? 'tutor' : 'student';
  const eligible = new Set(await eligiblePartners(matches.map(m => m[side]), side));
  const ownProfile = !isStudent && matches.length ? await currentTutorProfile(user) : null;
  return matches.filter(m => eligible.has(m[side])).map((m) => {
    const partner = isStudent ? m.tutor : m.student;
    return {
      id: m.id,
      studentId: m.studentId,
      tutorId: m.tutorId,
      status: m.status,
      matchScore: calculateMatchScore(m.student.menteePreference, isStudent ? m.tutor.tutorProfile : ownProfile).score,
      progress: m.progress,
      mentorNotes: isStudent ? undefined : m.mentorNotes,
      matchedAt: m.matchedAt,
      updatedAt: m.updatedAt,
      goals: m.goals,
      conversationId: convMap.get(convKey(m.studentId, m.tutorId)) || null,
      partner: {
        ...publicPartner(partner),
        isOnline: isOnline(partner.id),
      },
    };
  });
}

export async function unmatchById(userId, rawMatchId) {
  const matchId = toId(rawMatchId);
  if (!matchId) throw Object.assign(new Error('matchId không hợp lệ'), { status: 400 });

  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || !match.active) {
    throw Object.assign(new Error('Không tìm thấy kết nối Match'), { status: 404 });
  }
  if (match.studentId !== userId && match.tutorId !== userId) {
    throw Object.assign(new Error('Bạn không có quyền hủy kết nối này'), { status: 403 });
  }

  if (match.source !== 'matcher' || await prisma.booking.count({ where: { matchId } })) {
    throw Object.assign(new Error('Không thể hủy kết nối có lịch học hoặc do hệ thống tạo'), { status: 409 });
  }

  await prisma.$transaction([
    prisma.match.update({ where: { id: matchId }, data: { active: false } }),
    prisma.matchInteraction.deleteMany({
      where: {
        OR: [
          { fromUserId: match.studentId, toUserId: match.tutorId },
          { fromUserId: match.tutorId, toUserId: match.studentId },
        ],
      },
    }),
  ]);

  return { ok: true, id: matchId };
}

// ---------- My Mentees (Mentor workspace) ----------

export async function getMyMentees(tutorUser, { status, q } = {}) {
  const matches = await prisma.match.findMany({
    where: {
      tutorId: tutorUser.id,
      student: { role: 'student', isBanned: false, firebaseUid: { not: null } },
      active: true,
    },
    orderBy: [{ status: 'asc' }, { matchedAt: 'desc' }],
    include: {
      student: { select: { ...USER_PUBLIC_SELECT, menteePreference: true } },
      goals: { orderBy: [{ completed: 'asc' }, { id: 'asc' }] },
    },
  });

  const conversations = await prisma.conversation.findMany({
    where: { tutorId: tutorUser.id },
    select: { id: true, studentId: true },
  });
  const convMap = new Map(conversations.map((c) => [c.studentId, c.id]));

  const tutorProfile = matches.length ? await currentTutorProfile(tutorUser) : null;
  const allItems = matches.map((m) => ({
    id: m.id,
    studentId: m.studentId,
    tutorId: m.tutorId,
    status: m.status,
    matchScore: calculateMatchScore(m.student.menteePreference, tutorProfile).score,
    mentorNotes: m.mentorNotes,
    progress: m.progress,
    matchedAt: m.matchedAt,
    updatedAt: m.updatedAt,
    conversationId: convMap.get(m.studentId) || null,
    goals: m.goals,
    student: {
      ...m.student,
      isOnline: isOnline(m.student.id),
    },
  }));

  const totalGoals = allItems.reduce((sum, item) => sum + item.goals.length, 0);
  const completedGoals = allItems.reduce(
    (sum, item) => sum + item.goals.filter((g) => g.completed).length,
    0
  );
  const avgProgress = allItems.length
    ? Math.round(allItems.reduce((sum, item) => sum + item.progress, 0) / allItems.length)
    : 0;

  const summary = {
    total: allItems.length,
    active: allItems.filter((i) => i.status === 'active').length,
    paused: allItems.filter((i) => i.status === 'paused').length,
    completed: allItems.filter((i) => i.status === 'completed').length,
    avgProgress,
    totalGoals,
    completedGoals,
  };

  const qNorm = normalizeText(q);
  const filtered = allItems.filter((item) => {
    if (status && status !== 'all' && item.status !== status) return false;
    if (qNorm) {
      const hay = normalizeText(
        [
          item.student.name,
          item.mentorNotes,
          ...(item.student.menteePreference?.subjects || []),
          ...(item.student.menteePreference?.learningGoals || []),
          item.student.menteePreference?.goalDescription,
        ]
          .filter(Boolean)
          .join(' ')
      );
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  return { mentees: filtered, summary };
}

async function assertTutorOwnsMatch(tutorId, rawMatchId) {
  const matchId = toId(rawMatchId);
  if (!matchId) throw Object.assign(new Error('matchId không hợp lệ'), { status: 400 });
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || !match.active) {
    throw Object.assign(new Error('Không tìm thấy học viên trong danh sách'), { status: 404 });
  }
  if (match.tutorId !== tutorId) {
    throw Object.assign(new Error('Bạn không phải gia sư phụ trách học viên này'), { status: 403 });
  }
  return match;
}

export async function updateMenteeMatch(tutorId, rawMatchId, body = {}) {
  const match = await assertTutorOwnsMatch(tutorId, rawMatchId);
  const data = {};

  if (body.status !== undefined) {
    if (!ALLOWED_MENTORING_STATUS.has(body.status)) {
      throw Object.assign(new Error('Trạng thái phải là active, paused hoặc completed'), {
        status: 400,
      });
    }
    data.status = body.status;
    if (body.status === 'completed' && body.progress === undefined) {
      data.progress = 100;
    }
  }

  if (body.mentorNotes !== undefined) {
    data.mentorNotes = String(body.mentorNotes || '').slice(0, 3000);
  }

  if (body.progress !== undefined) {
    const p = Number(body.progress);
    if (!Number.isFinite(p) || p < 0 || p > 100) {
      throw Object.assign(new Error('Tiến độ phải nằm trong khoảng 0 đến 100'), { status: 400 });
    }
    data.progress = Math.round(p);
  }

  return prisma.match.update({
    where: { id: match.id },
    data,
    include: {
      student: { select: { ...USER_PUBLIC_SELECT, menteePreference: true } },
      goals: { orderBy: [{ completed: 'asc' }, { id: 'asc' }] },
    },
  });
}

async function syncMatchProgressFromGoals(matchId) {
  const goals = await prisma.menteeGoal.findMany({ where: { matchId } });
  if (!goals.length) return null;
  const completed = goals.filter((g) => g.completed).length;
  const progress = Math.round((completed / goals.length) * 100);
  await prisma.match.update({ where: { id: matchId }, data: { progress } });
  return progress;
}

export async function addMenteeGoal(tutorId, rawMatchId, body = {}) {
  const match = await assertTutorOwnsMatch(tutorId, rawMatchId);
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title) {
    throw Object.assign(new Error('Tên mục tiêu không được để trống'), { status: 400 });
  }
  const targetDate = body.targetDate ? new Date(body.targetDate) : null;
  if (targetDate && Number.isNaN(targetDate.getTime())) {
    throw Object.assign(new Error('Ngày mục tiêu không hợp lệ'), { status: 400 });
  }

  const goal = await prisma.menteeGoal.create({
    data: { matchId: match.id, title: title.slice(0, 200), targetDate },
  });
  const progress = await syncMatchProgressFromGoals(match.id);
  return { goal, progress };
}

export async function updateMenteeGoal(tutorId, rawMatchId, rawGoalId, body = {}) {
  const match = await assertTutorOwnsMatch(tutorId, rawMatchId);
  const goalId = toId(rawGoalId);
  if (!goalId) throw Object.assign(new Error('goalId không hợp lệ'), { status: 400 });

  const existing = await prisma.menteeGoal.findUnique({ where: { id: goalId } });
  if (!existing || existing.matchId !== match.id) {
    throw Object.assign(new Error('Không tìm thấy mục tiêu'), { status: 404 });
  }

  const data = {};
  if (body.title !== undefined) {
    const clean = String(body.title || '').trim();
    if (!clean) throw Object.assign(new Error('Tên mục tiêu không được để trống'), { status: 400 });
    data.title = clean.slice(0, 200);
  }
  if (body.completed !== undefined) {
    data.completed = Boolean(body.completed);
  }
  if (body.targetDate !== undefined) {
    if (!body.targetDate) {
      data.targetDate = null;
    } else {
      const parsed = new Date(body.targetDate);
      if (Number.isNaN(parsed.getTime())) {
        throw Object.assign(new Error('Ngày mục tiêu không hợp lệ'), { status: 400 });
      }
      data.targetDate = parsed;
    }
  }

  const goal = await prisma.menteeGoal.update({ where: { id: goalId }, data });
  const progress = await syncMatchProgressFromGoals(match.id);
  return { goal, progress };
}

export async function deleteMenteeGoal(tutorId, rawMatchId, rawGoalId) {
  const match = await assertTutorOwnsMatch(tutorId, rawMatchId);
  const goalId = toId(rawGoalId);
  if (!goalId) throw Object.assign(new Error('goalId không hợp lệ'), { status: 400 });

  const existing = await prisma.menteeGoal.findUnique({ where: { id: goalId } });
  if (!existing || existing.matchId !== match.id) {
    throw Object.assign(new Error('Không tìm thấy mục tiêu'), { status: 404 });
  }

  await prisma.menteeGoal.delete({ where: { id: goalId } });
  const progress = await syncMatchProgressFromGoals(match.id);
  return { ok: true, id: goalId, progress };
}

// ---------- Dashboard Stats ----------

export async function getMatchingStats(user) {
  const [discover, likes, matches, pref] = await Promise.all([
    discoverCandidates(user, {}),
    getLikesOverview(user),
    listMatchesForUser(user),
    user.role === 'student' ? prisma.menteePreference.findUnique({ where: { userId: user.id } }) : null,
  ]);

  let preferenceCompleteness = 0;
  if (pref) {
    const checks = [
      pref.subjects.length > 0,
      pref.learningGoals.length > 0,
      Boolean(pref.maxBudget),
      pref.preferredSlots.length > 0,
      Boolean(pref.goalDescription),
    ];
    preferenceCompleteness = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  const activeMatches = matches.filter((m) => m.status === 'active');
  const avgProgress = matches.length
    ? Math.round(matches.reduce((sum, m) => sum + m.progress, 0) / matches.length)
    : 0;

  return {
    role: user.role,
    matchCount: matches.length,
    activeMenteeCount: user.role === 'tutor' ? activeMatches.length : 0,
    incomingLikesCount: likes.incoming.length,
    outgoingLikesCount: likes.outgoing.length,
    discoverCount: discover.candidates.length,
    avgProgress,
    preferenceCompleteness,
    topRecommendations: discover.candidates.slice(0, 3),
  };
}
