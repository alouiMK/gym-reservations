import { Router, NextFunction, Request, Response } from 'express';
import { TargetType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

const querySchema = z
  .object({
    query: z.object({
      from: z.string().datetime(),
      to: z.string().datetime(),
      type: z.enum(['session', 'equipment']).optional()
    })
  })
  .superRefine((data, ctx) => {
    const from = new Date(data.query.from);
    const to = new Date(data.query.to);
    if (from > to) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'from must be before or equal to to' });
    }
    const diff = to.getTime() - from.getTime();
    const maxRange = 14 * 24 * 60 * 60 * 1000;
    if (diff > maxRange) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Range cannot exceed 14 days' });
    }
  });

router.get(
  '/',
  requireAuth,
  validate(querySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    const { from, to, type } = req.query as { from: string; to: string; type?: 'session' | 'equipment' };
    const fromDate = new Date(from);
    const toDate = new Date(to);

    try {
      const [sessions, equipmentSlots] = await Promise.all([
        type === 'equipment'
          ? []
          : prisma.session.findMany({
              where: {
                start: { gte: fromDate, lte: toDate }
              },
              orderBy: { start: 'asc' },
              include: { class: true }
            }),
        type === 'session'
          ? []
          : prisma.equipmentSlot.findMany({
              where: {
                start: { gte: fromDate, lte: toDate }
              },
              orderBy: { start: 'asc' },
              include: { equipment: true }
            })
      ]);

      const sessionsWithCounts = await Promise.all(
        sessions.map(async (s) => {
          const reserved = await prisma.reservation.count({
            where: { targetType: TargetType.SESSION, targetId: s.id, status: 'reserved' }
          });
          const remaining = Math.max(0, s.capacity - reserved);
          return {
            id: s.id,
            classId: s.classId,
            title: s.class.title,
            startsAt: s.start,
            endsAt: s.end,
            capacity: s.capacity,
            reserved,
            remaining
          };
        })
      );

      const slotsWithCounts = await Promise.all(
        equipmentSlots.map(async (slot) => {
          const reserved = await prisma.reservation.count({
            where: { targetType: TargetType.EQUIPMENT, targetId: slot.id, status: 'reserved' }
          });
          const remaining = Math.max(0, slot.capacity - reserved);
          return {
            id: slot.id,
            equipmentId: slot.equipmentId,
            name: slot.equipment.name,
            startsAt: slot.start,
            endsAt: slot.end,
            capacity: slot.capacity,
            reserved,
            remaining
          };
        })
      );

      res.json({
        sessions: type === 'equipment' ? [] : sessionsWithCounts,
        equipmentSlots: type === 'session' ? [] : slotsWithCounts
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
