import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/occupancy', requireAuth, requireRole(['ADMIN', 'COACH']), async (_req, res) => {
  const [sessions, slots] = await Promise.all([
    prisma.session.findMany({ include: { reservations: true } }),
    prisma.equipmentSlot.findMany({ include: { reservations: true } })
  ]);

  const sessionOccupancy =
    sessions.length === 0
      ? 0
      : Math.round(
          (sessions.reduce((acc, s) => acc + s.reservations.length, 0) /
            sessions.reduce((acc, s) => acc + s.capacity, 0)) *
            100
        );

  const equipmentOccupancy =
    slots.length === 0
      ? 0
      : Math.round(
          (slots.reduce((acc, s) => acc + s.reservations.length, 0) /
            slots.reduce((acc, s) => acc + s.capacity, 0)) *
            100
        );

  res.json({
    sessions: { total: sessions.length, occupancy: sessionOccupancy },
    equipmentSlots: { total: slots.length, occupancy: equipmentOccupancy }
  });
});

export default router;
