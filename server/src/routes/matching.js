import { Router } from 'express';
import { requireFirebaseAuth } from '../auth.js';
import { conversationRoom, conversationView, userRoom } from '../views.js';
import {
  addMenteeGoal,
  deleteMenteeGoal,
  discoverCandidates,
  currentTutorProfile,
  saveTutorProfile,
  getLikesOverview,
  getMatchingStats,
  getMenteePreference,
  getMyMentees,
  listMatchesForUser,
  recordInteraction,
  undoInteraction,
  unmatchById,
  updateMenteeGoal,
  updateMenteeMatch,
  upsertMenteePreference,
} from '../matchingStore.js';

function handleRoute(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err.status) {
        return res.status(err.status).json({ error: err.message });
      }
      next(err);
    }
  };
}

export function matchingRoutes(io) {
  const router = Router();

  router.use(requireFirebaseAuth);
  router.use((req, res, next) => {
    if (!['student', 'tutor'].includes(req.user.role)) return res.sendStatus(403);
    next();
  });

  router.get(
    '/me',
    handleRoute(async (req, res) => {
      res.json({
        user: {
          id: req.user.id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          avatar: req.user.avatar,
        },
      });
    })
  );

  router.use('/tutor-profile', (req, res, next) =>
    req.user.role === 'tutor' ? next() : res.sendStatus(403));
  router.get('/tutor-profile', handleRoute(async (req, res) => {
    const profile = await currentTutorProfile(req.user);
    if (!profile) return res.sendStatus(403);
    res.json(profile);
  }));
  router.patch('/tutor-profile', handleRoute(async (req, res) => {
    const profile = await currentTutorProfile(req.user);
    if (!profile) return res.sendStatus(403);
    res.json(await saveTutorProfile(req.userId, req.body, profile.subjects));
  }));

  router.use('/preferences', (req, res, next) =>
    req.user.role === 'student' ? next() : res.sendStatus(403));

  router.get(
    '/preferences',
    handleRoute(async (req, res) => {
      res.json(await getMenteePreference(req.userId));
    })
  );

  router.put(
    '/preferences',
    handleRoute(async (req, res) => {
      res.json(await upsertMenteePreference(req.userId, req.body));
    })
  );

  // ---------- Discover & Filter ----------

  router.get(
    '/discover',
    handleRoute(async (req, res) => {
      const result = await discoverCandidates(req.user, req.query);
      res.json(result);
    })
  );

  // ---------- Like / Pass / Match ----------

  router.post(
    '/interactions',
    handleRoute(async (req, res) => {
      const { targetUserId, action, introMessage } = req.body || {};
      const result = await recordInteraction({
        fromUser: req.user,
        toUserId: targetUserId,
        action,
        introMessage,
      });

      if (result.matched && result.conversation && io) {
        for (const uid of [result.studentId, result.tutorId]) {
          io.in(userRoom(uid)).socketsJoin(conversationRoom(result.conversation.id));
          const view = await conversationView(result.conversation.id, uid);
          io.to(userRoom(uid)).emit('conversation_created', view);
          io.to(userRoom(uid)).emit('match_created', {
            matchId: result.match.id,
            conversationId: result.conversation.id,
            matchScore: result.matchScore,
            studentId: result.studentId,
            tutorId: result.tutorId,
          });
        }
      }

      res.status(result.matched ? 201 : 200).json({
        interaction: result.interaction,
        matched: result.matched,
        match: result.match && { id: result.match.id, matchScore: result.matchScore },
        conversationId: result.conversation?.id || null,
        matchScore: result.matchScore ?? null,
        partner: result.partner,
      });
    })
  );

  router.delete(
    '/interactions/:targetUserId',
    handleRoute(async (req, res) => {
      res.json(await undoInteraction(req.userId, req.params.targetUserId));
    })
  );

  router.get(
    '/likes',
    handleRoute(async (req, res) => {
      res.json(await getLikesOverview(req.user));
    })
  );

  router.get(
    '/matches',
    handleRoute(async (req, res) => {
      res.json(await listMatchesForUser(req.user));
    })
  );

  router.delete(
    '/matches/:matchId',
    handleRoute(async (req, res) => {
      res.json(await unmatchById(req.userId, req.params.matchId));
    })
  );

  // ---------- My Mentees (Mentor workspace) ----------

  router.get(
    '/my-mentees',
    handleRoute(async (req, res) => {
      if (req.user.role !== 'tutor') {
        return res.status(403).json({
          error: 'Trang quản lý Mentee chỉ dành cho tài khoản Gia sư (tutor)',
        });
      }
      res.json(await getMyMentees(req.user, req.query));
    })
  );

  router.patch(
    '/my-mentees/:matchId',
    handleRoute(async (req, res) => {
      if (req.user.role !== 'tutor') {
        return res.status(403).json({ error: 'Chỉ Gia sư mới có thể cập nhật thông tin Mentee' });
      }
      res.json(await updateMenteeMatch(req.userId, req.params.matchId, req.body));
    })
  );

  router.post(
    '/my-mentees/:matchId/goals',
    handleRoute(async (req, res) => {
      if (req.user.role !== 'tutor') {
        return res.status(403).json({ error: 'Chỉ Gia sư mới có thể thêm mục tiêu' });
      }
      res.status(201).json(await addMenteeGoal(req.userId, req.params.matchId, req.body));
    })
  );

  router.patch(
    '/my-mentees/:matchId/goals/:goalId',
    handleRoute(async (req, res) => {
      if (req.user.role !== 'tutor') {
        return res.status(403).json({ error: 'Chỉ Gia sư mới có thể cập nhật mục tiêu' });
      }
      res.json(
        await updateMenteeGoal(req.userId, req.params.matchId, req.params.goalId, req.body)
      );
    })
  );

  router.delete(
    '/my-mentees/:matchId/goals/:goalId',
    handleRoute(async (req, res) => {
      if (req.user.role !== 'tutor') {
        return res.status(403).json({ error: 'Chỉ Gia sư mới có thể xóa mục tiêu' });
      }
      res.json(await deleteMenteeGoal(req.userId, req.params.matchId, req.params.goalId));
    })
  );

  // ---------- Dashboard Stats ----------

  router.get(
    '/stats',
    handleRoute(async (req, res) => {
      res.json(await getMatchingStats(req.user));
    })
  );

  return router;
}
