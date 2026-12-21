import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, requireAdmin } from '../auth.js';
import { getUser, toId } from '../store.js';
import { userRoom } from '../views.js';

export function adminRoutes(io) {
  const router = Router();
  router.use(requireAuth, requireAdmin);

  // Lấy danh sách người dùng kèm số lần bị báo cáo để Admin quản lý / cấm tài khoản
  // GET /api/admin/users
  router.get('/users', async (req, res, next) => {
    try {
      const users = await prisma.user.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatar: true,
          isBanned: true,
          lastActiveAt: true,
          createdAt: true,
          _count: {
            select: {
              reportsReceived: true,
              reviewsReceived: true,
            },
          },
        },
      });
      res.json(users);
    } catch (err) {
      next(err);
    }
  });

  // Cấm hoặc mở khóa tài khoản người dùng
  // PATCH /api/admin/users/:id/ban | body: { isBanned: boolean }
  router.patch('/users/:id/ban', async (req, res, next) => {
    try {
      const targetId = toId(req.params.id);
      if (!targetId) return res.status(400).json({ error: 'User ID không hợp lệ' });
      if (typeof req.body?.isBanned !== 'boolean') {
        return res.status(400).json({ error: 'Trường isBanned phải là true hoặc false' });
      }
      if (targetId === req.userId) {
        return res.status(400).json({ error: 'Không thể tự khóa tài khoản của chính mình' });
      }

      const target = await getUser(targetId);
      if (!target) return res.status(404).json({ error: 'Không tìm thấy người dùng' });
      if (target.role === 'admin' && req.body.isBanned) {
        return res.status(403).json({ error: 'Không thể khóa tài khoản Admin' });
      }

      const updated = await prisma.user.update({
        where: { id: targetId },
        data: { isBanned: req.body.isBanned },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatar: true,
          isBanned: true,
          lastActiveAt: true,
        },
      });

      if (updated.isBanned) {
        io?.to(userRoom(targetId)).emit('account_banned', {
          reason: 'Tài khoản của bạn đã bị quản trị viên khóa.',
        });
        io?.in(userRoom(targetId)).disconnectSockets(true);
      }

      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
