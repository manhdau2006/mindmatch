import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../auth.js';
import { getUser, toId } from '../store.js';

const studentSummary = { select: { id: true, name: true, avatar: true } };

export function reviewRoutes() {
  const router = Router();

  // Lấy danh sách đánh giá & điểm trung bình của 1 gia sư
  // GET /api/reviews/tutor/:tutorId
  router.get('/tutor/:tutorId', async (req, res, next) => {
    try {
      const tutorId = toId(req.params.tutorId);
      if (!tutorId) return res.status(400).json({ error: 'tutorId không hợp lệ' });

      const [tutor, reviews, stats] = await Promise.all([
        getUser(tutorId),
        prisma.review.findMany({
          where: { tutorId },
          orderBy: { createdAt: 'desc' },
          include: { student: studentSummary },
        }),
        prisma.review.aggregate({
          where: { tutorId },
          _avg: { rating: true },
          _count: { id: true },
        }),
      ]);

      if (!tutor || tutor.role !== 'tutor') {
        return res.status(404).json({ error: 'Không tìm thấy gia sư' });
      }

      res.json({
        tutorId,
        avgRating: stats._avg.rating ? Number(stats._avg.rating.toFixed(1)) : 0,
        totalReviews: stats._count.id,
        reviews,
      });
    } catch (err) {
      next(err);
    }
  });

  // Danh sách các buổi học đã hoàn tất (completed) nhưng học viên chưa đánh giá
  // GET /api/reviews/eligible?tutorId=...
  router.get('/eligible', requireAuth, async (req, res, next) => {
    try {
      if (req.user.role !== 'student') return res.json([]);

      const tutorId = req.query.tutorId ? toId(req.query.tutorId) : null;
      if (req.query.tutorId && !tutorId) {
        return res.status(400).json({ error: 'tutorId không hợp lệ' });
      }

      const bookings = await prisma.booking.findMany({
        where: {
          status: 'completed',
          review: null,
          match: {
            studentId: req.userId,
            ...(tutorId && { tutorId }),
          },
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          kind: true,
          startTime: true,
          endTime: true,
          recurrenceStart: true,
          recurrenceEnd: true,
          updatedAt: true,
          slot: { select: { startsAt: true, endsAt: true } },
          match: {
            select: {
              tutorId: true,
              tutor: { select: { id: true, name: true, avatar: true } },
            },
          },
        },
      });

      res.json(bookings);
    } catch (err) {
      next(err);
    }
  });

  // Học viên viết đánh giá sau khi buổi học completed
  // POST /api/reviews | body: { bookingId?, tutorId?, rating, comment? }
  router.post('/', requireAuth, async (req, res, next) => {
    try {
      if (req.user.role !== 'student') {
        return res.status(403).json({ error: 'Chỉ học viên mới được viết đánh giá' });
      }

      const rating = Number(req.body?.rating);
      const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : null;
      const requestedTutorId = req.body?.tutorId != null ? toId(req.body.tutorId) : null;
      const requestedBookingId =
        typeof req.body?.bookingId === 'string' && req.body.bookingId.trim()
          ? req.body.bookingId.trim()
          : null;

      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Số sao (rating) phải là số nguyên từ 1 đến 5' });
      }
      if (comment && comment.length > 1000) {
        return res.status(400).json({ error: 'Nhận xét tối đa 1000 ký tự' });
      }

      let booking = null;
      if (requestedBookingId) {
        booking = await prisma.booking.findUnique({
          where: { id: requestedBookingId },
          include: { match: true },
        });
        if (!booking) return res.status(404).json({ error: 'Không tìm thấy buổi học' });
        if (booking.match.studentId !== req.userId) {
          return res.status(403).json({ error: 'Bạn không thuộc buổi học này' });
        }
        if (booking.status !== 'completed') {
          return res.status(409).json({ error: 'Chỉ được đánh giá sau khi buổi học hoàn tất (completed)' });
        }
        if (requestedTutorId && requestedTutorId !== booking.match.tutorId) {
          return res.status(400).json({ error: 'Gia sư không khớp với buổi học' });
        }
      } else {
        if (!requestedTutorId) {
          return res.status(400).json({ error: 'Cần truyền bookingId hoặc tutorId hợp lệ' });
        }
        const tutor = await getUser(requestedTutorId);
        if (!tutor || tutor.role !== 'tutor') {
          return res.status(404).json({ error: 'Không tìm thấy gia sư' });
        }
        booking = await prisma.booking.findFirst({
          where: {
            status: 'completed',
            review: null,
            match: { studentId: req.userId, tutorId: requestedTutorId },
          },
          include: { match: true },
          orderBy: { updatedAt: 'desc' },
        });
        if (!booking) {
          return res.status(409).json({
            error: 'Bạn chỉ có thể đánh giá sau khi hoàn thành buổi học với gia sư này',
          });
        }
      }

      const review = await prisma.review.create({
        data: {
          bookingId: booking.id,
          studentId: req.userId,
          tutorId: booking.match.tutorId,
          rating,
          comment: comment || null,
        },
        include: { student: studentSummary },
      });

      res.status(201).json(review);
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'Buổi học này đã được đánh giá rồi' });
      }
      next(err);
    }
  });

  return router;
}
