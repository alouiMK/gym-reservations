import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/predict-demand', requireAuth, requireRole(['ADMIN', 'COACH']), async (_req, res) => {
  const [sessions, slots] = await Promise.all([
    prisma.session.count(),
    prisma.equipmentSlot.count()
  ]);
  // Baseline heuristic: demand grows with number of sessions and slots created
  const predicted = Math.round((sessions * 1.2 + slots * 0.8) * 5);
  res.json({ predictedAttendance: predicted, basis: { sessions, equipmentSlots: slots } });
});

export default router;
