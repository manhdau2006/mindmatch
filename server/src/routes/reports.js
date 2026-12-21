import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, requireAdmin } from '../auth.js';
import { getUser, toId } from '../store.js';
import { userRoom } from '../views.js';

const userSummary = {
  select: { id: true, name: true, email: true, role: true, avatar: true, isBanned: true },
};

const ALLOWED_STATUSES = ['pending', 'resolved', 'dismissed'];

export function reportRoutes(io) {
  const router = Router();
  router.use(requireAuth);

  // Học viên / gia sư gửi khiếu nại
  // POST /api/reports | body: { reportedUserId, reason, evidence? }
  router.post('/', async (req, res, next) => {
    try {
      const reportedUserId = toId(req.body?.reportedUserId);
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
      const evidence = typeof req.body?.evidence === 'string' ? req.body.evidence.trim() : null;

      if (!reportedUserId) {
        return res.status(400).json({ error: 'Thiếu reportedUserId hợp lệ' });
      }
      if (reportedUserId === req.userId) {
        return res.status(400).json({ error: 'Không thể tự khiếu nại chính mình' });
      }
      if (reason.length < 3 || reason.length > 500) {
        return res.status(400).json({ error: 'Lý do khiếu nại phải từ 3 đến 500 ký tự' });
      }
      if (evidence && evidence.length > 2000) {
        return res.status(400).json({ error: 'Nội dung bằng chứng tối đa 2000 ký tự' });
      }

      const target = await getUser(reportedUserId);
      if (!target) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng bị báo cáo' });
      }

      const report = await prisma.report.create({
        data: {
          reporterId: req.userId,
          reportedUserId,
          reason,
          evidence: evidence || null,
        },
        include: {
          reporter: userSummary,
          reportedUser: userSummary,
        },
      });

      res.status(201).json(report);
    } catch (err) {
      next(err);
    }
  });

  // Người dùng xem danh sách khiếu nại mình đã gửi
  router.get('/mine', async (req, res, next) => {
    try {
      const reports = await prisma.report.findMany({
        where: { reporterId: req.userId },
        orderBy: { createdAt: 'desc' },
        include: { reportedUser: userSummary },
      });
      res.json(reports);
    } catch (err) {
      next(err);
    }
  });

  // Admin: xem toàn bộ khiếu nại (có thể lọc theo ?status=pending|resolved|dismissed)
  router.get('/', requireAdmin, async (req, res, next) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : null;
      if (status && !ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Trạng thái lọc không hợp lệ' });
      }

      const reports = await prisma.report.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        include: {
          reporter: userSummary,
          reportedUser: userSummary,
        },
      });

      res.json(reports);
    } catch (err) {
      next(err);
    }
  });

  // Admin: xử lý khiếu nại (resolved / dismissed) và tùy chọn cấm tài khoản bị báo cáo
  // PATCH /api/reports/:id | body: { status, adminNote?, banUser? }
  router.patch('/:id', requireAdmin, async (req, res, next) => {
    try {
      const reportId = toId(req.params.id);
      if (!reportId) return res.status(400).json({ error: 'ID báo cáo không hợp lệ' });

      const status = req.body?.status;
      if (!['resolved', 'dismissed'].includes(status)) {
        return res.status(400).json({ error: 'Trạng thái xử lý phải là resolved hoặc dismissed' });
      }

      const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim() : null;
      if (adminNote && adminNote.length > 500) {
        return res.status(400).json({ error: 'Ghi chú Admin tối đa 500 ký tự' });
      }

      const banUser = req.body?.banUser === true;

      const existing = await prisma.report.findUnique({
        where: { id: reportId },
        include: { reportedUser: userSummary },
      });
      if (!existing) return res.status(404).json({ error: 'Không tìm thấy báo cáo' });

      if (banUser) {
        if (existing.reportedUserId === req.userId) {
          return res.status(400).json({ error: 'Không thể tự khóa tài khoản của chính mình' });
        }
        if (existing.reportedUser.role === 'admin') {
          return res.status(403).json({ error: 'Không thể khóa tài khoản Admin' });
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (banUser) {
          await tx.user.update({
            where: { id: existing.reportedUserId },
            data: { isBanned: true },
          });
        }
        return tx.report.update({
          where: { id: reportId },
          data: {
            status,
            adminNote: adminNote || null,
            resolvedBy: req.userId,
          },
          include: {
            reporter: userSummary,
            reportedUser: userSummary,
          },
        });
      });

      if (banUser) {
        io?.to(userRoom(existing.reportedUserId)).emit('account_banned', {
          reason: adminNote || existing.reason,
        });
        io?.in(userRoom(existing.reportedUserId)).disconnectSockets(true);
      }

      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
